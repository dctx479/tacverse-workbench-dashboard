import test from 'node:test'
import assert from 'node:assert/strict'
import {datasetIdentity,selectRecords,taskDataRows,taskDataHours,knownEnglishNames,inventorySummaryHours,groupDatasets,resolveDemandSources,groupDatasetBindings,selectTaskDemandSources} from '../src/lib/data-domain.mjs'

test('supplementary workbooks cannot become current demand-source evidence',()=>{
  const task={source:'qianjue',sources:['qianjue'],allow_multiple_sources:true,demand_sources:[
    {name:'旧汇总',file:'三家公司246项任务汇总.xlsx'},
    {name:'本体参考',file:'274项任务-TacVerse任务本体核心标签总表-去重版.xlsx'},
    {name:'',file:'TacVerse存量数据汇总表-2026-07-01-2026-11-24-20261123.xlsx'},
  ]}
  assert.deepEqual(selectTaskDemandSources(task).map(source=>source.file),['TacVerse存量数据汇总表-2026-07-01-2026-11-24-20261123.xlsx'])
  assert.equal(resolveDemandSources(task)[0].name,'千觉机器人')
})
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
  const summary=taskDataRows(task,records,{basis:'publication'})
  assert.equal(summary.length,3);assert.equal(summary.reduce((n,r)=>n+r.hours,0),9)
  const split=taskDataRows(task,records,{split:true,basis:'publication'});assert.equal(split.length,4)
  const head=taskDataRows(task,records,{mode:'xtac-umi-g1',basis:'publication'});assert.equal(head.length,1);assert.equal(head[0].hours,4)
})
test('missing hours stay unknown while a measured zero remains zero',()=>{
  assert.equal(taskDataHours([{hours:2},{hours:null}]),null)
  assert.equal(taskDataHours([]),null)
  assert.equal(taskDataHours([{hours:0}]),0)
})
test('letter variants resolve to known canonical names in both collection modes and preserve originals',()=>{
  const original=record('b','TacVerse/xtac-umi-g1-insert-locating-pin-b','huggingface',2)
  const names=new Set(['insert-locating-pin'])
  const identity=datasetIdentity(original,names)
  assert.equal(identity.english_name,'insert-locating-pin')
  assert.equal(identity.source_english_name,'insert-locating-pin-b')
  assert.equal(original.repo_id,'TacVerse/xtac-umi-g1-insert-locating-pin-b')
  assert.equal(datasetIdentity(record('a','TacVerse/xtac-umi-g1-insert-locating-pin-a','huggingface',1),names).english_name,'insert-locating-pin')
  assert.equal(datasetIdentity(record('b2','TacVerse/taccap-g1-insert-locating-pin-b','huggingface',2),names).english_name,'insert-locating-pin')
  assert.equal(datasetIdentity(record('dated','TacVerse/xtac-umi-g1-insert-locating-pin-b-261101','huggingface',1),names).english_name,'insert-locating-pin')
  assert.equal(datasetIdentity(record('unknown','TacVerse/taccap-g1-wrong-task-b','huggingface',2),names).english_name,'wrong-task-b')
  assert.equal(datasetIdentity(record('numeric','TacVerse/taccap-g1-insert-locating-pin-2','huggingface',2),names).english_name,'insert-locating-pin-2')
  assert.equal(datasetIdentity(record('unknownmode','org/insert-locating-pin-b','huggingface',2),names).english_name,'insert-locating-pin-b')
})
test('letter subrepositories aggregate once each with mirrors and raw batches excluded',()=>{
  const records=[record('a','TacVerse/xtac-umi-g1-remove-oring-a','huggingface',2),record('b','TacVerse/xtac-umi-g1-remove-oring-b','huggingface',3),record('mirror','TacVerse/xtac-umi-g1-remove-oring-a','modelscope',2),record('batch','TacVerse/xtac-umi-g1-remove-oring-261101','huggingface',5)]
  const task={id:'t',name:'O-ring',code:'XR-test',english_names:['remove-oring'],related_datasets:records.map(d=>d.id)}
  const rows=taskDataRows(task,records,{basis:'publication'})
  assert.equal(rows.length,1);assert.equal(rows[0].hours,5)
  assert.deepEqual(new Set(rows[0].dataset_ids),new Set(['a','b']))
  assert.equal(taskDataRows(task,records,{platform:'modelscope',basis:'publication'})[0].hours,2)
})
test('different letter batches on the same date remain distinct while same-letter mirrors deduplicate',()=>{
  const records=[record('a','TacVerse/taccap-g1-operate-shoe-box-a-261101','huggingface',2),record('b','TacVerse/taccap-g1-operate-shoe-box-b-261101','huggingface',3),record('mirror','TacVerse/taccap-g1-operate-shoe-box-a-261101','modelscope',2)]
  const task={id:'t',name:'shoe box',code:'XR-test',english_names:['operate-shoe-box'],related_datasets:records.map(d=>d.id)}
  assert.equal(taskDataRows(task,records)[0].hours,5)
})
test('historical rows alone cannot provide current platform statistics',()=>{
  const records=[{...record('summary','remove-oring','inventory',5),collection_type:'带头显'}, {...record('variant','remove-oring-b','inventory',5),collection_type:'带头显'}]
  const names=knownEnglishNames(records)
  Object.assign(records[1],datasetIdentity(records[1],names))
  assert.equal(inventorySummaryHours(records),0)
})
test('new canonical names introduced by refresh are available to the letter rule',()=>{
  const records=[record('variant','TacVerse/taccap-g1-new-task-a','huggingface',2)]
  assert.equal(datasetIdentity(records[0],knownEnglishNames(records)).english_name,'new-task-a')
  records.push(record('base','TacVerse/taccap-g1-new-task','huggingface',2))
  assert.equal(datasetIdentity(records[0],knownEnglishNames(records)).english_name,'new-task')
})
test('reviewed alias and canonical records form one group, prefer canonical publication, and retain source links',()=>{
  const records=[record('b','TacVerse/xtac-umi-g1-insert-locating-pin-b','huggingface',2),record('base','TacVerse/xtac-umi-g1-insert-locating-pin','huggingface',3),record('date','TacVerse/xtac-umi-g1-insert-locating-pin-261101','huggingface',3)]
  const task={id:'task',code:'XR-test',name:'定位销',related_datasets:records.map(d=>d.id)}
  const rows=taskDataRows(task,records,{basis:'publication'})
  assert.equal(rows.length,1);assert.equal(rows[0].english_name,'insert-locating-pin')
  assert.equal(rows[0].hours,3);assert.deepEqual(rows[0].dataset_ids,['base']);assert.equal(rows[0].source_count,3)
})
test('same Chinese name aggregates multiple English sources, with independent head-display mode filters',()=>{
  const dataset=(id,repo,platform,hours,extra={})=>({...record(id,repo,platform,hours),name:repo.split('/').at(-1),related_tasks:['task'],...extra})
  const records=[dataset('summary-a','paper-stack','inventory',4.4,{name:'整理打印纸堆',collection_type:'不带头显'}),dataset('summary-b','papers-stack','inventory',2.2,{name:'整理打印纸堆',collection_type:'不带头显'}),
    dataset('pub-a','TacVerse/taccap-g1-paper-stack','huggingface',4.4),dataset('raw-a','TacVerse/taccap-g1-paper-stack-261101','huggingface',3),dataset('pub-b','TacVerse/taccap-g1-papers-stack','huggingface',2.2),
    dataset('summary-head','paper-stack','inventory',1,{name:'整理打印纸堆',collection_type:'带头显'}),dataset('pub-head','TacVerse/xtac-umi-g1-paper-stack','huggingface',1)]
  const tasks=[{id:'task',name:'整理打印纸堆'}],before=JSON.stringify(records)
  const groups=groupDatasets(records,tasks,{query:'papers-stack',basis:'publication'})
  assert.equal(groups.length,1);assert.equal(groups[0].records.length,3);assert.equal(groups[0].mode_rows.length,2)
  assert.equal(Number(groups[0].hours.toFixed(2)),7.6)
  assert.ok(!groups[0].used_dataset_ids.includes('raw-a'))
  assert.equal(groupDatasets(records,tasks,{mode:'xtac-umi-g1',basis:'publication'})[0].hours,1)
  assert.equal(Number(groupDatasets(records,tasks,{mode:'taccap-g1',basis:'publication'})[0].hours.toFixed(2)),6.6)
  assert.equal(groupDatasets(records,tasks,{platform:'huggingface',basis:'publication'})[0].name,'整理打印纸堆')
  assert.equal(JSON.stringify(records),before)
})
test('demand source defaults follow collectors while explicit requester names and raw fields are preserved',()=>{
  const task={sources:['qianjue','boden'],allow_multiple_sources:true,demand_sources:[{name:'',file:'request.xlsx',description:'任务源文件'}]},before=JSON.stringify(task)
  assert.equal(resolveDemandSources(task)[0].name,'千觉机器人 / 博登智能');assert.equal(resolveDemandSources(task)[0].defaulted,true)
  task.sources=['xinyi'];assert.equal(resolveDemandSources(task)[0].name,'星依智能')
  task.sources=['qianjue','boden'];assert.equal(JSON.stringify(task),before)
  assert.equal(resolveDemandSources({...task,demand_sources:[{name:'研发组'}]})[0].name,'研发组')
  assert.deepEqual(resolveDemandSources({...task,demand_sources:[{name:'',file:'reference.xlsx'},{name:'研发组'}]}).map(s=>s.name).filter(Boolean),['研发组'])
  assert.equal(resolveDemandSources({sources:['boden'],demand_sources:[]})[0].name,'博登智能')
})
test('one logical dataset presents multiple source bindings and purposes without duplicate titles or statistics',()=>{
  const pub=record('pub','TacVerse/taccap-g1-add-cucumber-slices-to-petri-dish','huggingface',1.61)
  const summary={...record('summary','add-cucumber-slices-to-petri-dish','inventory',1.61),collection_type:'不带头显'}
  const batch=record('batch','TacVerse/taccap-g1-add-cucumber-slices-to-petri-dish-0713','huggingface',1.63)
  const groups=groupDatasetBindings([pub,summary,batch,pub],['pub'])
  assert.equal(groups.length,1);assert.equal(groups[0].records.length,3)
  assert.equal(groups[0].hours,1.61);assert.equal(groups[0].primary_id,'pub')
  assert.deepEqual(new Set(groups[0].purposes),new Set(['计入统计','历史表记录','仅供追溯']))
  assert.deepEqual(groups[0].platforms,['huggingface'])
  const head=record('head','TacVerse/xtac-umi-g1-add-cucumber-slices-to-petri-dish','huggingface',2)
  assert.equal(groupDatasetBindings([pub,head],['pub','head']).length,2)
})
