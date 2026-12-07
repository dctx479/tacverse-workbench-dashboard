import test from 'node:test'
import assert from 'node:assert/strict'
import {taskFilterDefaults,datasetFilterDefaults,readFilters,writeFilters,filterTasks,taskSearchText} from '../src/lib/filters.mjs'
const task=(id,patch={})=>({id,name:'整理桌面',code:'XR-'+id,sources:['qianjue'],status:'planned',aliases:['桌面整理'],english_names:['arrange-desk-items'],scene_primary:'家居',scene_secondary:'书房',scenes_primary:['家居','办公室'],tags:{scene_domain:'日常',capability:['精密插接'],object:['纸'],custom:['复核']},provenance:[{original_code:'OLD-1'}],collection_modes:['xtac-umi-g1'],related_datasets:['data'],...patch})
const tasks=[task('a'),task('b',{sources:['boden'],status:'completed',related_datasets:[],collection_modes:['taccap-g1']})]

test('URL round trips Chinese, repeated selections, boolean modes and preserves deep links',()=>{
  const filters={...taskFilterDefaults,sources:['qianjue','boden'],requesters:['Memories','千觉机器人'],scenes:['家居','办公室'],tags:['复核'],query:'纸 & pin',coverage:'linked',mode:'xtac-umi-g1',platform:'modelscope',split:true,view:'stats'}
  const params=writeFilters(new URLSearchParams('task=a&unrelated=1'),filters,taskFilterDefaults)
  assert.deepEqual(readFilters(params,taskFilterDefaults),filters)
  assert.equal(params.get('task'),'a');assert.equal(params.get('unrelated'),'1')
  assert.equal(writeFilters(params,taskFilterDefaults,taskFilterDefaults).toString(),'task=a&unrelated=1')
})
test('invalid URL values use defaults and array values are validated and deduplicated',()=>{
  const params=new URLSearchParams('sources=qianjue&sources=nope&sources=qianjue&scenes=&mode=nope&platform=local&coverage=nope&view=nope&split=1')
  assert.deepEqual(readFilters(params,taskFilterDefaults),{...taskFilterDefaults,sources:['qianjue']})
  assert.deepEqual(readFilters(new URLSearchParams(),taskFilterDefaults),taskFilterDefaults)
  for(const page of ['-1','garbage','Infinity','1.5'])assert.equal(readFilters(new URLSearchParams({page}),datasetFilterDefaults).page,0)
  assert.equal(readFilters(new URLSearchParams('page=9999999'),datasetFilterDefaults).page,100000)
  assert.deepEqual(readFilters(new URLSearchParams('platform=local&query=测试&page=2'),datasetFilterDefaults),{...datasetFilterDefaults,platform:'local',query:'测试',page:2})
})
test('filter dimensions intersect while selections within a dimension are alternatives',()=>{
  const result=filterTasks(tasks,{...taskFilterDefaults,sources:['qianjue','xinyi'],statuses:['planned'],scenes:['办公室'],tags:['复核','does-not-exist'],mode:'xtac-umi-g1',coverage:'linked'})
  assert.deepEqual(result.map(t=>t.id),['a'])
  for(const patch of [{sources:['xinyi']},{statuses:['failed']},{scenes:['工业']},{tags:['unknown']},{mode:'unknown'}])assert.equal(filterTasks(tasks,{...taskFilterDefaults,...patch}).length,0)
  assert.deepEqual(filterTasks(tasks,{...taskFilterDefaults,coverage:'gap'}).map(t=>t.id),['b'])
  assert.equal(filterTasks(tasks,taskFilterDefaults).length,2)
})
test('search covers aliases, provenance, English names, custom tags and normalized text',()=>{
  const index=new Map(tasks.map(t=>[t.id,taskSearchText(t)]))
  for(const query of ['桌面整理','ＡＲＲＡＮＧＥ-DESK-ITEMS',' old-1 ','复核','书房','办公室','千觉']){
    const expected=filterTasks(tasks,{...taskFilterDefaults,query})
    assert.ok(expected.length>0,query)
    assert.deepEqual(filterTasks(tasks,{...taskFilterDefaults,query},index),expected)
  }
  assert.equal(filterTasks(tasks,{...taskFilterDefaults,query:'no match'},index).length,0)
  const sparse=task('c',{english_names:undefined,scenes_primary:[],collection_modes:undefined,related_datasets:undefined})
  assert.deepEqual(filterTasks([sparse],{...taskFilterDefaults,scenes:['家居'],coverage:'gap'}),[sparse])
})

test('requester selection uses displayed demand sources independently of the collector',()=>{
  const candidates=[
    task('a',{sources:['suzhou'],demand_sources:[{name:'Memories'}]}),
    task('b',{sources:['xinyi'],allow_multiple_sources:true,demand_sources:[{name:'Memories'},{name:'其他需求方'}]}),
    task('c',{sources:['qianjue']}),
    task('d',{sources:['suzhou'],demand_sources:[{name:'Memories partner'}]}),
  ]
  const matching=(requesters,sources=[])=>filterTasks(candidates,{...taskFilterDefaults,requesters,sources}).map(t=>t.id)
  assert.deepEqual(matching(['Memories']),['a','b'])
  assert.deepEqual(matching(['Memories'],['suzhou']),['a'])
  assert.deepEqual(matching(['Memories'],['qianjue']),[])
  assert.deepEqual(matching(['其他需求方','千觉机器人']),['b','c'])
})

test('codes, configurations, secondary scenarios and typed ontology fields can be combined',()=>{
  const candidates=[
    task('t01',{source:'suzhou',sources:['suzhou'],demand_sources:[{name:'Memories'}],requirement_code:'T01',scene_primary:'制造',scene_secondary:'电子组装',config:'UMI + 触觉',tags:{scene_domain:'',capability:['精密插接'],object:['连接器'],custom:[]}}),
    task('t05',{source:'unassigned',sources:['unassigned'],demand_sources:[{name:'Memories'}],requirement_code:'T05',scene_primary:'制造',scene_secondary:'线束',config:'UMI + 触觉',tags:{scene_domain:'',capability:['柔性连接/理线'],object:['连接器/端子/线束'],custom:[]}}),
    task('mc001',{source:'xinyi',sources:['xinyi'],completion_evidence:{code:'MC001'},scene_primary:'家庭台面/洗护',scene_secondary:'',config:'',tags:{scene_domain:'',capability:['精密插接'],object:['连接器'],custom:[]}}),
  ]
  const matching=patch=>filterTasks(candidates,{...taskFilterDefaults,...patch}).map(item=>item.id)
  assert.deepEqual(matching({requirementCodes:['T01'],configurations:['UMI + 触觉']}),['t01'])
  assert.deepEqual(matching({scenes:['线束'],requirementCodes:['T05']}),['t05'])
  assert.deepEqual(matching({capabilities:['精密插接'],objects:['连接器']}),['t01','mc001'])
  assert.deepEqual(matching({requesters:['Memories'],sources:['suzhou'],configurations:['UMI + 触觉']}),['t01'])
})
