import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {applyEdits,combineEdits,editSummary,emptyEdits} from '../scripts/editor-core.mjs'

const base=JSON.parse(await fs.readFile(new URL('../public/data/workbench.json',import.meta.url),'utf8'))
test('editing task name/source/tags keeps source provenance and recalculates every related view',()=>{
  const task=base.tasks[0], edits=emptyEdits()
  edits.tasks[task.id]={name:'面板调整名称',sources:['qianjue','boden'],allow_multiple_sources:true,status:'in_progress',tags:{capability:['精密插接']}}
  const before=JSON.stringify(base)
  const result=applyEdits(base,edits)
  const updated=result.tasks.find(t=>t.id===task.id)
  assert.deepEqual(updated.provenance,task.provenance)
  assert.ok(updated.aliases.includes(task.name))
  assert.equal(result.mappings.find(m=>m.task_id===task.id).task_name,updated.name)
  assert.deepEqual(result.mappings.find(m=>m.task_id===task.id).task_sources,updated.sources)
  assert.equal(result.metadata.statistics.source_counts.boden,(base.metadata.statistics.source_counts.boden||0)+(task.sources.includes('boden')?0:1))
  for(const id of updated.related_datasets)assert.ok(result.datasets.find(d=>d.id===id).tags.capability.includes('精密插接'))
  assert.equal(JSON.stringify(base),before)
  assert.ok(editSummary(base,edits).changes.some(c=>c.field==='name'&&c.before===task.name&&c.after==='面板调整名称'))
})
test('mapping edits rebuild symmetric links and update unmapped inventory without changing raw statistics',()=>{
  const row=base.metadata.unmatched_inventory[0], task=base.tasks.find(t=>!t.related_datasets.length)
  const edits=emptyEdits();edits.mappings[task.id]={dataset_ids:[row.dataset_id]}
  const result=applyEdits(base,edits)
  assert.ok(result.datasets.find(d=>d.id===row.dataset_id).related_tasks.includes(task.id))
  assert.equal(result.metadata.statistics.total_mappings,base.metadata.statistics.total_mappings+1)
  assert.equal(result.metadata.unmatched_inventory.length,base.metadata.unmatched_inventory.length-1)
  assert.equal(result.metadata.statistics.inventory_hours,base.metadata.statistics.inventory_hours)
})
test('new custom tasks and edits remain idempotent when approved overrides are reapplied',()=>{
  const edits=emptyEdits(),id='task-custom-test-123'
  edits.created_tasks[id]={name:'人工规划',tags:{capability:['精密插接']}}
  edits.tasks[id]={notes:'确认后保留',tags:{custom:['验收']}}
  const result=applyEdits(base,edits)
  const again=applyEdits(result,edits)
  assert.equal(again.tasks.length,base.tasks.length+1)
  const task=again.tasks.find(t=>t.id===id)
  assert.deepEqual(task.tags.capability,['精密插接'])
  assert.deepEqual(task.tags.custom,['验收'])
  assert.equal(task.notes,'确认后保留')
  assert.equal(task.source_location.file,'editor.json')
})

