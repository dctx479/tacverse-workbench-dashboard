import test from 'node:test'
import assert from 'node:assert/strict'
import {datasetIdentity,knownEnglishNames,inventoryStatistics,taskDataRows} from '../src/lib/data-domain.mjs'
import {platformMetrics,selectPlatformBatches} from '../src/lib/platform-statistics.mjs'
const record=(id,name,platform='huggingface',frames=108000)=>({id,repo_id:'TacVerse/taccap-g1-'+name,platform,collector:'qianjue',total_frames:frames,episodes:10,config:{fps:30},metadata:{},duration:{total_hours:999}})

test('default collection and publication reference select disjoint repositories',()=>{
  const records=[record('main','task'),record('a','task-a-261101'),record('b','task-b-261101'),record('mirror','task-a-261101','modelscope'),record('next','task-a-261102')]
  const collection=inventoryStatistics(records),publication=inventoryStatistics(records,'publication')
  assert.equal(collection.records,3);assert.equal(collection.hours,3)
  assert.equal(publication.records,1);assert.equal(publication.hours,1)
  assert.ok(!collection.rows.flatMap(r=>r.selected).some(d=>d.id==='main'))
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
