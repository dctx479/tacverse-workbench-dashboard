const numeric=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0

export function isSampleDataset(dataset){return dataset.platform==='huggingface'&&dataset.statistics_role==='sample'}

export function isEgoDataset(dataset){
  const identifiers=[dataset.repo_id,dataset.hub_repo_id,dataset.hub_path,dataset.metadata?.hub_repo_id,dataset.metadata?.hub_path,dataset.collection_mode,dataset.config?.robot,dataset.capture?.robot_type]
  return identifiers.some(value=>typeof value==='string'&&/(^|[^a-z0-9])ego($|[^a-z0-9])/i.test(value))
}

export function isOutsideTaskStatistics(dataset){return isSampleDataset(dataset)||isEgoDataset(dataset)}

export function isPublicationRoot(dataset){
  return dataset.platform==='huggingface'&&(dataset.hub_repo_id==='TacVerse/TacVerse'||dataset.metadata?.hub_repo_id==='TacVerse/TacVerse'||dataset.repo_id==='TacVerse/TacVerse'||dataset.repo_id?.startsWith('TacVerse/TacVerse/'))
}

export function datasetFormat(dataset){
  if(dataset.platform==='inventory')return null
  if(dataset.data_format==='mcap')return 'mcap'
  return dataset.data_format==='lerobot'||numeric(dataset.metadata?.stats_fps)?'lerobot':null
}
export function formatLabel(format){return {mcap:'MCAP / XHE',lerobot:'LeRobot'}[format]||'格式未确认'}
export function dataFormats(records){return [...new Set(records.map(datasetFormat).filter(Boolean))].sort()}
export function knownPlatformHours(dataset){
  const hours=platformMetrics(dataset).hours
  return hours??(datasetFormat(dataset)==='mcap'&&numeric(dataset.mcap?.known_seconds)?dataset.mcap.known_seconds/3600:null)
}
export function partialPlatformMetrics(records){
  const measurements=records.map(dataset=>({...platformMetrics(dataset),hours:knownPlatformHours(dataset)}))
  const complete=records.map(platformMetrics)
  return Object.fromEntries(['hours','episodes','frames'].flatMap(field=>{
    const known=measurements.map(row=>row[field]).filter(value=>value!==null)
    return [['known_'+field,known.length?known.reduce((sum,value)=>sum+value,0):null],['unknown_'+field,complete.filter(row=>row[field]===null).length]]
  }))
}

export function platformMetrics(dataset){
  if(!['huggingface','modelscope'].includes(dataset.platform))return {hours:null,episodes:null,frames:null}
  if(datasetFormat(dataset)==='mcap')return {
    hours:dataset.mcap?.failed_files?.length?null:numeric(dataset.duration?.total_hours)?dataset.duration.total_hours:null,
    episodes:numeric(dataset.episodes)?dataset.episodes:null,frames:null,
  }
  const frames=numeric(dataset.total_frames)?dataset.total_frames:null
  const fps=dataset.metadata?.stats_fps||dataset.config?.fps
  const hours=frames!==null&&numeric(fps)&&fps>0?frames/fps/3600:numeric(dataset.duration?.total_hours)?dataset.duration.total_hours:null
  return {hours,frames,episodes:numeric(dataset.episodes)?dataset.episodes:null}
}
export function batchKey(dataset,identity){
  const id=identity(dataset)
  // Preserve a/b batches and the full date token. A shared task/day is not
  // evidence that two independently named batches contain the same data.
  const raw=id.source_english_name||id.english_name
  return [dataset.collector||'qianjue',id.collection_mode,raw.replace(/^remove-oring(?=-|$)/,'remove-o-ring'),id.batch||dataset.repo_id].join('|')
}
function modelscopePreference(dataset){
  if(dataset.platform!=='modelscope')return 0
  const repo=dataset.hub_repo_id||dataset.metadata?.hub_repo_id||'XenseRobotics/TacVerse-Raw'
  return repo==='XenseRobotics/TacVerse-Raw'?2:repo==='XenseRobotics/TacVerse-XHE'?1:0
}
export function selectPlatformBatches(records,identity,platform='all'){
  const groups=new Map()
  for(const record of records){
    if(!['huggingface','modelscope'].includes(record.platform)||isOutsideTaskStatistics(record)||record.metadata?.catalog_listing_status==='absent'||(platform!=='all'&&record.platform!==platform)||identity(record).record_kind!=='batch')continue
    const key=batchKey(record,identity)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(record)
  }
  const selected=[],issues=[]
  for(const [key,items] of groups){
    const ordered=[...items].sort((a,b)=>Number(platformMetrics(b).hours!==null)-Number(platformMetrics(a).hours!==null)||Number(knownPlatformHours(b)!==null)-Number(knownPlatformHours(a)!==null)||Number(b.platform==='huggingface')-Number(a.platform==='huggingface')||modelscopePreference(b)-modelscopePreference(a)||String(b.metadata?.catalog_refreshed_at||'').localeCompare(String(a.metadata?.catalog_refreshed_at||''))||a.id.localeCompare(b.id))
    const chosen=ordered[0];selected.push(chosen)
    const measure=platformMetrics(chosen)
    for(const other of ordered.slice(1)){
      const otherMeasure=platformMetrics(other)
      if(['hours','frames','episodes'].some(field=>measure[field]!==null&&otherMeasure[field]!==null&&Math.abs(measure[field]-otherMeasure[field])>(field==='hours'?1e-5:0)))issues.push({key,selected_id:chosen.id,other_id:other.id,message:'同一批次来源统计不同，按有效测量值、HuggingFace、Raw 优先选取一份'})
    }
  }
  return {selected:selected.sort((a,b)=>a.id.localeCompare(b.id)),issues}
}
export function sumPlatformMetrics(records){
  const measurements=records.map(platformMetrics)
  return Object.fromEntries(['hours','episodes','frames'].map(field=>[field,measurements.length&&measurements.every(row=>row[field]!==null)?measurements.reduce((total,row)=>total+row[field],0):null]))
}
