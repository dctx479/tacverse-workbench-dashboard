export const COLLECTION_MODES = {
  'xtac-umi-g1': '带头显',
  'taccap-g1': '不带头显',
  unknown: '采集模式未标注',
}
// Explicitly reviewed aliases; collection modes and unrelated suffixes stay distinct.
const ENGLISH_ALIASES = {
  'xtac-umi-g1': {'insert-locating-pin-b':'insert-locating-pin'},
}
export function datasetIdentity(dataset) {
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
  const canonical=ENGLISH_ALIASES[mode]?.[english]||english
  return {collection_mode:mode,english_name:canonical,...(canonical!==english?{source_english_name:english}:{}),batch,record_kind:dataset.platform==='inventory'?'summary':batch?'batch':'published'}
}
function sumKnown(records,field) {
  const values=records.map(d=>field==='hours'?d.duration?.total_hours:d[field])
  return values.length&&values.every(v=>typeof v==='number'&&Number.isFinite(v))?values.reduce((a,b)=>a+b,0):null
}
// Prefer one published repository; otherwise use individual batches. A mirror
// with the same mode/name/date is counted once, preferring Hugging Face.
export function selectRecords(records,platform='all') {
  const candidates=records.filter(d=>['huggingface','modelscope'].includes(d.platform)&&(platform==='all'||d.platform===platform))
  const published=candidates.filter(d=>!datasetIdentity(d).batch)
  if(published.length){
    const knownHF=published.filter(d=>d.platform==='huggingface'&&d.duration)
    const known=published.filter(d=>d.duration)
    const preferred=knownHF.length?knownHF:known.length?known:published
    return [preferred.find(d=>!datasetIdentity(d).source_english_name)||preferred[0]]
  }
  const batches=new Map()
  for(const d of candidates.sort((a,b)=>Number(b.platform==='huggingface')-Number(a.platform==='huggingface'))){
    const id=datasetIdentity(d),key=id.collection_mode+'|'+id.english_name+'|'+id.batch
    if(!batches.has(key))batches.set(key,d)
  }
  return [...batches.values()]
}
export function taskDataRows(task,datasets,{mode='all',platform='all',split=false}={}) {
  const related=new Set(task.related_datasets||[])
  const groups=new Map()
  for(const d of datasets){
    if(!related.has(d.id))continue
    const identity=datasetIdentity(d)
    if(mode!=='all'&&identity.collection_mode!==mode)continue
    const key=identity.collection_mode+'|'+identity.english_name
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(d)
  }
  const rows=[]
  for(const records of groups.values()){
    const identity=datasetIdentity(records[0])
    const platforms=split?['huggingface','modelscope'].filter(p=>(platform==='all'||platform===p)&&records.some(d=>d.platform===p)):[platform]
    for(const source of platforms){
      const selected=selectRecords(records,source)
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
export function enrichSnapshot(snapshot) {
  const datasets=snapshot.datasets
  const catalogGroups=new Map()
  for(const d of datasets){
    Object.assign(d,datasetIdentity(d))
    if(d.platform!=='inventory'){
      const key=d.collection_mode+'|'+d.english_name
      if(!catalogGroups.has(key))catalogGroups.set(key,[])
      catalogGroups.get(key).push(d)
    }
  }
  for(const d of datasets.filter(d=>d.platform==='inventory')){
    d.reported_duration=d.reported_duration||structuredClone(d.duration)
    d.reported_source_platforms=['huggingface','modelscope']
    const records=catalogGroups.get(d.collection_mode+'|'+d.english_name)||[]
    d.source_platforms=[...new Set(records.map(r=>r.platform))]
    const selected=selectRecords(records)
    const hours=sumKnown(selected,'hours')
    d.stats_basis=hours!==null?'platform_catalog':'stock_snapshot'
    if(hours!==null){d.duration={total_hours:hours,total_seconds:hours*3600};d.episodes=sumKnown(selected,'episodes');d.total_frames=sumKnown(selected,'total_frames')??undefined}
    else d.duration=structuredClone(d.reported_duration)
  }
  for(const task of snapshot.tasks){
    task.code=task.code.replace(/^TV-/,'XR-')
    if(task.english_names_mode==='manual'){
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
      return [file,{name:'',file,reference:`${p.sheet} / ${p.row}`,description:'任务源文件',url:''}]
    })).values()]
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
  snapshot.metadata.statistics.inventory_hours=datasets.filter(d=>d.platform==='inventory').reduce((n,d)=>n+(d.duration?.total_hours||0),0)
  snapshot.metadata.statistics.stock_reported_hours=datasets.filter(d=>d.platform==='inventory').reduce((n,d)=>n+(d.reported_duration?.total_hours||0),0)
  snapshot.metadata.statistics.total_mappings=snapshot.tasks.filter(t=>t.related_datasets?.length).length
  snapshot.metadata.statistics.coverage_rate=Number((snapshot.tasks.length?snapshot.metadata.statistics.total_mappings/snapshot.tasks.length*100:0).toFixed(2))
  return snapshot
}
