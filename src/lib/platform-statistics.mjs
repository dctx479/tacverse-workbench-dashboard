const numeric=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0

export function platformMetrics(dataset){
  if(!['huggingface','modelscope'].includes(dataset.platform))return {hours:null,episodes:null,frames:null}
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
  return [dataset.collector||'qianjue',id.collection_mode,raw.replace(/^remove-oring(?=-|$)/,'remove-o-ring'),id.batch].join('|')
}
export function selectPlatformBatches(records,identity,platform='all'){
  const groups=new Map()
  for(const record of records){
    if(!['huggingface','modelscope'].includes(record.platform)||record.metadata?.catalog_listing_status==='absent'||(platform!=='all'&&record.platform!==platform)||!identity(record).batch)continue
    const key=batchKey(record,identity)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(record)
  }
  const selected=[],issues=[]
  for(const [key,items] of groups){
    const ordered=[...items].sort((a,b)=>Number(platformMetrics(b).hours!==null)-Number(platformMetrics(a).hours!==null)||Number(b.platform==='huggingface')-Number(a.platform==='huggingface')||String(b.metadata?.catalog_refreshed_at||'').localeCompare(String(a.metadata?.catalog_refreshed_at||''))||a.id.localeCompare(b.id))
    const chosen=ordered[0];selected.push(chosen)
    const measure=platformMetrics(chosen)
    for(const other of ordered.slice(1)){
      const otherMeasure=platformMetrics(other)
      if(['hours','frames','episodes'].some(field=>measure[field]!==null&&otherMeasure[field]!==null&&Math.abs(measure[field]-otherMeasure[field])>(field==='hours'?1e-5:0)))issues.push({key,selected_id:chosen.id,other_id:other.id,message:'同一批次平台统计不同，按有效测量值及 HuggingFace 优先选取一份'})
    }
  }
  return {selected:selected.sort((a,b)=>a.id.localeCompare(b.id)),issues}
}
export function sumPlatformMetrics(records){
  const measurements=records.map(platformMetrics)
  return Object.fromEntries(['hours','episodes','frames'].map(field=>[field,measurements.length&&measurements.every(row=>row[field]!==null)?measurements.reduce((total,row)=>total+row[field],0):null]))
}
