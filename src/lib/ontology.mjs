import {taskTagValues,buildPhase1Planning,phase1PairCounts,PHASE1_PLAN,ONTOLOGY_OPTIONS} from './phase1-planning.mjs'

export function matchesOntologySelection(task, selection) {
  return (!selection.scene || taskTagValues(task,'scene').includes(selection.scene))
    && (!selection.capability || task.tags.capability.includes(selection.capability))
    && (!selection.object || task.tags.object.includes(selection.object))
    && (!selection.difficulty || (task.tags.core_difficulties||[]).includes(selection.difficulty))
    && (!selection.closure || (task.tags.information_closure||[]).includes(selection.closure))
}

export function ontologyPairCounts(tasks, rowKey, columnKey) {
  return phase1PairCounts(tasks,rowKey,columnKey)
}

export function refreshOntologyCounts(snapshot) {
  const {tasks, taxonomy} = snapshot
  if(!taxonomy?.dimensions)return
  const groups = [['scenes', 'domains', 'scene'], ['capabilities', 'families', 'capability'], ['objects', 'categories', 'object']]
  for (const [dimension, list, key] of groups) {
    const group=taxonomy.dimensions[dimension]
    const previous=new Map(group[list].map(item=>[item.name,item]))
    group.total=ONTOLOGY_OPTIONS[dimension].length
    group[list]=ONTOLOGY_OPTIONS[dimension].map(({name,market_grade})=>Object.assign(previous.get(name)??(key==='object'?{examples:[]}:{}),{id:name,name,market_grade}))
    for (const item of group[list]) {
    item.task_count = tasks.filter(task => matchesOntologySelection(task, {[key]:item.name})).length
    if(key==='scene'){
      const related=tasks.filter(task=>matchesOntologySelection(task,{scene:item.name}))
      item.coverage={capabilities:new Set(related.flatMap(task=>task.tags.capability)).size,objects:new Set(related.flatMap(task=>task.tags.object)).size}
    }
    if(key==='capability')item.scenes=[...new Set(tasks.filter(task=>task.tags.capability.includes(item.name)).flatMap(task=>taskTagValues(task,'scene')))]
    }
  }
  for(const [dimension,field,values] of [['core_difficulties','core_difficulties',PHASE1_PLAN.difficulties],['information_closures','information_closure',PHASE1_PLAN.information_closures]]){
    taxonomy.dimensions[dimension]={total:values.length,items:values.map(name=>({id:name,name,task_count:tasks.filter(task=>(task.tags[field]||[]).includes(name)).length}))}
  }
  snapshot.metadata.phase1_plan=PHASE1_PLAN
  snapshot.metadata.phase1_planning=buildPhase1Planning(tasks)
  const planning=snapshot.metadata.phase1_planning
  taxonomy.coverage_matrix.total_cells=planning.product
  taxonomy.coverage_matrix.occupied_cells=planning.occupied_cells
  taxonomy.coverage_matrix.coverage_rate=planning.coverage_rate
  taxonomy.coverage_matrix.gap_candidates=planning.candidate_count
  taxonomy.coverage_matrix.priority_gaps=Object.fromEntries(Object.entries(planning.candidate_market_grades).map(([grade,count])=>[grade+'_level',count]))
}
