import { createHash } from 'node:crypto'
import {enrichSnapshot} from '../src/lib/data-domain.mjs'
import {sourceFileName} from '../src/lib/source-files.mjs'
import {canAssignDataset,TASK_COLLECTORS} from '../src/lib/companies.mjs'
import {ONTOLOGY_OPTIONS,PHASE1_PLAN,taskTagValues} from '../src/lib/phase1-planning.mjs'

export const emptyEdits = () => ({ version: 1, tasks: {}, datasets: {}, mappings: {}, created_tasks: {} })
export const digest = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex')
const fail = message => { throw new Error(message) }
const object = value => value && typeof value === 'object' && !Array.isArray(value)
const taskSources = TASK_COLLECTORS
const taskStatuses = ['planned', 'in_progress', 'completed', 'failed', 'merged']
function text(value, label, allowEmpty = true) {
  if (typeof value !== 'string' || value.length > 20000 || (!allowEmpty && !value.trim())) fail(`${label}格式不正确`)
  return value.trim()
}
function strings(value, label, options) {
  if (!Array.isArray(value) || value.length > 200 || value.some(v => typeof v !== 'string' || !v.trim())) fail(`${label}必须是文本列表`)
  const result = [...new Set(value.map(v => text(v, label)))]
  if (options && result.some(v => !options.includes(v))) fail(`${label}包含未定义的选项`)
  return result
}
function fields(value, allowed, label) {
  if (!object(value) || Object.keys(value).some(k => !allowed.includes(k))) fail(`${label}包含不可编辑字段`)
}
function tags(value, dataset = false) {
  fields(value, dataset ? ['scene', 'capability', 'object', 'custom'] : ['scene_domain', 'scene_domains', 'capability', 'object', 'core_difficulties', 'information_closure', 'custom'], '标签')
  const result = {}
  const scenes = ONTOLOGY_OPTIONS.scenes.map(v => v.name)
  if ('scene_domain' in value) {
    result.scene_domain = text(value.scene_domain, '场景域')
    if (result.scene_domain && !scenes.includes(result.scene_domain)) fail('场景域不在原表词典中')
    if(!('scene_domains' in value))result.scene_domains=result.scene_domain?[result.scene_domain]:[]
  }
  if('scene_domains' in value){result.scene_domains=strings(value.scene_domains,'场景域',scenes);result.scene_domain=result.scene_domains[0]||''}
  if ('scene' in value) result.scene = strings(value.scene, '场景域', scenes)
  if ('capability' in value) result.capability = strings(value.capability, '任务族', ONTOLOGY_OPTIONS.capabilities.map(v => v.name))
  if ('object' in value) result.object = strings(value.object, '操作物体', ONTOLOGY_OPTIONS.objects.map(v => v.name))
  if ('custom' in value) result.custom = strings(value.custom, '自定义标签')
  if('core_difficulties' in value)result.core_difficulties=strings(value.core_difficulties,'核心难点',PHASE1_PLAN.difficulties)
  if('information_closure' in value)result.information_closure=strings(value.information_closure,'信息闭环',PHASE1_PLAN.information_closures)
  return result
}
export function validateTaskPatch(value, snapshot, existing) {
  fields(value, ['name', 'status', 'sources', 'scene_primary', 'scene_secondary', 'config', 'notes', 'priority', 'market_grade', 'task_tier', 'closed_loop', 'tags','english_names','subtask_english_names','demand_sources','allow_multiple_sources'], '任务')
  const result = {}
  if('allow_multiple_sources' in value){if(typeof value.allow_multiple_sources!=='boolean')fail('多来源许可必须为布尔值');result.allow_multiple_sources=value.allow_multiple_sources}
  const multiple='allow_multiple_sources' in value?value.allow_multiple_sources:existing?.allow_multiple_sources===true
  for (const field of ['name', 'scene_primary', 'scene_secondary', 'config', 'notes']) {
    if (field in value) result[field] = text(value[field], field, field !== 'name')
  }
  if ('status' in value) {
    if (!taskStatuses.includes(value.status)) fail('任务状态无效')
    result.status = value.status
  }
  if ('sources' in value) {
    result.sources = strings(value.sources, '任务来源', taskSources)
    if (!result.sources.length) fail('至少选择一个任务来源')
    if(result.sources.includes('unassigned')&&result.sources.length>1)fail('待分配不能与已指定的采集方同时选择')
    if(result.sources.length>1&&!multiple)fail('未允许多来源，每个任务只能有一个采集方')
  }
  if ('priority' in value) {
    if (value.priority !== null && !['S', 'A', 'B', 'C'].includes(value.priority)) fail('优先级无效')
    result.priority = value.priority
    result.market_grade=value.priority
  }
  if('market_grade' in value){if(value.market_grade!==null&&!['S','A','B','C'].includes(value.market_grade))fail('市场等级无效');result.market_grade=value.market_grade;result.priority=value.market_grade}
  if('task_tier' in value){if(value.task_tier!==null&&!PHASE1_PLAN.task_tiers.includes(value.task_tier))fail('任务等级无效');result.task_tier=value.task_tier}
  if('closed_loop' in value){
    const keys=['signal','criterion','recovery','state_change','diversion','writeback']
    fields(value.closed_loop,keys,'闭环协议')
    result.closed_loop=Object.fromEntries(keys.map(key=>[key,text(value.closed_loop[key]||'','闭环协议')]))
  }
  if ('tags' in value) result.tags = tags(value.tags)
  if('english_names' in value){result.english_names=strings(value.english_names,'英文数据名');if(result.english_names.some(v=>! /^[a-z0-9][a-z0-9_-]*$/.test(v)))fail('英文数据名只接受小写字母、数字、连字符与下划线')}
  if('subtask_english_names' in value){result.subtask_english_names=strings(value.subtask_english_names,'子任务英文名');if(result.subtask_english_names.some(v=>! /^[a-z0-9][a-z0-9_-]*$/.test(v)))fail('子任务英文名只接受小写字母、数字、连字符与下划线')}
  if('demand_sources' in value){
    if(!Array.isArray(value.demand_sources)||value.demand_sources.length>50)fail('需求来源格式错误')
    result.demand_sources=value.demand_sources.map(v=>{fields(v,['name','file','reference','description','url'],'需求来源');return Object.fromEntries(['name','file','reference','description','url'].map(k=>[k,text(v[k]??'',k)]))})
    if(!multiple&&(result.demand_sources.length>1||result.demand_sources.some(source=>source.file.split(/\r?\n/).filter(file=>file.trim()).length>1)))fail('未允许多来源，每个任务只能有一个需求来源文件或引用')
    result.demand_sources=result.demand_sources.map(source=>({...source,file:sourceFileName(source.file),url:/^https?:\/\//i.test(source.url)?source.url:''}))
  }
  return result
}
function datasetPatch(value, snapshot) {
  fields(value, ['name', 'notes', 'tags'], '数据备注')
  const result = {}
  for (const field of ['name', 'notes']) if (field in value) result[field] = text(value[field], field, field !== 'name')
  if ('tags' in value) result.tags = tags(value.tags, true)
  return result
}
export function combineEdits(approved = emptyEdits(), draft = emptyEdits()) {
  const result = structuredClone(approved)
  for (const section of ['tasks', 'datasets', 'mappings', 'created_tasks']) {
    if (!object(draft[section]) || !object(result[section])) fail('编辑文件格式错误')
    for (const [id, patch] of Object.entries(draft[section])) {
      if (['__proto__', 'constructor', 'prototype'].includes(id)) fail('无效的记录ID')
      result[section][id] = section === 'tasks' || section === 'datasets'
        ? { ...result[section][id], ...structuredClone(patch), ...('tags' in patch ? { tags: { ...result[section][id]?.tags, ...patch.tags } } : {}) }
        : structuredClone(patch)
    }
  }
  for(const [id,patch] of Object.entries(draft.tasks||{}))if('english_names' in patch&&!draft.mappings?.[id])delete result.mappings[id]
  return result
}
export function applyEdits(base, edits = emptyEdits()) {
  if (!object(edits) || edits.version !== 1) fail('编辑文件版本不兼容')
  const snapshot = structuredClone(base)
  const tasks = new Map(snapshot.tasks.map(t => [t.id, t]))
  const datasets = new Map(snapshot.datasets.map(d => [d.id, d]))
  for (const [id, created] of Object.entries(edits.created_tasks || {})) {
    if (!/^task-custom-[a-zA-Z0-9-]+$/.test(id)) fail('新增任务ID无效')
    const patch = validateTaskPatch(created, snapshot)
    if (!patch.name) fail('新增任务需要名称')
    if (!tasks.has(id)) {
      const origin = { file: 'data/overrides/editor.json', sheet: '本地新增任务', row: 0 }
      tasks.set(id, { id, code: 'XR-CUSTOM-' + id.slice(-8), name: patch.name, aliases: [], source: 'custom', sources: ['custom'], status: 'planned',
        scene_primary: '', scene_secondary: '', config: '', notes: '', priority: null,
        duration: { value: null, unit: '小时' }, quantity: { value: null, unit: 'episodes' },
        tags: { scene_domain: '', capability: [], object: [], custom: [] }, source_location: origin,
        provenance: [{ ...origin, company: 'custom', original_name: patch.name, original_code: id, details: { 来源: '本地面板人工创建' } }], related_datasets: [] })
    }
    edits = { ...edits, tasks: { ...edits.tasks, [id]: { ...patch, ...edits.tasks?.[id], tags: { ...patch.tags, ...edits.tasks?.[id]?.tags } } } }
  }
  for (const [id, value] of Object.entries(edits.tasks || {})) {
    const task = tasks.get(id)
    if (!task) fail(`编辑引用的任务已不存在：${id}`)
    const patch = validateTaskPatch(value, snapshot, task)
    if (patch.name && patch.name !== task.name) task.aliases = [...new Set([...task.aliases, task.name])]
    Object.assign(task, { ...patch, tags: { ...task.tags, ...patch.tags } })
    if('english_names' in patch)task.english_names_mode='manual'
    if ('scene_primary' in patch) {
      // The snapshot displays multiple scenes joined with " / ".
      task.scenes_primary = [...new Set(patch.scene_primary.split(' / ').map(scene => scene.trim()).filter(Boolean))]
      task.scene_primary = task.scenes_primary.join(' / ')
    }
    if ('scene_secondary' in patch) task.scenes_secondary = patch.scene_secondary ? [patch.scene_secondary] : []
    task.source = task.sources[0]
    if('english_names' in patch&&snapshot.datasets.some(d=>[d.english_name,d.source_english_name,d.repo_id.split('/').at(-1)].some(name=>patch.english_names.includes(name))&&!canAssignDataset(task,d)))fail('英文数据名已属于其他采集方，请使用独立命名；当前存量由千觉机器人采集')
  }
  for (const [id, value] of Object.entries(edits.datasets || {})) {
    const dataset = datasets.get(id)
    if (!dataset) fail(`编辑引用的数据已不存在：${id}`)
    const patch = datasetPatch(value, snapshot)
    Object.assign(dataset, { ...patch, tags: { ...dataset.tags, ...patch.tags } })
    if(patch.tags)dataset.manual_tag_fields=[...new Set([...(dataset.manual_tag_fields||[]),...Object.keys(patch.tags).filter(field=>field!=='custom')])]
  }
  const links = new Map(snapshot.mappings.map(m => [m.task_id, m.datasets]))
  for (const [id, value] of Object.entries(edits.mappings || {})) {
    if (!tasks.has(id)) fail(`关联引用的任务已不存在：${id}`)
    fields(value, ['dataset_ids'], '关联')
    const ids = strings(value.dataset_ids, '关联数据ID')
    if (ids.length !== value.dataset_ids.length) fail('关联数据ID重复')
    if (ids.some(id => !datasets.has(id))) fail('关联引用了不存在的数据')
    if(ids.some(did=>!canAssignDataset(tasks.get(id),datasets.get(did))))fail('数据采集方与任务归属不一致；当前存量由千觉机器人采集')
    links.set(id, ids.map(id => { const d = datasets.get(id); return { dataset_id: id, platform: d.platform, repo_id: d.repo_id, match_type: 'manual', match_confidence: 1 } }))
    tasks.get(id).english_names_mode='auto'
  }
  snapshot.tasks = [...tasks.values()]
  snapshot.datasets = [...datasets.values()]
  snapshot.mappings = snapshot.tasks.map(t => {
    const linked = links.get(t.id) || []
    t.related_datasets = linked.map(d => d.dataset_id)
    return { task_id: t.id, task_name: t.name, task_source: t.source, task_sources: t.sources, datasets: linked, coverage_status: linked.length ? 'partial' : 'gap' }
  })
  for (const d of snapshot.datasets) {
    const linkedTasks = snapshot.tasks.filter(t => t.related_datasets.includes(d.id))
    d.related_tasks = linkedTasks.map(t => t.id)
  }
  const s = snapshot.metadata.statistics
  s.total_tasks = snapshot.tasks.length
  s.total_datasets = snapshot.datasets.length
  s.total_mappings = snapshot.tasks.filter(t => t.related_datasets.length).length
  s.coverage_rate = Number((s.total_tasks ? s.total_mappings / s.total_tasks * 100 : 0).toFixed(2))
  s.source_counts = {}
  for (const t of snapshot.tasks) for (const source of t.sources) s.source_counts[source] = (s.source_counts[source] || 0) + 1
  const cells = new Set()
  for (const t of snapshot.tasks) for (const capability of t.tags.capability) for (const object of t.tags.object) {
    if (t.tags.scene_domain) cells.add(JSON.stringify([t.tags.scene_domain, capability, object]))
  }
  const dimensions = snapshot.taxonomy.dimensions
  for (const scene of dimensions.scenes.domains) scene.task_count = snapshot.tasks.filter(t => t.tags.scene_domain === scene.name).length
  for (const family of dimensions.capabilities.families) family.task_count = snapshot.tasks.filter(t => t.tags.capability.includes(family.name)).length
  for (const category of dimensions.objects.categories) category.task_count = snapshot.tasks.filter(t => t.tags.object.includes(category.name)).length
  snapshot.taxonomy.coverage_matrix.occupied_cells = cells.size
  snapshot.taxonomy.coverage_matrix.coverage_rate = Number((cells.size / snapshot.taxonomy.coverage_matrix.total_cells * 100).toFixed(2))
  snapshot.metadata.unmatched_inventory = snapshot.metadata.unmatched_inventory.filter(row => !datasets.get(row.dataset_id)?.related_tasks.length)
  snapshot.metadata.warnings = snapshot.metadata.warnings.filter(w => !/^\d+条存量记录未找到/.test(w))
  const remaining = snapshot.metadata.unmatched_inventory.length
  if (remaining) snapshot.metadata.warnings.push(`${remaining}条存量记录未找到确定规划关联，保留待确认，不猜测供应方。`)
  const result=enrichSnapshot(snapshot)
  // Alias enrichment can add associations. Derive dataset tags after those
  // final links, so publishing and reloading do not create phantom changes.
  for(const dataset of result.datasets){
    const linked=result.tasks.filter(task=>task.related_datasets.includes(dataset.id))
    if(linked.length){
      const derived={scene:[...new Set(linked.flatMap(task=>taskTagValues(task,'scene')))],capability:[...new Set(linked.flatMap(task=>task.tags.capability))],object:[...new Set(linked.flatMap(task=>task.tags.object))]}
      for(const [field,values] of Object.entries(derived))if(!dataset.manual_tag_fields?.includes(field))dataset.tags[field]=values
    }
  }
  return result
}
export function editSummary(base, edits) {
  const after = applyEdits(base, edits)
  const changes = []
  for (const [section, beforeRows, afterRows] of [['tasks', base.tasks, after.tasks], ['datasets', base.datasets, after.datasets]]) {
    const before = new Map(beforeRows.map(row => [row.id, row]))
    for (const row of afterRows) {
      const fields = section === 'tasks' ? ['name', 'status', 'sources', 'scene_primary', 'scene_secondary', 'config', 'notes', 'priority', 'market_grade','task_tier','closed_loop','tags','english_names','subtask_english_names','demand_sources','allow_multiple_sources'] : ['name', 'notes', 'tags']
      for (const field of fields) {
        const previous = before.get(row.id)?.[field] ?? null
        const next = row[field] ?? null
        if (JSON.stringify(previous) !== JSON.stringify(next)) changes.push({ kind: section === 'tasks' ? 'task' : 'dataset', id: row.id, name: row.name, field, before: previous, after: next })
      }
    }
  }
  for (const m of after.mappings) {
    const previous = base.mappings.find(row => row.task_id === m.task_id)?.datasets.map(d => d.dataset_id) || []
    const next = m.datasets.map(d => d.dataset_id)
    if (JSON.stringify(previous) !== JSON.stringify(next)) changes.push({ kind: 'mapping', id: m.task_id, name: m.task_name, field: 'dataset_ids', before: previous, after: next })
  }
  return { snapshot: after, changes }
}
