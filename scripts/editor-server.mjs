import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { applyEdits, combineEdits, digest, editSummary, emptyEdits } from './editor-core.mjs'
import {hideSourceFilePaths} from '../src/lib/source-files.mjs'

export async function startEditor({ root, port = 0, mode = 'development' }) {
  if (mode !== 'development') throw new Error('正式展示模式不提供编辑服务')
  const workspace = path.resolve(root)
  const snapshotPath = path.join(workspace, 'public/data/workbench.json')
  const approvedPath = path.join(workspace, 'data/overrides/editor.json')
  const draftPath = path.join(workspace, '.cache/editor/draft.json')
  const readJSON = async (file, fallback) => {
    try { return JSON.parse(await fs.readFile(file, 'utf8')) } catch (e) { if (e.code === 'ENOENT' && fallback !== undefined) return fallback; throw e }
  }
  async function atomic(file, value) {
    await fs.mkdir(path.dirname(file), { recursive: true })
    const temporary = file + '.' + randomUUID() + '.tmp'
    try { await fs.writeFile(temporary, JSON.stringify(value, null, 2) + '\n'); await fs.rename(temporary, file) }
    finally { await fs.rm(temporary, { force: true }) }
  }
  async function state() {
    const raw = await fs.readFile(snapshotPath, 'utf8')
    const base = JSON.parse(raw)
    const baseRevision = digest(raw)
    const draft = await readJSON(draftPath, { base_revision: baseRevision, edits: emptyEdits() })
    const stale = draft.base_revision !== baseRevision
    const summary = stale ? { snapshot: base, changes: [] } : editSummary(base, draft.edits)
    return { ...summary, revision: digest(raw + JSON.stringify(draft)), base_revision: baseRevision, stale,
      draft_count: stale ? Object.values(draft.edits).filter(v => v && typeof v === 'object').reduce((n, v) => n + Object.keys(v).length, 0) : summary.changes.length,
      base, draft, approved_file: 'data/overrides/editor.json' }
  }
  const output = s => hideSourceFilePaths(structuredClone({ snapshot: s.snapshot, revision: s.revision, base_revision: s.base_revision,
    stale: s.stale, draft_count: s.draft_count, changes: s.changes, approved_file: s.approved_file }))
  let queue = Promise.resolve()
  const server = http.createServer((request, response) => {
    const send = (status, value) => {
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      response.end(JSON.stringify(value))
    }
    async function handle() {
      const pathname = new URL(request.url, 'http://localhost').pathname.replace(/\/$/, '')
      if (!['/api/editor/state', '/api/editor/change', '/api/editor/discard', '/api/editor/publish'].includes(pathname)) return send(404, { error: '接口不存在' })
      if (request.method === 'GET' && pathname === '/api/editor/state') return send(200, output(await state()))
      if (request.method !== 'POST') return send(405, { error: '请求方法不支持' })
      const origin = request.headers.origin
      if (origin && !['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname)) return send(403, { error: '编辑服务仅接受本地页面请求' })
      if (!request.headers['content-type']?.startsWith('application/json')) return send(415, { error: '需要JSON请求' })
      let raw = ''
      for await (const chunk of request) {
        raw += chunk
        if (raw.length > 1_000_000) return send(413, { error: '编辑内容过大' })
      }
      const body = JSON.parse(raw)
      const current = await state()
      if (body.revision !== current.revision) return send(409, { error: '其他页面或源文件已变更，请刷新后再保存。' })
      if (pathname === '/api/editor/discard') {
        const edits = body.kind === 'mapping' && !current.stale ? { ...current.draft.edits, mappings: {} } : emptyEdits()
        await atomic(draftPath, { base_revision: current.base_revision, edits })
        return send(200, output(await state()))
      }
      if (current.stale) return send(409, { error: '展示数据已更新，旧草稿需要丢弃后重新编辑。' })
      if (pathname === '/api/editor/change') {
        const edits = structuredClone(current.draft.edits)
        const op = body.operation
        if (!op || !['task', 'dataset', 'mapping', 'create-task'].includes(op.kind)) return send(400, { error: '未知编辑操作' })
        if (op.kind === 'create-task') edits.created_tasks['task-custom-' + randomUUID()] = op.values
        else {
          const section = op.kind === 'task' ? 'tasks' : op.kind === 'dataset' ? 'datasets' : 'mappings'
          if (typeof op.id !== 'string' || ['__proto__', 'prototype', 'constructor'].includes(op.id)) return send(400, { error: '记录ID无效' })
          const patch = emptyEdits()
          patch[section][op.id] = op.values
          Object.assign(edits, combineEdits(edits, patch))
        }
        applyEdits(current.base, edits)
        await atomic(draftPath, { base_revision: current.base_revision, edits })
        return send(200, output(await state()))
      }
      if (!current.changes.length) return send(400, { error: '没有需要写入的变更' })
      const previousApproved = await readJSON(approvedPath, null)
      const approved = hideSourceFilePaths(combineEdits(previousApproved || emptyEdits(), current.draft.edits))
      const snapshot = applyEdits(current.base, current.draft.edits)
      snapshot.metadata.editor = { source: 'data/overrides/editor.json', sha256: digest(JSON.stringify(approved,null,2)+'\n'), approved_at: new Date().toISOString() }
      snapshot.metadata.generated_at = snapshot.metadata.editor.approved_at
      const backup = path.join(workspace, '.cache/editor/history', new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID())
      await atomic(path.join(backup, 'snapshot.json'), current.base)
      await atomic(path.join(backup, 'approved.json'), previousApproved)
      if (digest(await fs.readFile(snapshotPath, 'utf8')) !== current.base_revision) return send(409, { error: '源数据刚刚更新，尚未写入。请刷新后重试。' })
      try {
        await atomic(approvedPath, approved)
        await atomic(snapshotPath, snapshot)
      } catch (error) {
        if (previousApproved) await atomic(approvedPath, previousApproved)
        else await fs.rm(approvedPath, { force: true })
        throw error
      }
      await atomic(draftPath, { base_revision: digest(await fs.readFile(snapshotPath, 'utf8')), edits: emptyEdits() })
      return send(200, { ...output(await state()), published: true })
    }
    queue = queue.then(handle).catch(error => send(400, { error: error instanceof SyntaxError ? 'JSON格式错误' : error.message }))
  })
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve) })
  return { server, port: server.address().port }
}