test('imported demand file references use the original document sheet and row, while manual references persist',()=>{
  const imported=structuredClone(base),task=imported.tasks[0],origin=task.provenance[0]
  delete task.demand_sources
  const reference=`${origin.details['来源工作表']} / ${origin.details['来源行号']}`
  assert.equal(applyEdits(imported).tasks[0].demand_sources[0].reference,reference)
  const edits=emptyEdits();edits.tasks[task.id]={demand_sources:[{file:'需求文件.pdf',reference:'第3页',description:'人工需求'}]}
  assert.equal(applyEdits(imported,edits).tasks[0].demand_sources[0].reference,'第3页')
})
test('immutable statistics and identities, unknown tags, bad sources and dangling links fail',()=>{
  for(const [section,id,value] of [
    ['tasks',base.tasks[0].id,{sources:[]}],['tasks',base.tasks[0].id,{tags:{capability:['虚构分类']}}],
    ['datasets',base.datasets[0].id,{platform:'huggingface'}],['datasets',base.datasets[0].id,{duration:{total_hours:999}}],
    ['mappings',base.tasks[0].id,{dataset_ids:['does-not-exist']}],['tasks','missing',{name:'test'}],
  ]){const edits=emptyEdits();edits[section][id]=value;assert.throws(()=>applyEdits(base,edits))}
})
test('later partial task label edits merge with previous approved fields',()=>{
  const approved=emptyEdits(),draft=emptyEdits(),id=base.tasks[0].id
  approved.tasks[id]={status:'in_progress',tags:{capability:['精密插接']}}
  draft.tasks[id]={notes:'备注',tags:{custom:['采集批次A']}}
  const task=applyEdits(base,combineEdits(approved,draft)).tasks.find(t=>t.id===id)
  assert.equal(task.status,'in_progress');assert.deepEqual(task.tags.capability,['精密插接']);assert.deepEqual(task.tags.custom,['采集批次A'])
})
test('English identities link multiple datasets while demand party remains independent of collector',()=>{
  const edits=emptyEdits(),id=base.tasks[0].id
  edits.tasks[id]={english_names:['arrange-desk-items','arrange-pen-set'],demand_sources:[{name:'研究组',file:'需求.xlsx',reference:'任务1',description:'采集需求',url:''}]}
  const result=applyEdits(base,edits),task=result.tasks.find(t=>t.id===id)
  assert.deepEqual(task.sources,base.tasks[0].sources)
  assert.equal(task.demand_sources[0].name,'研究组')
  assert.ok(task.related_datasets.length>1)
  assert.deepEqual(new Set(result.datasets.filter(d=>task.related_datasets.includes(d.id)).map(d=>d.english_name)),new Set(['arrange-desk-items','arrange-pen-set']))
  assert.ok(task.code.startsWith('XR-'))
  assert.ok(result.metadata.unmatched_inventory.every(row=>!result.datasets.find(d=>d.id===row.dataset_id).related_tasks.length))
})
test('clearing English links restores previously associated summary records to the unmatched list',()=>{
  const source=base.tasks.find(t=>t.english_names.includes('arrange-desk-items')),edits=emptyEdits()
  const summary=base.datasets.find(d=>d.platform==='inventory'&&d.english_name==='arrange-desk-items')
  edits.tasks[source.id]={english_names:[]}
  const result=applyEdits(base,edits)
  assert.ok(result.metadata.unmatched_inventory.some(row=>row.dataset_id===summary.id))
})
test('reviewed B alias survives source regeneration while explicit dataset selection stays precise',()=>{
  const fresh=structuredClone(base),repo='TacVerse/xtac-umi-g1-insert-locating-pin-b'
  const variant=fresh.datasets.find(d=>d.repo_id===repo),task=fresh.tasks.find(t=>t.english_names.includes('insert-locating-pin'))
  task.related_datasets=task.related_datasets.filter(id=>id!==variant.id)
  delete task.english_names_mode
  fresh.mappings.find(m=>m.task_id===task.id).datasets=fresh.mappings.find(m=>m.task_id===task.id).datasets.filter(d=>d.dataset_id!==variant.id)
  variant.related_tasks=[];variant.tags={scene:[],capability:[],object:[],custom:[]}
  const result=applyEdits(fresh,emptyEdits()),updated=result.datasets.find(d=>d.id===variant.id)
  assert.ok(updated.related_tasks.includes(task.id));assert.equal(updated.repo_id,repo)
  assert.equal(updated.english_name,'insert-locating-pin')
  assert.deepEqual(updated.tags.capability,task.tags.capability)
  const selected=emptyEdits();selected.mappings[task.id]={dataset_ids:task.related_datasets}
  assert.ok(!applyEdits(fresh,selected).tasks.find(t=>t.id===task.id).related_datasets.includes(variant.id))
})
test('multiple collectors and demand references require explicit per-task permission',()=>{
  const id=base.tasks[0].id
  for(const patch of [{sources:['qianjue','boden']},{demand_sources:[{name:'A'},{name:'B'}]},{demand_sources:[{file:'a.xlsx\nb.xlsx'}]}]){
    const edits=emptyEdits();edits.tasks[id]=patch;assert.throws(()=>applyEdits(base,edits),/未允许多来源/)
  }
  const edits=emptyEdits();edits.tasks[id]={allow_multiple_sources:true,sources:['qianjue','boden'],demand_sources:[{name:'A',file:'a.xlsx'},{name:'B',file:'b.xlsx'}]}
  const allowed=applyEdits(base,edits),task=allowed.tasks.find(t=>t.id===id)
  assert.equal(task.sources.length,2);assert.equal(task.demand_sources.length,2)
  const revoke=emptyEdits();revoke.tasks[id]={allow_multiple_sources:false}
  const revoked=applyEdits(allowed,revoke).tasks.find(t=>t.id===id)
  assert.equal(revoked.sources.length,1);assert.equal(revoked.demand_sources.length,1)
  assert.ok(revoked.demand_source_candidates.some(s=>s.file==='b.xlsx'))
})
