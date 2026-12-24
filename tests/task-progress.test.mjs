import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {applyTaskHistory,applyTaskProgress,loadTaskReview,normalizeSourceKey} from '../scripts/task-progress.mjs'
import {applyEdits,emptyEdits} from '../scripts/editor-core.mjs'
import {inventoryStatistics} from '../src/lib/data-domain.mjs'
const snapshot=JSON.parse(readFileSync('public/data/workbench.json','utf8'))
const progress=JSON.parse(readFileSync('data/task-progress.json','utf8'))

test('43 mapped tasks stay completed with blank quantities and traceable records',()=>{
  const result=applyTaskProgress(structuredClone(snapshot),progress)
  assert.equal(progress.tasks.length,43)
  for(const entry of progress.tasks){
    const task=result.tasks.find(task=>normalizeSourceKey(task.source_key)===entry.source_key)
    assert.equal(task.status,'completed')
    assert.equal(task.duration.value,null)
    assert.equal(task.quantity.value,null)
    assert.deepEqual(task.completion_evidence.records,entry.records)
  }
})
test('new Memories tasks are imported once, belong to Xinyi and never claim Qianjue inventory',()=>{
  const before=structuredClone(snapshot)
  before.tasks=before.tasks.filter(task=>!task.source_key?.startsWith('xinyi|MC'))
  const result=applyEdits(applyTaskProgress(before,progress),emptyEdits())
  assert.equal(result.tasks.length,snapshot.tasks.length)
  const again=applyEdits(applyTaskProgress(structuredClone(result),progress),emptyEdits())
  assert.deepEqual(again.tasks,result.tasks)
  const tasks=result.tasks.filter(task=>task.source_key?.startsWith('xinyi|MC'))
  assert.equal(tasks.length,9)
  for(const task of tasks){
    assert.deepEqual(task.sources,['xinyi'])
    assert.equal(task.demand_sources[0].name,'Memories')
    assert.deepEqual(task.related_datasets,[])
  }
  for(const basis of ['collection','publication'])assert.equal(inventoryStatistics(result.datasets,basis).hours,inventoryStatistics(snapshot.datasets,basis).hours)
})
test('zero padded VT40 matches VT040; manual edits remain possible after import',()=>{
  assert.equal(normalizeSourceKey('xinyi|VT40'),'xinyi|VT040')
  const task=snapshot.tasks.find(task=>task.source_key==='xinyi|VT40')
  assert.equal(task.completion_evidence.code,'VT040')
  const edits=emptyEdits();edits.tasks[task.id]={status:'in_progress'}
  assert.equal(applyEdits(applyTaskProgress(structuredClone(snapshot),progress),edits).tasks.find(t=>t.id===task.id).status,'in_progress')
})

test('Xinyi review supersedes daily status while keeping task identities and blank quantities',()=>{
  const review=loadTaskReview()
  const previous=applyTaskProgress(structuredClone(snapshot),progress)
  const result=applyTaskHistory(structuredClone(previous))
  const reviewed=result.tasks.filter(task=>task.completion_review)
  const find=code=>reviewed.find(task=>task.completion_review.code===code)
  assert.equal(review.reviewed_rows,55)
  assert.equal(reviewed.length,45)
  assert.deepEqual(result.tasks,snapshot.tasks)
  const changes=result.tasks.filter((task,index)=>task.status!==previous.tasks[index].status)
  assert.deepEqual(changes.map(task=>task.completion_review.code).sort(),['VT002','VT015','VT032','VT033','VT065','VT070'])
  for(const code of ['VT002','VT015','VT032','VT033','VT070'])assert.equal(find(code).status,'planned')
  assert.equal(find('VT065').status,'merged')
  assert.equal(find('VT002').name,'取放不同重量的零件盒')
  assert.ok(!find('VT002').aliases.includes('拧灯泡'))
  for(const [code,verified] of [['VT006','2026-11-23'],['VT014','2026-10-24'],['VT027','2026-11-07'],['VT059','2026-10-30']]){
    const task=find(code)
    assert.equal(task.status,'completed')
    assert.deepEqual(task.completion_review.records.flatMap(record=>record.verified_dates),[verified])
  }
  for(const task of reviewed.filter(task=>task.completion_review.code.startsWith('MC'))){
    assert.equal(task.status,'completed')
    assert.equal(task.duration.value,null)
    assert.equal(task.quantity.value,null)
  }
  assert.deepEqual(result.datasets,previous.datasets)
  assert.deepEqual(result.mappings,previous.mappings)
})

test('all Memories requirements survive regeneration with only the highlighted tasks assigned to Suzhou',()=>{
  const previous=structuredClone(snapshot)
  previous.tasks=previous.tasks.filter(task=>!task.source_key?.includes('|memories-2027|'))
  const generated=applyTaskHistory(previous)
  const approved=JSON.parse(readFileSync('data/overrides/editor.json','utf8'))
  const result=applyEdits(generated,approved)
  const tasks=result.tasks.filter(task=>task.source_key?.includes('|memories-2027|'))
  const codes=source=>tasks.filter(task=>task.source===source).map(task=>task.requirement_code).sort()
  assert.equal(tasks.length,25)
  assert.deepEqual(codes('suzhou'),['T01','T02','T03','T04','T06','T07','T08','T09','T10','T11','T12','T16','T17','T18','T26'])
  assert.deepEqual(codes('unassigned'),['L01','L02','L03','L04','T05','T13','T19','T20','T21','T27'])
  assert.equal(result.metadata.statistics.source_counts.suzhou,15)
  assert.equal(result.metadata.statistics.source_counts.unassigned,10)
  for(const task of tasks){
    assert.equal(task.status,'planned')
    assert.deepEqual(task.sources,[task.source])
    assert.equal(task.demand_sources[0].name,'Memories')
    assert.equal(task.duration.value,null)
    assert.equal(task.quantity.value,null)
    assert.deepEqual(task.related_datasets,[])
  }
  assert.deepEqual(applyTaskHistory(structuredClone(result)).tasks,result.tasks)
  assert.deepEqual(new Map(tasks.map(task=>[task.id,task])),new Map(snapshot.tasks.filter(task=>task.source_key?.includes('|memories-2027|')).map(task=>[task.id,task])))
  assert.deepEqual(JSON.parse(JSON.stringify(result.datasets)),snapshot.datasets)
})
