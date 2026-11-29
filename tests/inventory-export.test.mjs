import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {prepareInventoryWorkbook} from '../src/lib/inventory-export-data.mjs'
import {inventorySummaryHours,enrichSnapshot,inventoryStatistics} from '../src/lib/data-domain.mjs'
const snapshot=JSON.parse(readFileSync(new URL('../public/data/workbench.json',import.meta.url),'utf8'))

test('current inventory export reconciles to the dashboard without repeated logical data',()=>{
  const before=JSON.stringify(snapshot),data=prepareInventoryWorkbook(snapshot)
  assert.equal(data.basis,'current')
  assert.equal(data.rows.length,new Set(data.rows.map(row=>row.collection+'|'+row.english_name)).size)
  assert.ok(data.rows.every(row=>row.hours===null||typeof row.hours==='number'))
  assert.ok(Math.abs(data.rows.reduce((sum,row)=>sum+(row.hours||0),0)-inventorySummaryHours(snapshot.datasets))<1e-8)
  assert.equal(JSON.stringify(snapshot),before)
  assert.equal(data.details.length,data.rows.length)
  assert.ok(data.details.every(row=>row['采集方']==='千觉机器人'))
  for(const row of data.reconciliation)assert.equal(row['同口径平台记录数']-row['采用记录数'],row['去重排除记录数'])
  assert.ok(data.source_records.every(row=>['HuggingFace','ModelScope'].includes(row['来源平台'])))
  for(const row of data.details){
    const records=data.source_records.filter(record=>record['英文数据名']===row['英文数据名']&&record['采集类型']===row['采集类型']&&record['当前统计采用']==='是')
    assert.ok(records.length>0)
    assert.ok(row['采用仓库'].split('\n').length<=3)
  }
})
test('Excel quantities cannot affect either statistics basis or export, including older snapshots',()=>{
  const copy=structuredClone(snapshot)
  for(const record of copy.datasets.filter(dataset=>dataset.platform==='inventory')){
    record.duration={total_hours:999999,total_seconds:999999*3600}
    record.reported_duration={total_hours:999999,total_seconds:999999*3600}
    record.episodes=999999;record.total_frames=999999
  }
  copy.metadata.statistics.stock_reported_hours=999999
  for(const basis of ['current','publication'])assert.deepEqual(prepareInventoryWorkbook(copy,basis),prepareInventoryWorkbook(snapshot,basis))
  const cleaned=enrichSnapshot(copy)
  assert.ok(cleaned.datasets.every(record=>!Object.hasOwn(record,'reported_duration')))
  assert.ok(!Object.hasOwn(cleaned.metadata.statistics,'stock_reported_hours'))
  const metrics=({rows,...statistics})=>statistics
  for(const basis of ['collection','publication'])assert.deepEqual(metrics(inventoryStatistics(cleaned.datasets,basis)),metrics(inventoryStatistics(snapshot.datasets,basis)))
  assert.throws(()=>prepareInventoryWorkbook(snapshot,'historical'))
  const data=prepareInventoryWorkbook(snapshot)
  assert.deepEqual(data.matrices.map(matrix=>matrix.name),['场景域 × 任务族','任务族 × 操作物体','场景域 × 操作物体'])
  assert.ok(data.matrices.every(matrix=>matrix.values.flat().every(value=>typeof value!=='number')))
})
test('missing measurements are blank while a measured zero remains numeric',()=>{
  const copy=structuredClone(snapshot)
  copy.datasets=copy.datasets.filter(dataset=>dataset.platform==='inventory').slice(0,2)
  delete copy.datasets[0].duration
  copy.datasets[1].duration={total_hours:0,total_seconds:0}
  assert.equal(prepareInventoryWorkbook(copy).rows.length,0) // no historical fallback
  copy.datasets.push(...copy.datasets.map((row,index)=>({...row,id:'platform-'+index,platform:'huggingface',repo_id:'TacVerse/'+(row.collection_mode||'taccap-g1')+'-'+row.english_name+'-261101',metadata:{},total_frames:undefined,episodes:null})))
  const data=prepareInventoryWorkbook(copy)
  assert.equal(data.rows[0].hours,null);assert.equal(data.rows[1].hours,0)
  assert.throws(()=>prepareInventoryWorkbook(copy,'other'))
})
