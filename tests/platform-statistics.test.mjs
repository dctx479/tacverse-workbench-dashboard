import test from 'node:test'
import assert from 'node:assert/strict'
import {datasetIdentity,enrichSnapshot,knownEnglishNames,inventoryStatistics,taskDataRows} from '../src/lib/data-domain.mjs'
import {platformMetrics,knownPlatformHours,dataFormats,selectPlatformBatches} from '../src/lib/platform-statistics.mjs'
const record=(id,name,platform='huggingface',frames=108000)=>({id,repo_id:'TacVerse/taccap-g1-'+name,platform,collector:'qianjue',total_frames:frames,episodes:10,config:{fps:30},metadata:{},duration:{total_hours:999}})

test('default collection and publication reference select disjoint repositories',()=>{
  const records=[record('main','task'),record('a','task-a-261101'),record('b','task-b-261101'),record('mirror','task-a-261101','modelscope'),record('next','task-a-261102')]
  const collection=inventoryStatistics(records),publication=inventoryStatistics(records,'publication')
  assert.equal(collection.records,3);assert.equal(collection.hours,3)
  assert.equal(publication.records,1);assert.equal(publication.hours,1)
  assert.ok(!collection.rows.flatMap(r=>r.selected).some(d=>d.id==='main'))
})

test('sample repositories are excluded from both totals and task statistics while same-name releases remain',()=>{
  const sample={...record('sample','task'),statistics_role:'sample'}
  const datedSample={...record('dated-sample','task-261129'),statistics_role:'sample'}
  const collection=record('batch','task-261130')
  const release={...record('release','task','huggingface',216000),repo_id:'TacVerse/TacVerse/taccap-g1/taccap-g1-task'}
  const datasets=[sample,datedSample,collection,release]
  assert.equal(inventoryStatistics(datasets).hours,1)
  assert.equal(inventoryStatistics(datasets,'publication').hours,2)
  assert.deepEqual(selectPlatformBatches(datasets,datasetIdentity).selected.map(row=>row.id),['batch'])
  const task={id:'task',name:'task',code:'XR',related_datasets:[sample.id,datedSample.id]}
  assert.deepEqual(taskDataRows(task,datasets),[])
  assert.deepEqual(taskDataRows(task,datasets,{basis:'publication'}),[])
})

