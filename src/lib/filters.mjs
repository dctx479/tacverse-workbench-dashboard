import {COLLECTION_MODES, resolveDemandSources} from './data-domain.mjs'
import {TASK_COLLECTORS} from './companies.mjs'

export const taskFilterDefaults = {sources:[], requesters:[], statuses:[], scenes:[], tags:[], requirementCodes:[], configurations:[], capabilities:[], objects:[], query:'', coverage:'all', mode:'all', platform:'all', split:false, view:'table',basis:'collection'}
export const datasetFilterDefaults = {platform:'inventory', mode:'all', query:'', page:0,basis:'collection'}
export const statisticsBasisDefaults = {basis:'collection'}
const choices = {
  sources:[...TASK_COLLECTORS,'inventory'],
  statuses:['planned','in_progress','completed','merged','failed'],
  coverage:['all','linked','gap'], mode:['all',...Object.keys(COLLECTION_MODES)],
  view:['table','board','stats'],
  basis:['collection','publication'],
}

// Only known parameters are read or written; task deep links and unrelated parameters survive.
export function readFilters(params, defaults) {
  return Object.fromEntries(Object.entries(defaults).map(([key, fallback])=>{
    const values=params.getAll(key), value=values[0]
    if(Array.isArray(fallback)) return [key,[...new Set(values)].filter(v=>v && (!choices[key] || choices[key].includes(v)))]
    if(typeof fallback==='boolean')return [key,value==='true']
    if(typeof fallback==='number')return [key,/^\d+$/.test(value||'') ? Math.min(Number(value),100000) : fallback]
    const allowed=key==='platform' ? (defaults===taskFilterDefaults ? ['all','huggingface','modelscope'] : ['inventory','huggingface','modelscope','local']) : choices[key]
    return [key,value!==undefined && (!allowed || allowed.includes(value)) ? value : fallback]
  }))
}
export function writeFilters(params, filters, defaults) {
  const next=new URLSearchParams(params)
  for(const [key,fallback] of Object.entries(defaults)){
    next.delete(key)
    const value=filters[key]
    if(Array.isArray(value))value.forEach(v=>next.append(key,v))
    else if(value!==fallback)next.set(key,String(value))
  }
  return next
}
export function taskSearchText(task) {
  return [task.name,task.code,task.requirement_code||'',task.config||'',task.workflow_bucket||'',task.completion_evidence?.code||'',...task.aliases,...(task.english_names||[]),...(task.subtask_english_names||[]),
    ...resolveDemandSources(task).flatMap(s=>[s.name,s.file,s.description]),
    ...Object.values(task.closed_loop||{}),
    ...(task.scenes_primary||[]),task.scene_primary,task.scene_secondary,task.tags.scene_domain,
    ...(task.tags.scene_domains||[]),...task.tags.capability,...task.tags.object,...(task.tags.core_difficulties||[]),...(task.tags.information_closure||[]),task.market_grade||'',task.task_tier||'',...task.tags.custom,
    ...task.provenance.map(p=>p.original_code)].join(' ').normalize('NFKC').toLowerCase()
}
export function filterTasks(tasks, filters, searchIndex, selections) {
  const {sources,requesters,statuses,scenes,tags,requirementCodes,configurations,capabilities,objects,query,coverage,mode}=filters
  const search=query.normalize('NFKC').toLowerCase().trim()
  return tasks.filter(task=>{
    if(sources.length && !task.sources.some(s=>sources.includes(s)))return false
    if(requesters.length && !resolveDemandSources(task).some(source=>requesters.includes(source.name)))return false
    if(requirementCodes.length && !requirementCodes.includes(task.requirement_code||task.completion_evidence?.code||''))return false
    if(configurations.length && !configurations.includes(task.config||''))return false
    if(capabilities.length && !capabilities.some(value=>task.tags.capability.includes(value)))return false
    if(objects.length && !objects.some(value=>task.tags.object.includes(value)))return false
    if(statuses.length && !statuses.includes(task.status))return false
    if(scenes.length && ![...(task.scenes_primary||[]),...(task.scenes_secondary||[]),task.scene_primary,task.scene_secondary].some(scene=>scene&&scenes.includes(scene)))return false
    if(tags.length && !tags.some(tag=>[task.tags.scene_domain,...(task.tags.scene_domains||[]),...(task.tags.core_difficulties||[]),...(task.tags.information_closure||[]),...task.tags.custom].includes(tag)))return false
    if(coverage!=='all'){
      const linked=selections?!!selections.get(task.id)?.size:!!task.related_datasets?.length
      if((coverage==='linked')!==linked)return false
    }
    if(mode!=='all' && !task.collection_modes?.includes(mode))return false
    return !search || (searchIndex?.get(task.id) ?? taskSearchText(task)).includes(search)
  })
}
