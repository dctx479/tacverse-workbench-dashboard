import test from 'node:test'
import assert from 'node:assert/strict'
import {datasetIdentity,selectRecords,taskDataRows,taskDataHours} from '../src/lib/data-domain.mjs'
const record=(id,repo,platform,hours)=>({id,repo_id:repo,platform,duration:{total_hours:hours},episodes:10,total_frames:100})
test('prefixes distinguish UMI head view and taccap without head display',()=>{
  assert.equal(datasetIdentity(record('a','TacVerse/xtac-umi-g1-arrange-desk-items-260916','huggingface',1)).collection_mode,'xtac-umi-g1')
  assert.equal(datasetIdentity(record('a','TacVerse/taccap-g1-arrange-desk-items','huggingface',1)).english_name,'arrange-desk-items')
})
test('merged repositories and date batches are not added twice',()=>{
  const records=[record('published','TacVerse/taccap-g1-task','huggingface',3),record('batch','TacVerse/taccap-g1-task-261101','huggingface',3),record('mirror','TacVerse/taccap-g1-task','modelscope',3)]
  assert.deepEqual(selectRecords(records).map(d=>d.id),['published'])
})
test('two modes and two English identities aggregate independently; platform split stays separate',()=>{
  const records=[record('a','TacVerse/xtac-umi-g1-arrange-desk-items','huggingface',4),record('b','TacVerse/taccap-g1-arrange-desk-items','huggingface',2),record('c','TacVerse/taccap-g1-arrange-desk-items','modelscope',2),record('d','TacVerse/taccap-g1-arrange-pen-set','modelscope',3)]
  const task={id:'task',name:'整理桌面',code:'XR-test',related_datasets:records.map(d=>d.id)}
  const summary=taskDataRows(task,records)
  assert.equal(summary.length,3);assert.equal(summary.reduce((n,r)=>n+r.hours,0),9)
  const split=taskDataRows(task,records,{split:true});assert.equal(split.length,4)
  const head=taskDataRows(task,records,{mode:'xtac-umi-g1'});assert.equal(head.length,1);assert.equal(head[0].hours,4)
})
test('missing hours stay unknown while a measured zero remains zero',()=>{
  assert.equal(taskDataHours([{hours:2},{hours:null}]),null)
  assert.equal(taskDataHours([]),null)
  assert.equal(taskDataHours([{hours:0}]),0)
})
test('reviewed locating-pin B alias is scoped to the head-display mode and preserves the original name',()=>{
  const original=record('b','TacVerse/xtac-umi-g1-insert-locating-pin-b','huggingface',2)
  const identity=datasetIdentity(original)
  assert.equal(identity.english_name,'insert-locating-pin')
  assert.equal(identity.source_english_name,'insert-locating-pin-b')
  assert.equal(original.repo_id,'TacVerse/xtac-umi-g1-insert-locating-pin-b')
  assert.equal(datasetIdentity(record('a','TacVerse/xtac-umi-g1-insert-locating-pin-a','huggingface',1)).english_name,'insert-locating-pin-a')
  assert.equal(datasetIdentity(record('b2','TacVerse/taccap-g1-insert-locating-pin-b','huggingface',2)).english_name,'insert-locating-pin-b')
  assert.equal(datasetIdentity(record('dated','TacVerse/xtac-umi-g1-insert-locating-pin-b-261101','huggingface',1)).english_name,'insert-locating-pin')
})
test('reviewed alias and canonical records form one group, prefer canonical publication, and retain source links',()=>{
  const records=[record('b','TacVerse/xtac-umi-g1-insert-locating-pin-b','huggingface',2),record('base','TacVerse/xtac-umi-g1-insert-locating-pin','huggingface',3),record('date','TacVerse/xtac-umi-g1-insert-locating-pin-261101','huggingface',3)]
  const task={id:'task',code:'XR-test',name:'定位销',related_datasets:records.map(d=>d.id)}
  const rows=taskDataRows(task,records)
  assert.equal(rows.length,1);assert.equal(rows[0].english_name,'insert-locating-pin')
  assert.equal(rows[0].hours,3);assert.deepEqual(rows[0].dataset_ids,['base']);assert.equal(rows[0].source_count,3)
})
