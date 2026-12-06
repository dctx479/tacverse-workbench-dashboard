import plan from '../../data/phase1-plan.json' with {type:'json'}

export const PHASE1_PLAN=plan
export const ONTOLOGY_OPTIONS={...plan.dimensions,capabilities:[...plan.dimensions.capabilities,...plan.supplementary_capabilities]}
const allowedScenes=new Set(ONTOLOGY_OPTIONS.scenes.map(item=>item.name))
const allowedCapabilities=new Set(ONTOLOGY_OPTIONS.capabilities.map(item=>item.name))
const allowedObjects=new Set(ONTOLOGY_OPTIONS.objects.map(item=>item.name))
const gradeScore=PHASE1_PLAN.market_grade_score
const sceneGrades=new Map(PHASE1_PLAN.dimensions.scenes.map(item=>[item.name,item.market_grade]))
const capabilityGrades=new Map(PHASE1_PLAN.dimensions.capabilities.map(item=>[item.name,item.market_grade]))
const objectGrades=new Map(PHASE1_PLAN.dimensions.objects.map(item=>[item.name,item.market_grade]))
const coreAxes={scene:sceneGrades,capability:capabilityGrades,object:objectGrades}
export const CORE_DIFFICULTIES=PHASE1_PLAN.difficulties
export const INFORMATION_CLOSURES=PHASE1_PLAN.information_closures
export const PHASE1_TAGS=new Set([...CORE_DIFFICULTIES,...INFORMATION_CLOSURES])
export const tagLines=value=>[...new Set(String(value||'').split(/[\n；;]+/).map(value=>value.trim()).filter(Boolean))]
export function alignPhase1Task(task){
  const tags=task.tags
  if(task.ontology_version!==3){
    const label=[...(task.provenance||[])].reverse().find(origin=>origin.details&&Object.hasOwn(origin.details,'核心难点')&&origin.file.includes('任务本体核心标签总表'))?.details
    const sourceScenes=tagLines(label?.['场景域']).filter(value=>sceneGrades.has(value))
    tags.scene_domains=[...new Set([...(tags.scene_domains||[]),tags.scene_domain,...sourceScenes].filter(Boolean))]
    tags.scene_domain=tags.scene_domain||tags.scene_domains[0]||''
    tags.core_difficulties=[...new Set([...(tags.core_difficulties||[]),...(tags.custom||[]).filter(value=>CORE_DIFFICULTIES.includes(value))])]
    tags.information_closure=[...new Set([...(tags.information_closure||[]),...(tags.custom||[]).filter(value=>INFORMATION_CLOSURES.includes(value))])]
    tags.custom=(tags.custom||[]).filter(value=>!PHASE1_TAGS.has(value))
    task.market_grade=task.market_grade??(['S','A','B','C'].includes(label?.['市场等级'])?label['市场等级']:task.priority||null)
    task.task_tier=task.task_tier??(PHASE1_PLAN.task_tiers.includes(label?.['任务等级'])?label['任务等级']:null)
    task.ontology_version=3
  }
  tags.scene_domains=taskTagValues(task,'scene').filter(value=>allowedScenes.has(value))
  tags.scene_domain=allowedScenes.has(tags.scene_domain)?tags.scene_domain:tags.scene_domains[0]||''
  tags.capability=taskTagValues(task,'capability').filter(value=>allowedCapabilities.has(value))
  tags.object=taskTagValues(task,'object').filter(value=>allowedObjects.has(value))
  tags.core_difficulties??=[];tags.information_closure??=[]
  task.market_grade??=null;task.task_tier??=null
  task.planning_market_grade=planningMarketGrade(task)
  task.phase1_label_status=Object.keys(coreAxes).every(axis=>coreTagValues(task,axis).length)?'complete':'partial'
}
export function taskTagValues(task,axis){
  if(axis==='scene')return [...new Set([...(task.tags.scene_domains||[]),task.tags.scene_domain].filter(Boolean))]
  return [...new Set(task.tags[axis]||[])]
}
export function planningMarketGrade(task){
  const scenes=taskTagValues(task,'scene'),capabilities=taskTagValues(task,'capability'),objects=taskTagValues(task,'object')
  if(!scenes.length||!capabilities.length||!objects.length)return null
  const grades=[...scenes.map(value=>sceneGrades.get(value)),...capabilities.map(value=>capabilityGrades.get(value)),...objects.map(value=>objectGrades.get(value))]
  if(grades.some(value=>!value))return null
  return grades.sort((a,b)=>gradeScore[a]-gradeScore[b])[0]
}
function coreTagValues(task,axis){
  return taskTagValues(task,axis).filter(value=>coreAxes[axis].has(value))
}
export function phase1PairCounts(tasks,rowAxis,columnAxis,coreOnly=false){
  const counts=new Map()
  const values=coreOnly?coreTagValues:taskTagValues
  for(const task of tasks)for(const row of values(task,rowAxis))for(const column of values(task,columnAxis)){
    const key=JSON.stringify([row,column]),ids=counts.get(key)||new Set()
    ids.add(task.id);counts.set(key,ids)
  }
  return new Map([...counts].map(([key,ids])=>[key,ids.size]))
}
export function buildPhase1Planning(tasks){
  const axes=Object.fromEntries(Object.entries(coreAxes).map(([axis,grades])=>[axis,[...grades.keys()]]))
  const pairs={scene_capability:phase1PairCounts(tasks,'scene','capability',true),capability_object:phase1PairCounts(tasks,'capability','object',true),scene_object:phase1PairCounts(tasks,'scene','object',true)}
  const occupied=new Set(),candidates=[]
  const count=(projection,a,b)=>projection.get(JSON.stringify([a,b]))||0
  for(const task of tasks)for(const scene of coreTagValues(task,'scene'))for(const capability of coreTagValues(task,'capability'))for(const object of coreTagValues(task,'object'))occupied.add(JSON.stringify([scene,capability,object]))
  for(const scene of axes.scene)for(const capability of axes.capability)for(const object of axes.object){
    if(occupied.has(JSON.stringify([scene,capability,object])))continue
    const edges=[count(pairs.scene_capability,scene,capability),count(pairs.capability_object,capability,object),count(pairs.scene_object,scene,object)]
    if(edges.filter(Boolean).length<2)continue
    const grades=[sceneGrades.get(scene),capabilityGrades.get(capability),objectGrades.get(object)]
    const marketGrade=grades.includes(undefined)?null:grades.sort((a,b)=>gradeScore[a]-gradeScore[b])[0]
    candidates.push({scene,capability,object,market_grade:marketGrade,market_grade_score:marketGrade?gradeScore[marketGrade]:null,adjacent_tasks:edges.reduce((sum,value)=>sum+value,0),bridges:edges.filter(Boolean).length,priority:null})
  }
  candidates.sort((a,b)=>(b.market_grade_score??-1)-(a.market_grade_score??-1)||b.adjacent_tasks-a.adjacent_tasks||a.scene.localeCompare(b.scene,'zh-CN')||a.capability.localeCompare(b.capability,'zh-CN')||a.object.localeCompare(b.object,'zh-CN'))
  const gradeCounts=Object.fromEntries(['S','A','B','C'].map(grade=>[grade,candidates.filter(item=>item.market_grade===grade).length]))
  const fullyTagged=tasks.filter(task=>Object.keys(coreAxes).every(axis=>coreTagValues(task,axis).length))
  const tiers=Object.fromEntries(PHASE1_PLAN.task_tiers.map(tier=>[tier,tasks.filter(task=>task.task_tier===tier).length]))
  const explicitGrades=Object.fromEntries(['S','A','B','C'].map(grade=>[grade,tasks.filter(task=>task.market_grade===grade).length]))
  const derivedGrades=Object.fromEntries(['S','A','B','C'].map(grade=>[grade,tasks.filter(task=>planningMarketGrade(task)===grade).length]))
  const closedLoopProtocols=tasks.filter(task=>task.closed_loop?.signal?.trim()&&task.closed_loop?.criterion?.trim()&&task.closed_loop?.recovery?.trim()).length
  const dimensions={scene:axes.scene,capability:axes.capability,object:axes.object}
  const missing=Object.fromEntries(Object.keys(coreAxes).map(axis=>[axis,tasks.filter(task=>!coreTagValues(task,axis).length).length]))
  return {dimensions,product:axes.scene.length*axes.capability.length*axes.object.length,fully_tagged_tasks:fullyTagged.length,occupied_cells:occupied.size,coverage_rate:Number((occupied.size/(axes.scene.length*axes.capability.length*axes.object.length)*100).toFixed(2)),pair_counts:Object.fromEntries(Object.entries(pairs).map(([key,value])=>[key,Object.fromEntries(value)])),candidate_count:candidates.length,candidate_market_grades:gradeCounts,candidates,task_tiers:tiers,explicit_market_grades:explicitGrades,derived_market_grades:derivedGrades,closed_loop_protocols:closedLoopProtocols,missing_core_tags:missing,unmapped_phase1_labels:collectUnmapped(tasks)}
}
function collectUnmapped(tasks){
  const vocab={scene:new Set(PHASE1_PLAN.dimensions.scenes.map(item=>item.name)),capability:new Set(PHASE1_PLAN.dimensions.capabilities.map(item=>item.name)),object:new Set(PHASE1_PLAN.dimensions.objects.map(item=>item.name))},result={}
  for(const axis of Object.keys(vocab))result[axis]=[...new Set(tasks.flatMap(task=>taskTagValues(task,axis)).filter(value=>!vocab[axis].has(value)))].sort()
  return result
}
