import {hideSourceFilePaths,sourceFileName,TASK_REFERENCE_FILES} from './source-files.mjs'
import {companyName,canAssignDataset} from './companies.mjs'
import {refreshOntologyCounts} from './ontology.mjs'
import {alignPhase1Task,taskTagValues} from './phase1-planning.mjs'
import {platformMetrics,knownPlatformHours,partialPlatformMetrics,dataFormats,isPublicationRoot,isEgoDataset,isSampleDataset,isOutsideTaskStatistics,selectPlatformBatches,sumPlatformMetrics} from './platform-statistics.mjs'
// Reviewed spelling only. Company assignment is validated separately.
const ENGLISH_NAME_ALIASES={'remove-oring':'remove-o-ring'}
export const COLLECTION_MODES = {
  'xtac-umi-g1': '带头显',
  'taccap-g1': '不带头显',
  unknown: '采集模式未标注',
}
function rawIdentity(dataset) {
  const slug=dataset.repo_id.split('/').at(-1)
  let mode=dataset.collection_mode||'unknown'
  if(slug.startsWith('xtac-umi-g1-'))mode='xtac-umi-g1'
  if(slug.startsWith('taccap-g1-'))mode='taccap-g1'
  if(dataset.platform==='inventory')mode=dataset.collection_type==='带头显'?'xtac-umi-g1':dataset.collection_type==='不带头显'?'taccap-g1':'unknown'
  let english=slug.replace(/^(xtac-umi-g1-|taccap-g1-)/,'')
  let batch=''
  const match=/-(\d{6}|\d{4})([a-z])?$/.exec(english)
  if(match){
    const date=match[1].length===4?'2000'+match[1]:'20'+match[1]
    const parsed=new Date(`${date.slice(0,4)}-${date.slice(4,6)}-${date.slice(6,8)}T00:00:00Z`)
    if(Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10).replaceAll('-','')===date){batch=match[1];english=english.slice(0,-match[0].length)+(match[2]?'-'+match[2]:'')}
  }
  let record_kind
  if(isEgoDataset(dataset))record_kind='reference'
  else if(isSampleDataset(dataset))record_kind='sample'
  else if(dataset.platform==='inventory')record_kind='summary'
  else if(dataset.statistics_role==='reference')record_kind='reference'
  else if(isPublicationRoot(dataset)||dataset.statistics_role==='publication')record_kind='published'
  else if(batch||dataset.platform==='huggingface'&&dataset.statistics_role==='collection')record_kind='batch'
  else if(dataset.statistics_role==='collection')record_kind='reference'
  else record_kind='published'
  return {collection_mode:mode,english_name:english,batch,record_kind}
}
const nameIndexes=new WeakMap()
export function knownEnglishNames(datasets,tasks=[]) {
  // Dataset identities are immutable in the editor; refresh replaces the array.
  let index=nameIndexes.get(datasets)
  if(!index||index.count!==datasets.length){
    index={count:datasets.length,names:new Set(datasets.filter(d=>!isOutsideTaskStatistics(d)).map(d=>rawIdentity(d).english_name))}
    nameIndexes.set(datasets,index)
  }
  return new Set([...index.names,...tasks.flatMap(t=>t.english_names||[])])
}
export function datasetIdentity(dataset,knownNames) {
  const identity=rawIdentity(dataset),english=identity.english_name
  const match=/^(.+)[-_][a-z]$/i.exec(english)
  const recognized=['xtac-umi-g1','taccap-g1'].includes(identity.collection_mode)
  const confirmed=match&&(knownNames?.has(match[1])||(dataset.source_english_name===english&&dataset.english_name===match[1]))
  const grouped=recognized&&confirmed?{...identity,english_name:match[1],source_english_name:english}:identity
  const alias=recognized&&ENGLISH_NAME_ALIASES[grouped.english_name]
  return alias?{...grouped,english_name:alias,source_english_name:grouped.source_english_name||grouped.english_name}:grouped
}
function sumKnown(records,field) {
  const values=records.map(d=>field==='hours'?d.duration?.total_hours:d[field])
  return values.length&&values.every(v=>typeof v==='number'&&Number.isFinite(v))?values.reduce((a,b)=>a+b,0):null
}
// Prefer the main publication; otherwise count each published letter variant
// once. Without publications, use batches keyed by mode/original name/date.
export function selectRecords(records,platform='all',knownNames=knownEnglishNames(records)) {
  const candidates=records.filter(d=>!isOutsideTaskStatistics(d)&&d.statistics_role!=='reference'&&['huggingface','modelscope'].includes(d.platform)&&d.metadata?.catalog_listing_status!=='absent'&&(platform==='all'||d.platform===platform))
  const identify=d=>datasetIdentity(d,knownNames)
  const published=candidates.filter(d=>identify(d).record_kind==='published')
  const prefer=items=>items.find(d=>isPublicationRoot(d)&&platformMetrics(d).hours!==null)||items.find(d=>d.platform==='huggingface'&&platformMetrics(d).hours!==null)||items.find(d=>platformMetrics(d).hours!==null)||items.find(d=>knownPlatformHours(d)!==null)||items[0]
  if(published.length){
    const root=published.filter(isPublicationRoot)
    if(root.length){
      const key=d=>{
        const id=identify(d)
        return [id.collection_mode,id.source_english_name||id.english_name,id.batch].join('|')
      }
      return [...new Set(root.map(key))].map(name=>prefer(published.filter(d=>key(d)===name)))
    }
    const canonical=published.filter(d=>!identify(d).source_english_name)
    if(canonical.length)return [prefer(canonical)]
    const variants=new Map()
    for(const d of published){
      const id=identify(d),key=id.collection_mode+'|'+id.source_english_name
      if(!variants.has(key))variants.set(key,[])
      variants.get(key).push(d)
    }
    return [...variants.values()].map(prefer)
  }
  const batches=new Map()
  for(const d of candidates.sort((a,b)=>Number(b.platform==='huggingface')-Number(a.platform==='huggingface'))){
    const id=identify(d),key=id.collection_mode+'|'+(id.source_english_name||id.english_name)+'|'+id.batch
    if(!batches.has(key))batches.set(key,d)
  }
  return [...batches.values()]
}
export function createTaskDataIndex(datasets) {
  return {names:knownEnglishNames(datasets),byId:new Map(datasets.map(dataset=>[dataset.id,dataset]))}
}
export function selectStatisticsRecords(records,{basis='collection',platform='all',names=knownEnglishNames(records)}={}){
  return basis==='publication'?{selected:selectRecords(records.filter(d=>datasetIdentity(d,names).record_kind==='published'),platform,names),issues:[]}:
    selectPlatformBatches(records,d=>datasetIdentity(d,names),platform)
}
export function inventoryDataGroups(datasets){
  const names=knownEnglishNames(datasets),groups=new Map()
  for(const d of datasets){
    if(isOutsideTaskStatistics(d))continue
    const id=datasetIdentity(d,names)
    if(d.platform!=='inventory'&&(!['huggingface','modelscope'].includes(d.platform)||id.collection_mode==='unknown'))continue
    const key=id.collection_mode+'|'+id.english_name
    if(!groups.has(key))groups.set(key,{id:key,...id,records:[]})
    groups.get(key).records.push(d)
  }
  return [...groups.values()]
}
export function inventoryStatistics(datasets,basis='collection'){
  const rows=inventoryDataGroups(datasets).map(group=>{
    const selection=selectStatisticsRecords(group.records,{basis,names:knownEnglishNames(datasets)})
    return {...group,...selection,...sumPlatformMetrics(selection.selected),known_hours:selection.selected.reduce((sum,d)=>sum+(knownPlatformHours(d)??0),0)}
  }).filter(row=>row.selected.length)
  const known=rows.filter(row=>row.hours!==null)
  return {hours:rows.reduce((sum,row)=>sum+row.known_hours,0),items:rows.length,unknown:rows.length-known.length,records:rows.reduce((sum,row)=>sum+row.selected.length,0),issues:rows.flatMap(row=>row.issues),rows}
}
export function taskDataRows(task,datasets,{mode='all',platform='all',split=false,index,basis='collection'}={}) {
  const names=index?new Set([...index.names,...(task.english_names||[])]):knownEnglishNames(datasets,[task])
  const related=new Set(task.related_datasets||[])
  const groups=new Map()
  for(const d of index?[...related].map(id=>index.byId.get(id)).filter(Boolean):datasets){
    if(!related.has(d.id)||isSampleDataset(d)||!canAssignDataset(task,d))continue
    const identity=datasetIdentity(d,names)
    if(mode!=='all'&&identity.collection_mode!==mode)continue
    const key=identity.collection_mode+'|'+identity.english_name
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(d)
  }
  const rows=[]
  for(const records of groups.values()){
    const identity=datasetIdentity(records[0],names)
    const platforms=split?['huggingface','modelscope'].filter(p=>(platform==='all'||platform===p)&&records.some(d=>d.platform===p)):[platform]
    for(const source of platforms){
      const {selected,issues}=selectStatisticsRecords(records,{platform:source,names,basis})
      const chosen=selected
      if(!chosen.length)continue
      rows.push({task_id:task.id,task_name:task.name,task_code:task.code,english_name:identity.english_name,collection_mode:identity.collection_mode,
        mode_label:COLLECTION_MODES[identity.collection_mode],platform:source,
        platforms:[...new Set(selected.map(d=>d.platform))],data_formats:dataFormats(chosen),...sumPlatformMetrics(chosen),...partialPlatformMetrics(chosen),
        dataset_ids:chosen.map(d=>d.id),basis:basis==='publication'?'published':'batches',issues,
        source_count:records.filter(d=>d.platform!=='inventory').length})
    }
  }
  return rows
}
export function taskDataHours(rows) {
  return rows.length && rows.every(r=>typeof r.hours==='number'&&Number.isFinite(r.hours))
    ? rows.reduce((sum,row)=>sum+row.hours,0) : null
}
export function taskDatasetSelections(tasks,datasets,options={}) {
  const index=options.index??createTaskDataIndex(datasets)
  return new Map(tasks.map(task=>[
    task.id,
    new Set(taskDataRows(task,datasets,{...options,index,split:false}).flatMap(row=>row.dataset_ids)),
  ]))
}
export function taskDataMetrics(rows) {
  const sum=key=>rows.length&&rows.every(row=>typeof row[key]==='number'&&Number.isFinite(row[key]))?rows.reduce((total,row)=>total+row[key],0):null
  const partial=Object.fromEntries(['hours','episodes','frames'].flatMap(field=>{
    const values=rows.map(row=>Object.hasOwn(row,'known_'+field)?row['known_'+field]:row[field]).filter(value=>typeof value==='number'&&Number.isFinite(value))
    return [['known_'+field,values.length?values.reduce((sum,value)=>sum+value,0):null],['unknown_'+field,rows.reduce((sum,row)=>sum+(row['unknown_'+field]??Number(row[field]===null)),0)]]
  }))
  return {hours:taskDataHours(rows),episodes:sum('episodes'),frames:sum('frames'),data_items:rows.length,...partial}
}
export function taskCollectionSummary(tasks,datasets,options={}) {
  // Re-select the union of related data once; per-task totals cannot be added
  // because one publication can belong to more than one planning task.
  const combined={id:'summary',name:'',code:'',sources:[...new Set(tasks.flatMap(task=>task.sources||[task.source]))],english_names:[...new Set(tasks.flatMap(task=>task.english_names||[]))],related_datasets:[...new Set(tasks.flatMap(task=>task.related_datasets||[]))]}
  const rows=taskDataRows(combined,datasets,{...options,split:false})
  const measured=datasets.filter(d=>rows.some(row=>row.dataset_ids.includes(d.id))&&knownPlatformHours(d)!==null)
  const knownSum=key=>{const known=rows.map(row=>row['known_'+key]).filter(value=>typeof value==='number'&&Number.isFinite(value));return known.length?known.reduce((total,value)=>total+value,0):null}
  const selections=options.selections??taskDatasetSelections(tasks,datasets,options)
  return {task_count:tasks.length,linked_tasks:tasks.filter(task=>selections.get(task.id)?.size).length,data_items:rows.length,
    hours:measured.length?measured.reduce((sum,d)=>sum+knownPlatformHours(d),0):null,episodes:knownSum('episodes'),unknown_hours:rows.filter(row=>row.hours===null).length,unknown_episodes:rows.filter(row=>row.episodes===null).length}
}
export function inventorySummaryHours(datasets) {
  return inventoryStatistics(datasets).hours
}
export function selectTaskDemandSources(task) {
  const sources=(task.demand_sources||[]).flatMap(source=>{
    const files=(source.file||'').split(/\r?\n/).map(file=>file.trim()).filter(file=>file&&!TASK_REFERENCE_FILES.includes(sourceFileName(file)))
    if(source.file&&!files.length)return []
    return (files.length?files:['']).map(file=>({...source,file}))
  })
  const unique=[...new Map(sources.map(source=>[[source.name||'',source.file.replace(/\\/g,'/').replace(/^\[\d+\]\s*/,''),source.url||''].join('|'),source])).values()]
  if(task.allow_multiple_sources===true)return unique
  const primary=task.source||task.sources?.[0]
  const score=source=>Number(Boolean(source.name?.trim()))*1000+Number(primary==='xinyi'&&source.file.includes('千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx'))*100
  return unique.length?[unique.reduce((best,source)=>score(source)>score(best)?source:best)]:[]
}
export function resolveDemandSources(task) {
  const collectors=task.allow_multiple_sources===true?task.sources||[task.source]:[task.source||task.sources?.[0]]
  const collector=collectors.filter(Boolean).map(companyName).join(' / ')
  const selected=selectTaskDemandSources(task)
  const sources=selected.length?selected:[{name:'',file:'',reference:'',description:'',url:''}]
  const explicit=sources.some(source=>source.name?.trim())
  return sources.map(source=>({...source,file:sourceFileName(source.file),reference:source.reference||'',description:source.description||'',url:/^https?:\/\//i.test(source.url||'')?source.url:'',name:source.name?.trim()||(explicit?'':collector||'未标注'),defaulted:!explicit}))
}
export function datasetRecordType(dataset) {
  if(isEgoDataset(dataset))return 'EGO · 暂不统计'
  if(isSampleDataset(dataset))return 'Sample 样本'
  const identity=datasetIdentity(dataset)
  if(identity.record_kind==='reference')return '集合外记录'
  return dataset.platform==='inventory'?'历史表记录':identity.record_kind==='batch'?'采集批次':identity.source_english_name?'发布分库':'发布汇总'
}
export function groupDatasetBindings(datasets,usedIds=[]) {
  const records=[...new Map(datasets.map(dataset=>[dataset.id,dataset])).values()]
  const names=knownEnglishNames(records),used=new Set(usedIds),groups=new Map()
  for(const dataset of records){
    const identity=datasetIdentity(dataset,names),key=identity.collection_mode+'|'+identity.english_name
    if(!groups.has(key))groups.set(key,{id:key,english_name:identity.english_name,collection_mode:identity.collection_mode,records:[]})
    groups.get(key).records.push(dataset)
  }
  return [...groups.values()].map(group=>{
    const selected=group.records.filter(dataset=>used.has(dataset.id)),purposes=new Set()
    for(const dataset of group.records){
      if(used.has(dataset.id))purposes.add('计入统计')
      if(dataset.platform==='inventory')purposes.add('历史表记录')
      else if(!used.has(dataset.id))purposes.add('仅供追溯')
    }
    return {...group,primary_id:(selected[0]||group.records[0]).id,used_ids:selected.map(dataset=>dataset.id),
      platforms:[...new Set(group.records.filter(dataset=>dataset.platform!=='inventory').map(dataset=>dataset.platform))],purposes:[...purposes],
      hours:sumKnown(selected,'hours'),episodes:sumKnown(selected,'episodes'),...partialPlatformMetrics(selected)}
  }).sort((a,b)=>Number(b.used_ids.length>0)-Number(a.used_ids.length>0))
}
function sumRows(rows,field) {
  return rows.length&&rows.every(row=>typeof row[field]==='number'&&Number.isFinite(row[field]))?rows.reduce((sum,row)=>sum+row[field],0):null
}
export function groupDatasets(datasets,tasks,{platform='inventory',mode='all',query='',basis='collection'}={}) {
  const names=knownEnglishNames(datasets,tasks),taskIndex=new Map(tasks.map(task=>[task.id,task]))
  const identitiesByRecord=new Map(datasets.map(dataset=>[dataset,datasetIdentity(dataset,names)]))
  const identify=dataset=>identitiesByRecord.get(dataset)
  const search=query.normalize('NFKC').toLowerCase().trim()
  const recordKind=basis==='publication'?'published':'batch'
  const displayName=dataset=>{
    if(/[\u3400-\u9fff]/.test(dataset.name))return dataset.name
    const linked=[...new Set((dataset.related_tasks||[]).map(id=>taskIndex.get(id)?.name).filter(Boolean))]
    return linked.length===1?linked[0]:identify(dataset).english_name||dataset.name
  }
  const groups=new Map()
  const inventoryGroups=platform==='inventory'?inventoryDataGroups(datasets):[]
  const recordsByIdentity=new Map(inventoryGroups.map(group=>[group.id,group.records]))
  const inventorySeeds=inventoryGroups.filter(group=>selectStatisticsRecords(group.records,{basis,names}).selected.length).map(group=>group.records.find(d=>d.platform==='inventory'&&!identify(d).source_english_name)||group.records.find(d=>d.platform==='inventory')||group.records[0])
  for(const record of platform==='inventory'?inventorySeeds:datasets){
    if(isOutsideTaskStatistics(record))continue
    if((platform!=='inventory'&&record.platform!==platform)||(mode!=='all'&&identify(record).collection_mode!==mode))continue
    const name=displayName(record),key=name.normalize('NFKC').replace(/\s+/g,'').toLowerCase()
    if(!groups.has(key))groups.set(key,{id:key,name,records:[]})
    groups.get(key).records.push(record)
  }
  const result=[]
  for(const group of groups.values()){
    const identities=new Set(group.records.map(d=>{const id=identify(d);return id.collection_mode+'|'+id.english_name}))
    const members=platform==='inventory'?[...identities].flatMap(id=>recordsByIdentity.get(id)??[]):group.records
    if(search){
      const searchable=members.filter(d=>['summary',recordKind].includes(identify(d).record_kind)&&d.metadata?.catalog_listing_status!=='absent')
      const text=[group.name,...searchable.flatMap(d=>[d.name,d.repo_id,d.english_name||'',d.scene_primary||'',...(d.tags?.scene||[]),...(d.tags?.capability||[])])].join(' ').normalize('NFKC').toLowerCase()
      if(!text.includes(search))continue
    }
    const fakeTask={id:group.id,name:group.name,code:'',sources:[...new Set(members.map(d=>d.collector).filter(Boolean))],english_names:group.records.map(d=>identify(d).english_name),related_datasets:members.map(d=>d.id)}
    const rows=taskDataRows(fakeTask,members,{platform:platform==='inventory'?'all':platform,mode,basis})
    if(!rows.length)continue
    const modeGroups=new Map()
    for(const row of rows){if(!modeGroups.has(row.collection_mode))modeGroups.set(row.collection_mode,[]);modeGroups.get(row.collection_mode).push(row)}
    const used=[...new Set(rows.flatMap(row=>row.dataset_ids))]
    const selected=members.filter(d=>used.includes(d.id))
    result.push({...group,english_names:[...new Set(rows.map(row=>row.english_name))],collection_modes:[...new Set(rows.map(row=>row.collection_mode))],
      related_tasks:[...new Set(selected.flatMap(d=>d.related_tasks||[]))],member_ids:members.map(d=>d.id),used_dataset_ids:used,
      rows,hours:sumRows(rows,'hours'),known_hours:rows.reduce((sum,row)=>sum+(row.known_hours??0),0),data_formats:dataFormats(selected),has_known_hours:selected.some(record=>knownPlatformHours(record)!==null),episodes:sumRows(rows,'episodes'),frames:sumRows(rows,'frames'),...partialPlatformMetrics(selected),size_bytes:sumRows(selected,'size_bytes'),
      mode_rows:[...modeGroups.entries()].map(([collection_mode,rows])=>({collection_mode,mode_label:COLLECTION_MODES[collection_mode],hours:sumRows(rows,'hours'),episodes:sumRows(rows,'episodes'),frames:sumRows(rows,'frames')}))})
  }
  return result
}
export function enrichSnapshot(snapshot) {
  // Remove retired mirror provenance when reading or refreshing older snapshots.
  delete snapshot.metadata.dsh_source
  for(const task of snapshot.tasks)task.provenance=task.provenance.filter(origin=>!Object.hasOwn(origin.details||{},'DSH记录ID')&&!Object.hasOwn(origin.details||{},'DSH来源哈希'))
  const datasets=snapshot.datasets
  const samples=snapshot.metadata.sample_collection
  const collections=snapshot.metadata.tacverse_collections
  const scoped=collections?.publication?.listed_at&&collections?.raw?.listed_at
  if(samples?.listed_at||scoped){
    const sampleRepos=new Set(samples?.items.map(item=>item.repo_id.toLowerCase()))
    const publications=new Set(collections?.publication?.repo_ids.map(repo=>repo.toLowerCase()))
    const raw=new Set(collections?.raw?.repo_ids.map(repo=>repo.toLowerCase()))
    for(const d of datasets){
      if(d.platform!=='huggingface')continue
      const repo=d.repo_id.toLowerCase(),hubRepo=(d.hub_repo_id||d.metadata?.hub_repo_id||d.repo_id).toLowerCase()
      const sample=sampleRepos.has(repo)||(!samples?.listed_at&&isSampleDataset(d))
      let role=d.statistics_role
      if(sample)role='sample'
      else if(scoped)role=publications.has(hubRepo)?'publication':raw.has(repo)||rawIdentity(d).batch?'collection':'reference'
      else if(isSampleDataset(d))role=undefined
      if(role===d.statistics_role)continue
      if(role)d.statistics_role=role
      else delete d.statistics_role
      nameIndexes.delete(datasets)
    }
  }
  const names=knownEnglishNames(datasets,snapshot.tasks)
  const catalogGroups=new Map()
  for(const d of datasets){
    const identity=datasetIdentity(d,names)
    delete d.source_english_name
    Object.assign(d,identity)
    if(d.platform!=='inventory'&&!isOutsideTaskStatistics(d)){
      const key=d.collection_mode+'|'+d.english_name
      if(!catalogGroups.has(key))catalogGroups.set(key,[])
      catalogGroups.get(key).push(d)
    }
  }
  const summaries=datasets.filter(d=>d.platform==='inventory')
  for(const d of summaries){
    delete d.reported_duration
    d.reported_source_platforms=['huggingface','modelscope']
    const records=catalogGroups.get(d.collection_mode+'|'+d.english_name)||[]
    d.source_platforms=[...new Set(records.map(r=>r.platform))]
    const selection=selectStatisticsRecords(records,{names}),metrics=sumPlatformMetrics(selection.selected)
    d.stats_basis=selection.selected.length?'platform_batches':'unavailable'
    d.stats_issues=selection.issues
    if(metrics.hours!==null)d.duration={total_hours:metrics.hours,total_seconds:metrics.hours*3600}
    else delete d.duration
    d.episodes=metrics.episodes;d.total_frames=metrics.frames??undefined
  }
  for(const task of snapshot.tasks){
    alignPhase1Task(task)
    for(const origin of task.provenance)if(origin.sheet==='场景分类'&&origin.details)delete origin.details['原表时长(小时)']
    task.source_candidates=[...new Set([...(task.source_candidates||[]),...task.sources])]
    if(task.allow_multiple_sources!==true)task.sources=[task.sources.includes(task.source)?task.source:task.sources[0]]
    task.source=task.sources[0]
    task.related_datasets=(task.related_datasets||[]).filter(id=>{const d=datasets.find(d=>d.id===id);return d&&!isOutsideTaskStatistics(d)&&canAssignDataset(task,d)})
    task.code=task.code.replace(/^TV-/,'XR-')
    if(task.english_names_mode==='manual'){
      task.english_names=[...new Set((task.english_names||[]).map(name=>datasets.find(d=>d.source_english_name===name)?.english_name||name))]
      const names=new Set(task.english_names||[])
      const ids=datasets.filter(d=>!isOutsideTaskStatistics(d)&&names.has(d.english_name)&&canAssignDataset(task,d)).map(d=>d.id)
      task.related_datasets=ids
      const mapping=snapshot.mappings.find(m=>m.task_id===task.id)
      if(mapping){mapping.datasets=ids.map(id=>{const d=datasets.find(d=>d.id===id);return {dataset_id:id,platform:d.platform,repo_id:d.repo_id,match_type:'manual',match_confidence:1}});mapping.coverage_status=ids.length?'partial':'gap'}
    }else {
      const names=new Set(datasets.filter(d=>task.related_datasets?.includes(d.id)).map(d=>d.english_name))
      const mapping=snapshot.mappings.find(m=>m.task_id===task.id)
      if(task.english_names_mode!=='auto'&&!mapping?.datasets.some(d=>d.match_type==='manual')){
        for(const d of datasets.filter(d=>!isOutsideTaskStatistics(d)&&d.source_english_name&&names.has(d.english_name)&&canAssignDataset(task,d))){
          if(!task.related_datasets.includes(d.id)){
            task.related_datasets.push(d.id)
            mapping?.datasets.push({dataset_id:d.id,platform:d.platform,repo_id:d.repo_id,match_type:'auto',match_confidence:1})
          }
        }
      }
      task.english_names=[...names]
    }
    for(const d of datasets.filter(d=>d.source_english_name&&task.related_datasets.includes(d.id)))task.aliases=[...new Set([...task.aliases,d.source_english_name,d.repo_id.split('/').at(-1)])]
    task.collection_modes=[...new Set(datasets.filter(d=>task.related_datasets?.includes(d.id)).map(d=>d.collection_mode))]
    task.demand_sources=task.demand_sources||[...new Map(task.provenance.filter(p=>p.role!=='reference'&&!TASK_REFERENCE_FILES.includes(sourceFileName(p.file))).slice().reverse().map(p=>{
      const file=p.details?.['来源文件']||p.file
      const sheet=p.details?.['来源文件']?(p.details['来源工作表']||p.sheet):p.sheet
      const row=p.details?.['来源文件']?(p.details['来源行号']||p.row):p.row
      return [file,{name:'',file,reference:`${sheet} / ${row}`,description:'任务源文件',url:''}]
    })).values()]
    task.demand_source_candidates=[...new Map([...(task.demand_source_candidates||[]),...task.demand_sources].map(source=>[JSON.stringify(source),source])).values()]
    task.demand_sources=selectTaskDemandSources(task)
    const mapping=snapshot.mappings.find(m=>m.task_id===task.id)
    if(mapping){mapping.task_source=task.source;mapping.task_sources=task.sources;mapping.datasets=mapping.datasets.filter(d=>task.related_datasets.includes(d.dataset_id));mapping.coverage_status=mapping.datasets.length?'partial':'gap'}
  }
  for(const d of datasets){
    const tasks=snapshot.tasks.filter(t=>t.related_datasets?.includes(d.id))
    d.related_tasks=tasks.map(t=>t.id)
    if(d.source_english_name&&tasks.length&&['scene','capability','object'].every(tag=>!d.tags[tag].length)){
      d.tags={...d.tags,scene:[...new Set(tasks.flatMap(t=>taskTagValues(t,'scene')))],capability:[...new Set(tasks.flatMap(t=>t.tags.capability))],object:[...new Set(tasks.flatMap(t=>t.tags.object))]}
    }
  }
  snapshot.metadata.unmatched_inventory=datasets.filter(d=>d.platform==='inventory'&&!d.related_tasks.length).map(d=>({dataset_id:d.id,task_name:d.name,row:d.provenance?.[0]?.row||0}))
  snapshot.metadata.warnings=snapshot.metadata.warnings.filter(w=>!/^\d+条存量记录未找到/.test(w))
  if(snapshot.metadata.unmatched_inventory.length)snapshot.metadata.warnings.push(`${snapshot.metadata.unmatched_inventory.length}条存量记录未找到确定规划关联，保留待确认，不猜测供应方。`)
  snapshot.metadata.statistics.inventory_hours=inventorySummaryHours(datasets)
  const collection=inventoryStatistics(datasets),publication=inventoryStatistics(datasets,'publication')
  Object.assign(snapshot.metadata.statistics,{collection_items:collection.items,collection_records:collection.records,collection_unknown:collection.unknown,publication_hours:publication.hours,publication_items:publication.items,publication_unknown:publication.unknown})
  snapshot.metadata.statistics_policy={version:scoped?4:2,default_basis:'collection',date_suffix:scoped?'required_outside_raw_collection':'required',reference_basis:'publication',historical_fallback:false,excel_quantities:'ignored',mirror_priority:['huggingface','modelscope'],conflicts:collection.issues}
  delete snapshot.metadata.statistics.stock_reported_hours
  for(const matrix of Object.values(snapshot.taxonomy.matrices))matrix.values=matrix.values.map(row=>row.map(value=>typeof value==='number'?(value>0?'○':null):value))
  snapshot.metadata.statistics.total_mappings=snapshot.tasks.filter(t=>t.related_datasets?.length).length
  snapshot.metadata.statistics.coverage_rate=Number((snapshot.tasks.length?snapshot.metadata.statistics.total_mappings/snapshot.tasks.length*100:0).toFixed(2))
  snapshot.metadata.statistics.source_counts={}
  for(const task of snapshot.tasks)for(const source of task.sources)snapshot.metadata.statistics.source_counts[source]=(snapshot.metadata.statistics.source_counts[source]||0)+1
  refreshOntologyCounts(snapshot)
  snapshot.metadata.statistics.total_tasks=snapshot.tasks.length
  return hideSourceFilePaths(snapshot)
}