test('dated EGO records and explicitly identified EGO hardware stay outside stock and release statistics',()=>{
  const raw=record('raw','task-261130')
  const egoBatch={...record('ego-batch','ego-task-261130'),statistics_role:'collection'}
  const egoRelease={...record('ego-release','task'),statistics_role:'publication',config:{fps:30,robot:'TacVerse-EGO'}}
  const regularRelease=record('regular-release','task','huggingface',216000)
  const datasets=[raw,egoBatch,egoRelease,regularRelease]
  assert.deepEqual(selectPlatformBatches(datasets,datasetIdentity).selected.map(row=>row.id),['raw'])
  assert.equal(inventoryStatistics(datasets).hours,1)
  assert.equal(inventoryStatistics(datasets,'publication').hours,2)
  const task={id:'task',name:'task',code:'XR',related_datasets:[egoBatch.id,egoRelease.id]}
  assert.deepEqual(taskDataRows(task,datasets),[])
  assert.deepEqual(taskDataRows(task,datasets,{basis:'publication'}),[])
})
test('dated repositories outside the Raw collection join stock unless assigned to publication or Samples',()=>{
  const raw=record('raw','task-0729')
  const mirror=record('mirror','task-0729','modelscope')
  const extra=record('extra','task-0730','huggingface',324000)
  const invalid=record('invalid','task-0230')
  const legacy=record('legacy','task','huggingface',324000)
  const sample=record('sample','task-0731','huggingface',432000)
  const publication={...record('publication','task-0730','huggingface',216000),repo_id:'TacVerse/TacVerse/taccap-g1/taccap-g1-task-0730',hub_repo_id:'TacVerse/TacVerse'}
  const datasets=[raw,mirror,extra,invalid,legacy,sample,publication]
  const state=repo_ids=>({listed_at:'verified',repo_ids})
  const snapshot={datasets,tasks:[],mappings:[],taxonomy:{matrices:{}},metadata:{
    warnings:[],statistics:{},sample_collection:{listed_at:'verified',items:[{repo_id:sample.repo_id}]},
    tacverse_collections:{publication:state(['TacVerse/TacVerse']),raw:state([raw.repo_id,sample.repo_id])},
  }}
  enrichSnapshot(snapshot)
  assert.deepEqual(datasets.map(d=>d.record_kind),['batch','batch','batch','reference','reference','sample','published'])
  assert.equal(inventoryStatistics(datasets).hours,4)
  assert.equal(inventoryStatistics(datasets,'publication').hours,2)
  assert.deepEqual(inventoryStatistics(datasets).rows.flatMap(row=>row.selected.map(d=>d.id)),['extra','raw'])
})
test('valid metadata wins over a missing mirror and conflicting mirrors count once with an issue',()=>{
  const records=[record('hf','task-261101'),record('ms','task-261101','modelscope',216000)]
  const names=knownEnglishNames(records),result=selectPlatformBatches(records,d=>datasetIdentity(d,names))
  assert.equal(result.selected[0].id,'hf');assert.equal(result.issues.length,1)
  records[0].total_frames=undefined;delete records[0].duration
  assert.equal(selectPlatformBatches(records,d=>datasetIdentity(d,names)).selected[0].id,'ms')
})
test('partial totals preserve known batches while incomplete item totals remain unknown',()=>{
  const known=record('known','task-261101'),missing=record('missing','task-261102')
  delete missing.total_frames;delete missing.duration
  const stats=inventoryStatistics([known,missing])
  assert.equal(stats.hours,1);assert.equal(stats.unknown,1);assert.equal(stats.rows[0].hours,null)
  const rows=taskDataRows({id:'task',name:'task',code:'XR',related_datasets:['known','missing']},[known,missing])
  assert.equal(rows[0].hours,null);assert.equal(rows[0].known_hours,1)
})
test('frames and fps determine hours; zero remains measured and absent platform repositories are excluded',()=>{
  const r=record('zero','task-261101','huggingface',0)
  assert.equal(platformMetrics(r).hours,0)
  r.metadata.catalog_listing_status='absent'
  assert.equal(inventoryStatistics([r]).records,0)
})

test('MCAP recording duration takes precedence over stale FPS and messages never become frames',()=>{
  const mcap={...record('mcap','task-261129','modelscope'),data_format:'mcap',episodes:2,mcap:{known_seconds:5400,message_count:400000,failed_files:[]},duration:{total_hours:1.5}}
  assert.deepEqual(platformMetrics(mcap),{hours:1.5,episodes:2,frames:null})
  assert.deepEqual(dataFormats([mcap]),['mcap'])
  assert.equal(inventoryStatistics([mcap]).hours,1.5)
  mcap.mcap.failed_files=[{path:'missing.mcap',error:'TimeoutError'}]
  assert.equal(platformMetrics(mcap).hours,null)
  assert.equal(knownPlatformHours(mcap),1.5)
  assert.equal(inventoryStatistics([mcap]).hours,1.5)
  const rows=taskDataRows({id:'task',name:'task',code:'XR',related_datasets:['mcap']},[mcap])
  assert.equal(rows[0].hours,null);assert.equal(rows[0].known_hours,1.5)
  assert.deepEqual(rows[0].data_formats,['mcap'])
  const missing=record('missing','task-261129')
  delete missing.total_frames;delete missing.duration
  assert.equal(selectPlatformBatches([missing,mcap],datasetIdentity).selected[0].id,'mcap')
})

