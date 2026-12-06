import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {alignPhase1Task,buildPhase1Planning,ONTOLOGY_OPTIONS,PHASE1_PLAN,planningMarketGrade,taskTagValues} from '../src/lib/phase1-planning.mjs'
import {matchesOntologySelection} from '../src/lib/ontology.mjs'
import {applyEdits,emptyEdits,validateTaskPatch} from '../scripts/editor-core.mjs'
const snapshot=JSON.parse(readFileSync('public/data/workbench.json','utf8'))
const task=(id,scene,capability,object)=>({id,tags:{scene_domain:scene,capability:[capability],object:[object],custom:[]}})

test('only two existing projection edges justify an unoccupied candidate, ranked by the weakest market dimension',()=>{
  const tasks=[task('one','汽车电子/线束工位','精密插接','连接器/端子/线束'),task('two','工业分拣/上料','精密插接','小型工业零件')]
  const planning=buildPhase1Planning(tasks)
  assert.equal(planning.product,3536)
  assert.equal(planning.occupied_cells,2)
  const candidate=planning.candidates.find(item=>item.scene==='汽车电子/线束工位'&&item.capability==='精密插接'&&item.object==='小型工业零件')
  assert.equal(candidate.bridges,2)
  assert.equal(candidate.market_grade,'S')
  assert.equal(candidate.adjacent_tasks,2)
  assert.ok(!planning.candidates.some(item=>item.scene==='汽车电子/线束工位'&&item.capability==='精密插接'&&item.object==='连接器/端子/线束'))
  assert.ok(!planning.candidates.some(item=>item.scene==='食品/餐饮打包'&&item.capability==='精密插接'&&item.object==='容器/餐具'))
  assert.equal(planningMarketGrade(task('three','工业分拣/上料','精密插接','娱乐/非生产物体')),'C')
  assert.equal(planningMarketGrade(task('missing','','精密插接','连接器/端子/线束')),null)
})

test('multi-scene labels expand correctly without changing explicit task priority or completion',()=>{
  const original={...task('legacy','','精密插接','连接器/端子/线束'),status:'completed',priority:null,
    provenance:[{file:'274项任务-TacVerse任务本体核心标签总表-去重版.xlsx',details:{'场景域':'汽车电子/线束工位\n工业分拣/上料','核心难点':'插接到位判断','信息闭环':'装配状态读取'}}]}
  original.tags.custom=['插接到位判断','装配状态读取','人工备注']
  alignPhase1Task(original)
  assert.deepEqual(taskTagValues(original,'scene'),['汽车电子/线束工位','工业分拣/上料'])
  assert.ok(matchesOntologySelection(original,{scene:'工业分拣/上料'}))
  assert.deepEqual(original.tags.core_difficulties,['插接到位判断'])
  assert.deepEqual(original.tags.information_closure,['装配状态读取'])
  assert.deepEqual(original.tags.custom,['人工备注'])
  assert.equal(original.market_grade,null)
  assert.equal(original.task_tier,null)
  assert.equal(original.status,'completed')
  const once=structuredClone(original);alignPhase1Task(original);assert.deepEqual(original,once)
})

test('supplementary labels do not expand core coverage or establish core projection edges',()=>{
  const outOfScope=task('one','办公/服务/公共','精密插接','小型工业零件')
  const core=task('two','工业分拣/上料','精密插接','连接器/端子/线束')
  const planning=buildPhase1Planning([outOfScope,core])
  assert.equal(planning.occupied_cells,1)
  assert.equal(planning.fully_tagged_tasks,1)
  assert.equal(planning.missing_core_tags.scene,1)
  assert.deepEqual(planning.unmapped_phase1_labels.scene,['办公/服务/公共'])
  assert.ok(matchesOntologySelection(outOfScope,{scene:'办公/服务/公共'}))
})

test('the original capability dictionary includes its supplementary label and rejects new spellings',()=>{
  const taskTags={scene_domains:['家庭台面/洗护'],capability:['展示型灵巧操作'],object:['娱乐/非生产物体']}
  assert.deepEqual(validateTaskPatch({tags:taskTags},snapshot).tags,{...taskTags,scene_domain:'家庭台面/洗护'})
  assert.throws(()=>validateTaskPatch({tags:{scene_domains:['办公/服务/公共']}},snapshot))
  assert.throws(()=>validateTaskPatch({tags:{capability:['灵巧操作']}},snapshot))
  assert.throws(()=>validateTaskPatch({tags:{object:['玩具']}},snapshot))
  assert.deepEqual(snapshot.taxonomy.dimensions.capabilities.families.map(item=>item.name),ONTOLOGY_OPTIONS.capabilities.map(item=>item.name))
  assert.equal(snapshot.metadata.phase1_planning.dimensions.capability.length,17)
})

test('five labels, market grade, task tier and closure protocol are editable and independently validated',()=>{
  const base=structuredClone(snapshot),existing=base.tasks[0],edits=emptyEdits()
  edits.tasks[existing.id]={task_tier:'重点任务',market_grade:'B',tags:{scene_domains:['工业分拣/上料','家庭台面/洗护'],core_difficulties:['插接到位判断'],information_closure:['装配状态读取']},closed_loop:{signal:'读取插接力与末端触觉',criterion:'插入深度满足工单目标',recovery:'回退后重新对准',state_change:'未装配→已装配',diversion:'失败件进入复检',writeback:'更新工单'}}
  const after=applyEdits(base,edits).tasks.find(task=>task.id===existing.id)
  assert.equal(after.task_tier,'重点任务');assert.equal(after.market_grade,'B');assert.equal(after.priority,'B')
  assert.equal(after.closed_loop.criterion,'插入深度满足工单目标')
  assert.deepEqual(after.tags.scene_domains,['工业分拣/上料','家庭台面/洗护'])
  assert.equal(after.status,existing.status)
  assert.throws(()=>validateTaskPatch({market_grade:'重点任务'},base,existing))
  assert.throws(()=>validateTaskPatch({task_tier:'S'},base,existing))
  assert.throws(()=>validateTaskPatch({tags:{information_closure:['抓取完成']}},base,existing))
})

test('shipped planning uses current tasks, not historical 246-task or 295-gap constants',()=>{
  const planning=buildPhase1Planning(snapshot.tasks)
  assert.deepEqual(planning,snapshot.metadata.phase1_planning)
  const occupied=new Set()
  for(const task of snapshot.tasks)for(const scene of taskTagValues(task,'scene'))for(const capability of task.tags.capability)for(const object of task.tags.object)occupied.add(JSON.stringify([scene,capability,object]))
  assert.equal(planning.occupied_cells,occupied.size)
  assert.equal(planning.candidate_count,Object.values(planning.candidate_market_grades).reduce((sum,value)=>sum+value,0))
  for(const candidate of planning.candidates){
    assert.ok(candidate.bridges>=2)
    assert.ok(!occupied.has(JSON.stringify([candidate.scene,candidate.capability,candidate.object])))
    assert.equal(candidate.priority,null)
  }
  assert.equal(PHASE1_PLAN.dimensions.capabilities.length,17)
  assert.ok(!PHASE1_PLAN.dimensions.capabilities.some(item=>item.name==='展示型灵巧操作'))
})
