import test from 'node:test'
import assert from 'node:assert/strict'
import {taskDataMetrics,taskCollectionSummary} from '../src/lib/data-domain.mjs'
const record=(id,repo_id,platform,hours,episodes=10)=>({id,repo_id,platform,duration:hours===null?undefined:{total_hours:hours},episodes,total_frames:episodes===null?undefined:episodes*100})
const task=(id,related_datasets)=>({id,name:id,code:id,english_names:['sort-paper'],related_datasets})

test('summary counts planning tasks separately but counts their shared data only once',()=>{
  const datasets=[record('main','TacVerse/taccap-g1-sort-paper','huggingface',3),record('mirror','TacVerse/taccap-g1-sort-paper-261101','modelscope',3),record('batch','TacVerse/taccap-g1-sort-paper-261101','huggingface',3)]
  const tasks=[task('first',datasets.map(d=>d.id)),task('second',['main'])]
  const summary=taskCollectionSummary(tasks,datasets)
  assert.deepEqual(summary,{task_count:2,linked_tasks:1,data_items:1,hours:3,episodes:10,unknown_hours:0,unknown_episodes:0})
  assert.equal(taskCollectionSummary(tasks,datasets,{basis:'publication'}).linked_tasks,2)
  assert.deepEqual(taskCollectionSummary(tasks,datasets,{split:true}),summary)
})
test('summary keeps modes separate and honors the selected source and mode',()=>{
  const datasets=[record('head','TacVerse/xtac-umi-g1-sort-paper-261101','huggingface',4,20),record('plain','TacVerse/taccap-g1-sort-paper-261101','huggingface',2),record('mirror','TacVerse/taccap-g1-sort-paper-261101','modelscope',2)]
  const tasks=[task('first',datasets.map(d=>d.id)),task('unlinked',[])]
  assert.equal(taskCollectionSummary(tasks,datasets).hours,6)
  assert.equal(taskCollectionSummary(tasks,datasets).episodes,30)
  assert.equal(taskCollectionSummary(tasks,datasets,{mode:'xtac-umi-g1'}).hours,4)
  assert.equal(taskCollectionSummary(tasks,datasets,{platform:'modelscope'}).hours,2)
  assert.equal(taskCollectionSummary(tasks,datasets).linked_tasks,1)
})
test('unknown totals remain unknown and known zero is distinct from missing measurements',()=>{
  assert.deepEqual(taskDataMetrics([]),{hours:null,episodes:null,frames:null,data_items:0,known_hours:null,known_episodes:null,known_frames:null,unknown_hours:0,unknown_episodes:0,unknown_frames:0})
  assert.deepEqual(taskDataMetrics([{hours:0,episodes:0,frames:0}]),{hours:0,episodes:0,frames:0,data_items:1,known_hours:0,known_episodes:0,known_frames:0,unknown_hours:0,unknown_episodes:0,unknown_frames:0})
  assert.deepEqual(taskDataMetrics([{hours:1,episodes:4,frames:20},{hours:null,episodes:null,frames:null}]),{hours:null,episodes:null,frames:null,data_items:2,known_hours:1,known_episodes:4,known_frames:20,unknown_hours:1,unknown_episodes:1,unknown_frames:1})
  const datasets=[record('zero','TacVerse/taccap-g1-sort-paper-261101','huggingface',0,0),record('unknown','TacVerse/xtac-umi-g1-sort-paper-261101','huggingface',null,null)]
  const summary=taskCollectionSummary([task('first',['zero','unknown'])],datasets)
  assert.equal(summary.hours,0);assert.equal(summary.episodes,0)
  assert.equal(summary.unknown_hours,1);assert.equal(summary.unknown_episodes,1)
  assert.equal(taskCollectionSummary([],datasets).hours,null)
})