test('changing container format does not duplicate a mirrored acquisition',()=>{
  const hf=record('hf','task-261129'),ms={...record('ms','task-261129','modelscope'),data_format:'mcap',duration:{total_hours:1},mcap:{failed_files:[]}}
  const selection=selectPlatformBatches([hf,ms],datasetIdentity)
  assert.equal(selection.selected.length,1);assert.equal(selection.selected[0].id,'hf')
  assert.equal(inventoryStatistics([hf,ms]).hours,1)
})

test('retired MCAP evidence remains traceable without contributing to current stock',()=>{
  const retired={...record('retired','task-261129','modelscope'),data_format:'mcap',duration:{total_hours:1},mcap:{known_seconds:3600,failed_files:[]},metadata:{catalog_listing_status:'absent'}}
  assert.deepEqual(dataFormats([retired]),['mcap'])
  assert.equal(platformMetrics(retired).hours,1)
  assert.equal(inventoryStatistics([retired]).records,0)
  assert.equal(inventoryStatistics([retired]).hours,0)
  assert.equal(taskDataRows({id:'task',name:'task',code:'XR',related_datasets:['retired']},[retired]).length,0)
})

test('unified publication directories stay out of stock even with a date suffix and deduplicate old publications',()=>{
  const batch=record('batch','task-261129'),legacy=record('legacy','task')
  const published={...record('publication','task-261129','huggingface',216000),repo_id:'TacVerse/TacVerse/taccap-g1/taccap-g1-task-261129',hub_repo_id:'TacVerse/TacVerse',statistics_role:'publication'}
  const records=[batch,legacy,published]
  assert.equal(datasetIdentity(published).record_kind,'published')
  assert.equal(datasetIdentity(published).batch,'261129')
  const stock=inventoryStatistics(records),reference=inventoryStatistics(records,'publication')
  assert.equal(stock.hours,1);assert.equal(stock.records,1)
  assert.equal(reference.hours,2);assert.equal(reference.records,1)
  assert.equal(reference.rows[0].selected[0].id,'publication')
})

test('published root letter subsets replace a legacy aggregate and use matching fallback metadata when needed',()=>{
  const main=record('main','task','huggingface',324000),fallback=record('fallback-b','task-b','huggingface',216000)
  const child=(id,name,frames)=>({...record(id,name,'huggingface',frames),repo_id:'TacVerse/TacVerse/taccap-g1/taccap-g1-'+name,hub_repo_id:'TacVerse/TacVerse',statistics_role:'publication'})
  const a=child('root-a','task-a',108000),b=child('root-b','task-b',216000)
  let result=inventoryStatistics([main,fallback,a,b],'publication')
  assert.equal(result.hours,3);assert.equal(result.records,2)
  assert.deepEqual(new Set(result.rows[0].selected.map(d=>d.id)),new Set(['root-a','root-b']))
  const canonical=child('root-main','task',324000)
  assert.equal(inventoryStatistics([canonical,b],'publication').hours,5)
  delete b.total_frames;delete b.duration
  result=inventoryStatistics([main,fallback,a,b],'publication')
  assert.equal(result.hours,3)
  assert.deepEqual(new Set(result.rows[0].selected.map(d=>d.id)),new Set(['root-a','fallback-b']))
})

test('Raw and XHE mirrors count once while independent XHE dates add to original stock',()=>{
  const raw={...record('raw','task-261129','modelscope'),hub_repo_id:'XenseRobotics/TacVerse-Raw'}
  const xhe={...record('xhe','task-261129','modelscope'),hub_repo_id:'XenseRobotics/TacVerse-XHE',data_format:'mcap',duration:{total_hours:2},mcap:{known_seconds:7200,failed_files:[]}}
  const next={...xhe,id:'next',repo_id:'XenseRobotics/TacVerse-XHE/taccap-g1-task-261130'}
  const result=inventoryStatistics([raw,xhe,next])
  assert.equal(result.records,2);assert.equal(result.hours,3)
  assert.deepEqual(new Set(result.rows[0].selected.map(d=>d.id)),new Set(['raw','next']))
  delete raw.total_frames;delete raw.duration
  assert.equal(inventoryStatistics([raw,xhe]).hours,2)
})
