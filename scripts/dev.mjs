import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startEditor } from './editor-server.mjs'

const project = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const editorRoot = process.env.WORKBENCH_EDITOR_ROOT ? path.resolve(process.env.WORKBENCH_EDITOR_ROOT) : project
if (process.env.WORKBENCH_EDITOR_TEST === 'true') {
  if (!editorRoot.startsWith(path.join(project, '.cache') + path.sep)) throw new Error('测试编辑目录必须位于项目.cache目录内')
  await fs.mkdir(path.join(editorRoot, 'public/data'), { recursive: true })
  await fs.copyFile(path.join(project, 'public/data/workbench.json'), path.join(editorRoot, 'public/data/workbench.json'))
  await fs.rm(path.join(editorRoot, '.cache/editor'), { recursive: true, force: true })
  await fs.rm(path.join(editorRoot, 'data/overrides'), { recursive: true, force: true })
}
const editor = await startEditor({ root: editorRoot })
let refreshProcess=null
const refreshHours=Number(process.env.WORKBENCH_REFRESH_HOURS||6)
if(!Number.isFinite(refreshHours)||refreshHours<=0)throw new Error('WORKBENCH_REFRESH_HOURS 必须是正数')
const refreshTimer=process.env.WORKBENCH_EDITOR_TEST==='true'?null:setInterval(()=>{
  if(refreshProcess)return
  refreshProcess=spawn('python',[path.join(project,'scripts/refresh_platforms.py')],{cwd:project,windowsHide:true,stdio:'ignore'})
  refreshProcess.on('error',error=>{console.error(`平台定时刷新无法启动：${error.code||'进程错误'}`);refreshProcess=null})
  refreshProcess.on('exit',code=>{if(code)console.error(`平台定时刷新退出：${code}，保留已有数据`);refreshProcess=null})
},refreshHours*3600000)
console.log('本地编辑面板已启用；草稿保存在磁盘，确认后写入展示数据。')
const child = spawn(process.execPath, [path.join(project, 'node_modules/next/dist/bin/next'), 'dev', '--webpack', ...process.argv.slice(2)], {
  cwd: project, stdio: 'inherit', windowsHide: true,
  env: { ...process.env, NODE_ENV: 'development', WORKBENCH_EDITOR_PORT: String(editor.port) },
})
let closing = false
function shutdown() {
  if (closing) return
  closing = true
  if(refreshTimer)clearInterval(refreshTimer)
  refreshProcess?.kill()
  editor.server.close()
  if (process.platform === 'win32' && child.pid) spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' })
  else child.kill('SIGTERM')
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
child.on('exit', code => { if(refreshTimer)clearInterval(refreshTimer);refreshProcess?.kill();editor.server.close(); process.exitCode = code || 0 })
