import {hideSourceFilePaths,sourceFileName} from './source-files.mjs'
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
  const match=/-(\d{6}|\d{4})$/.exec(english)
  if(match){
    const date=match[1].length===4?'2000'+match[1]:'20'+match[1]
    const parsed=new Date(`${date.slice(0,4)}-${date.slice(4,6)}-${date.slice(6,8)}T00:00:00Z`)
    if(Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10).replaceAll('-','')===date){batch=match[1];english=english.slice(0,-match[0].length)}
  }
  return {collection_mode:mode,english_name:english,batch,record_kind:dataset.platform==='inventory'?'summary':batch?'batch':'published'}
}
const nameIndexes=new WeakMap()
export function knownEnglishNames(datasets,tasks=[]) {
  // Dataset identities are immutable in the editor; refresh replaces the array.
  let index=nameIndexes.get(datasets)
  if(!index||index.count!==datasets.length){
    index={count:datasets.length,names:new Set(datasets.map(d=>rawIdentity(d).english_name))}
    nameIndexes.set(datasets,index)
  }
  return new Set([...index.names,...tasks.flatMap(t=>t.english_names||[])])
}
export function datasetIdentity(dataset,knownNames) {
  const identity=rawIdentity(dataset),english=identity.english_name
  const match=/^(.+)[-_][a-z]$/i.exec(english)
  const recognized=['xtac-umi-g1','taccap-g1'].includes(identity.collection_mode)
  const confirmed=match&&(knownNames?.has(match[1])||(dataset.source_english_name===english&&dataset.english_name===match[1]))
  return recognized&&confirmed?{...identity,english_name:match[1],source_english_name:english}:identity
}
function sumKnown(records,field) {
  const values=records.map(d=>field==='hours'?d.duration?.total_hours:d[field])
  return values.length&&values.every(v=>typeof v==='number'&&Number.isFinite(v))?values.reduce((a,b)=>a+b,0):null
}
// Prefer the main publication; otherwise count each published letter variant
// once. Without publications, use batches keyed by mode/original name/date.
export function selectRecords(records,platform='all',knownNames=knownEnglishNames(records)) {
  const candidates=records.filter(d=>['huggingface','modelscope'].includes(d.platform)&&(platform==='all'||d.platform===platform))
  const identify=d=>datasetIdentity(d,knownNames)
  const published=candidates.filter(d=>!identify(d).batch)
  const prefer=items=>items.find(d=>d.platform==='huggingface'&&d.duration)||items.find(d=>d.duration)||items[0]
  if(published.length){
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
export function taskDataRows(task,datasets,{mode='all',platform='all',split=false}={}) {
  const names=knownEnglishNames(datasets,[task])
  const related=new Set(task.related_datasets||[])
  const groups=new Map()
  for(const d of datasets){
    if(!related.has(d.id))continue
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
      const selected=selectRecords(records,source,names)
      const summary=records.find(d=>d.platform==='inventory')
      const fallback=!selected.length&&source==='all'?summary:null
      const chosen=selected.length?selected:fallback?[fallback]:[]
      if(!chosen.length)continue
      rows.push({task_id:task.id,task_name:task.name,task_code:task.code,english_name:identity.english_name,collection_mode:identity.collection_mode,
        mode_label:COLLECTION_MODES[identity.collection_mode],platform:source,
        platforms:[...new Set(selected.map(d=>d.platform))],hours:sumKnown(chosen,'hours'),episodes:sumKnown(chosen,'episodes'),frames:sumKnown(chosen,'total_frames'),
        dataset_ids:chosen.map(d=>d.id),basis:fallback?'stock_snapshot':chosen.some(d=>datasetIdentity(d).batch)?'batches':'published',
        source_count:records.filter(d=>d.platform!=='inventory').length})
    }
  }
  return rows
}
export function taskDataHours(rows) {
  return rows.length && rows.every(r=>typeof r.hours==='number'&&Number.isFinite(r.hours))
    ? rows.reduce((sum,row)=>sum+row.hours,0) : null
}
export function inventorySummaryHours(datasets) {
  const names=knownEnglishNames(datasets),groups=new Map()
  for(const d of datasets.filter(d=>d.platform==='inventory')){
    const id=datasetIdentity(d,names),key=id.collection_mode+'|'+id.english_name
    if(!groups.has(key)||!id.source_english_name)groups.set(key,d)
  }
  return [...groups.values()].reduce((sum,d)=>sum+(d.duration?.total_hours||0),0)
}
export function selectTaskDemandSources(task) {
  const sources=(task.demand_sources||[]).flatMap(source=>{
    const files=(source.file||'').split(/\r?\n/).map(file=>file.trim()).filter(Boolean)
    return (files.length?files:['']).map(file=>({...source,file}))
  })
  const unique=[...new Map(sources.map(source=>[[source.name||'',source.file.replace(/\\/g,'/').replace(/^\[\d+\]\s*/,''),source.url||''].join('|'),source])).values()]
  if(task.allow_multiple_sources===true)return unique
  const primary=task.source||task.sources?.[0]
  const score=source=>Number(Boolean(source.name?.trim()))*1000+Number(primary==='xinyi'&&source.file.includes('千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx'))*100
  return unique.length?[unique.reduce((best,source)=>score(source)>score(best)?source:best)]:[]
}
export function resolveDemandSources(task) {
  const labels={qianjue:'千觉',xinyi:'星依智能',boden:'博登',custom:'自定义',inventory:'存量记录'}
  const collectors=task.allow_multiple_sources===true?task.sources||[task.source]:[task.source||task.sources?.[0]]
  const collector=collectors.filter(Boolean).map(source=>labels[source]||source).join(' / ')
  const selected=selectTaskDemandSources(task)
  const sources=selected.length?selected:[{name:'',file:'',reference:'',description:'',url:''}]
  const explicit=sources.some(source=>source.name?.trim())
  return sources.map(source=>({...source,file:sourceFileName(source.file),reference:source.reference||'',description:source.description||'',url:/^https?:\/\//i.test(source.url||'')?source.url:'',name:source.name?.trim()||(explicit?'':collector||'未标注'),defaulted:!explicit}))
}
export function datasetRecordType(dataset) {
  const identity=datasetIdentity(dataset)
  return dataset.platform==='inventory'?'历史表记录':identity.batch?'采集批次':identity.source_english_name?'发布分库':'发布汇总'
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
      hours:sumKnown(selected,'hours'),episodes:sumKnown(selected,'episodes')}
  }).sort((a,b)=>Number(b.used_ids.length>0)-Number(a.used_ids.length>0))
}
function sumRows(rows,field) {
  return rows.length&&rows.every(row=>typeof row[field]==='number'&&Number.isFinite(row[field]))?rows.reduce((sum,row)=>sum+row[field],0):null
}
export function groupDatasets(datasets,tasks,{platform='inventory',mode='all',query=''}={}) {
  const names=knownEnglishNames(datasets,tasks),taskIndex=new Map(tasks.map(task=>[task.id,task]))
  const identitiesByRecord=new Map(datasets.map(dataset=>[dataset,datasetIdentity(dataset,names)]))
  const identify=dataset=>identitiesByRecord.get(dataset)
  const displayName=dataset=>{
    if(/[\u3400-\u9fff]/.test(dataset.name))return dataset.name
    const linked=[...new Set((dataset.related_tasks||[]).map(id=>taskIndex.get(id)?.name).filter(Boolean))]
    return linked.length===1?linked[0]:identify(dataset).english_name||dataset.name
  }
  const groups=new Map()
  for(const record of datasets){
    if(record.platform!==platform||(mode!=='all'&&identify(record).collection_mode!==mode))continue
    const name=displayName(record),key=name.normalize('NFKC').replace(/\s+/g,'').toLowerCase()
    if(!groups.has(key))groups.set(key,{id:key,name,records:[]})
    groups.get(key).records.push(record)
  }
  const result=[]
  for(const group of groups.values()){
    const text=[group.name,...group.records.flatMap(d=>[d.name,d.repo_id,d.english_name||'',d.scene_primary||'',...(d.tags?.scene||[]),...(d.tags?.capability||[])])].join(' ').toLowerCase()
    if(!text.includes(query.toLowerCase().trim()))continue
    const identities=new Set(group.records.map(d=>{const id=identify(d);return id.collection_mode+'|'+id.english_name}))
    const members=platform==='inventory'?datasets.filter(d=>group.records.includes(d)||(d.platform!=='inventory'&&identities.has(identify(d).collection_mode+'|'+identify(d).english_name))):group.records
    const fakeTask={id:group.id,name:group.name,code:'',english_names:group.records.map(d=>identify(d).english_name),related_datasets:members.map(d=>d.id)}
    let rows=taskDataRows(fakeTask,members,{platform:platform==='inventory'?'all':platform,mode})
    if(platform==='inventory')rows=rows.map(row=>{
      if(row.hours!==null)return row
      const summary=group.records.find(d=>identify(d).collection_mode===row.collection_mode&&identify(d).english_name===row.english_name)
      return summary?.duration?{...row,hours:summary.duration.total_hours,episodes:null,frames:null,basis:'stock_snapshot',dataset_ids:[summary.id],platforms:[]}:row
    })
    const modeGroups=new Map()
    for(const row of rows){if(!modeGroups.has(row.collection_mode))modeGroups.set(row.collection_mode,[]);modeGroups.get(row.collection_mode).push(row)}
    const used=[...new Set(rows.flatMap(row=>row.dataset_ids))]
    const selected=members.filter(d=>used.includes(d.id))
    result.push({...group,english_names:[...new Set(group.records.map(d=>identify(d).english_name))],collection_modes:[...new Set(group.records.map(d=>identify(d).collection_mode))],
      related_tasks:[...new Set(group.records.flatMap(d=>d.related_tasks||[]))],member_ids:members.map(d=>d.id),used_dataset_ids:used,
      rows,hours:sumRows(rows,'hours'),episodes:sumRows(rows,'episodes'),frames:sumRows(rows,'frames'),size_bytes:sumRows(selected,'size_bytes'),
      mode_rows:[...modeGroups.entries()].map(([collection_mode,rows])=>({collection_mode,mode_label:COLLECTION_MODES[collection_mode],hours:sumRows(rows,'hours'),episodes:sumRows(rows,'episodes'),frames:sumRows(rows,'frames')}))})
  }
  return result
}
export function enrichSnapshot(snapshot) {
  const datasets=snapshot.datasets
  const names=knownEnglishNames(datasets,snapshot.tasks)
  const catalogGroups=new Map()
  for(const d of datasets){
    const identity=datasetIdentity(d,names)
    delete d.source_english_name
    Object.assign(d,identity)
    if(d.platform!=='inventory'){
      const key=d.collection_mode+'|'+d.english_name
      if(!catalogGroups.has(key))catalogGroups.set(key,[])
      catalogGroups.get(key).push(d)
    }
  }
  const summaries=datasets.filter(d=>d.platform==='inventory')
  for(const d of summaries)d.reported_duration=d.reported_duration||structuredClone(d.duration)
  for(const d of summaries){
    d.reported_duration=d.reported_duration||structuredClone(d.duration)
    d.reported_source_platforms=['huggingface','modelscope']
    const records=catalogGroups.get(d.collection_mode+'|'+d.english_name)||[]
    d.source_platforms=[...new Set(records.map(r=>r.platform))]
    const selected=selectRecords(records,'all',names)
    const hours=sumKnown(selected,'hours')
    d.stats_basis=hours!==null?'platform_catalog':'stock_snapshot'
    if(hours!==null){d.duration={total_hours:hours,total_seconds:hours*3600};d.episodes=sumKnown(selected,'episodes');d.total_frames=sumKnown(selected,'total_frames')??undefined}
    else {
      const hours=summaries.filter(s=>s.collection_mode===d.collection_mode&&s.english_name===d.english_name).reduce((sum,s)=>sum+(s.reported_duration?.total_hours||0),0)
      d.duration={total_hours:hours,total_seconds:hours*3600}
    }
  }
  for(const task of snapshot.tasks){
    task.source_candidates=[...new Set([...(task.source_candidates||[]),...task.sources])]
    if(task.allow_multiple_sources!==true)task.sources=[task.sources.includes(task.source)?task.source:task.sources[0]]
    task.source=task.sources[0]
    task.code=task.code.replace(/^TV-/,'XR-')
    if(task.english_names_mode==='manual'){
      task.english_names=[...new Set((task.english_names||[]).map(name=>datasets.find(d=>d.source_english_name===name)?.english_name||name))]
      const names=new Set(task.english_names||[])
      const ids=datasets.filter(d=>names.has(d.english_name)).map(d=>d.id)
      task.related_datasets=ids
      const mapping=snapshot.mappings.find(m=>m.task_id===task.id)
      if(mapping){mapping.datasets=ids.map(id=>{const d=datasets.find(d=>d.id===id);return {dataset_id:id,platform:d.platform,repo_id:d.repo_id,match_type:'manual',match_confidence:1}});mapping.coverage_status=ids.length?'partial':'gap'}
    }else {
      const names=new Set(datasets.filter(d=>task.related_datasets?.includes(d.id)).map(d=>d.english_name))
      const mapping=snapshot.mappings.find(m=>m.task_id===task.id)
      if(task.english_names_mode!=='auto'&&!mapping?.datasets.some(d=>d.match_type==='manual')){
        for(const d of datasets.filter(d=>d.source_english_name&&names.has(d.english_name))){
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
    task.demand_sources=task.demand_sources||[...new Map(task.provenance.map(p=>{
      const file=p.details?.['来源文件']||p.file
      const sheet=p.details?.['来源文件']?(p.details['来源工作表']||p.sheet):p.sheet
      const row=p.details?.['来源文件']?(p.details['来源行号']||p.row):p.row
      return [file,{name:'',file,reference:`${sheet} / ${row}`,description:'任务源文件',url:''}]
    })).values()]
    task.demand_source_candidates=[...new Map([...(task.demand_source_candidates||[]),...task.demand_sources].map(source=>[JSON.stringify(source),source])).values()]
    task.demand_sources=selectTaskDemandSources(task)
    const mapping=snapshot.mappings.find(m=>m.task_id===task.id)
    if(mapping){mapping.task_source=task.source;mapping.task_sources=task.sources}
  }
  for(const d of datasets){
    const tasks=snapshot.tasks.filter(t=>t.related_datasets?.includes(d.id))
    d.related_tasks=tasks.map(t=>t.id)
    if(d.source_english_name&&tasks.length&&['scene','capability','object'].every(tag=>!d.tags[tag].length)){
      d.tags={...d.tags,scene:[...new Set(tasks.map(t=>t.tags.scene_domain).filter(Boolean))],capability:[...new Set(tasks.flatMap(t=>t.tags.capability))],object:[...new Set(tasks.flatMap(t=>t.tags.object))]}
    }
  }
  snapshot.metadata.unmatched_inventory=datasets.filter(d=>d.platform==='inventory'&&!d.related_tasks.length).map(d=>({dataset_id:d.id,task_name:d.name,row:d.provenance?.[0]?.row||0}))
  snapshot.metadata.warnings=snapshot.metadata.warnings.filter(w=>!/^\d+条存量记录未找到/.test(w))
  if(snapshot.metadata.unmatched_inventory.length)snapshot.metadata.warnings.push(`${snapshot.metadata.unmatched_inventory.length}条存量记录未找到确定规划关联，保留待确认，不猜测供应方。`)
  snapshot.metadata.statistics.inventory_hours=inventorySummaryHours(datasets)
  snapshot.metadata.statistics.stock_reported_hours=datasets.filter(d=>d.platform==='inventory').reduce((n,d)=>n+(d.reported_duration?.total_hours||0),0)
  snapshot.metadata.statistics.total_mappings=snapshot.tasks.filter(t=>t.related_datasets?.length).length
  snapshot.metadata.statistics.coverage_rate=Number((snapshot.tasks.length?snapshot.metadata.statistics.total_mappings/snapshot.tasks.length*100:0).toFixed(2))
  snapshot.metadata.statistics.source_counts={}
  for(const task of snapshot.tasks)for(const source of task.sources)snapshot.metadata.statistics.source_counts[source]=(snapshot.metadata.statistics.source_counts[source]||0)+1
  return hideSourceFilePaths(snapshot)
}
