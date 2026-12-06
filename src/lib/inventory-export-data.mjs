import {datasetIdentity,datasetRecordType,knownEnglishNames,COLLECTION_MODES,inventoryDataGroups,selectStatisticsRecords} from './data-domain.mjs'
import {platformMetrics,knownPlatformHours,dataFormats,formatLabel,partialPlatformMetrics,sumPlatformMetrics} from './platform-statistics.mjs'
import {companyName} from './companies.mjs'

const labels={current:'采集批次存量',publication:'发布汇总参考'}

export function prepareInventoryWorkbook(snapshot,basis='current') {
  if(!Object.hasOwn(labels,basis))throw new Error('未知存量统计口径')
  const inventory=snapshot.datasets.filter(dataset=>dataset.platform==='inventory'),names=knownEnglishNames(snapshot.datasets)
  const identify=dataset=>datasetIdentity(dataset,names)
  const rows=[],details=[],reconciliation=[],source_records=[],mcap_files=[]
  let knownHours=0
  const compact=values=>values.length>2?[...values.slice(0,2),`其余 ${values.length-2} 条见「仓库记录」`].join('\n'):values.join('\n')
  const statisticsBasis=basis==='publication'?'publication':'collection'
  for(const group of inventoryDataGroups(snapshot.datasets)){
    const references=group.records.filter(record=>record.platform==='inventory')
    const summary=references.find(record=>!identify(record).source_english_name)||references[0]||group.records[0]
    const {selected,issues}=selectStatisticsRecords(group.records,{basis:statisticsBasis,names})
    if(!selected.length)continue
    knownHours+=selected.reduce((sum,record)=>sum+(knownPlatformHours(record)??0),0)
    const metrics=sumPlatformMetrics(selected),partial=partialPlatformMetrics(selected)
    const taskNames=[...new Set(snapshot.tasks.filter(task=>task.related_datasets?.includes(summary.id)).map(task=>task.name))]
    const name=references.length?summary.name:taskNames.length===1?taskNames[0]:group.english_name
    const collection=COLLECTION_MODES[group.collection_mode]||'采集模式未标注'
    const measured=selected.filter(record=>platformMetrics(record).hours!==null),knownRecords=selected.filter(record=>knownPlatformHours(record)!==null),known=knownRecords.length?knownRecords.reduce((sum,record)=>sum+knownPlatformHours(record),0):null
    rows.push({collection,scene:summary.scene_primary||'未标注',secondary:summary.scene_secondary||'未标注',name:metrics.hours===null?name+'（部分批次未统计）':name,english_name:group.english_name,hours:known,partial:metrics.hours===null})
    const evidenceText=(statisticsBasis==='publication'?'TacVerse 发布集合':'HF 采集仓库 / ModelScope Raw、XHE')+'；平台元数据'+(issues.length?`；${issues.length} 处平台冲突，HF 优先`:'')
    details.push({'采集方':companyName(summary.collector||'qianjue'),'采集类型':collection,'一级场景':summary.scene_primary||'未标注','二级场景':summary.scene_secondary||'未标注','任务名称':name,'英文数据名':group.english_name,
      '当前时长(小时)':metrics.hours,'轨迹数':metrics.episodes,'帧数':metrics.frames,'平均轨迹时长(秒)':metrics.hours!==null&&metrics.episodes>0?metrics.hours*3600/metrics.episodes:null,
      '数据格式':dataFormats(selected).map(formatLabel).join(' / '),'统计依据':evidenceText,
      '采用仓库':compact(selected.map(record=>record.repo_id)),'平台链接':compact(selected.map(record=>record.urls?.hub||'').filter(Boolean)),
      '分类参考位置':references.flatMap(record=>record.provenance.map(origin=>`${origin.file} / ${origin.sheet||''} / ${origin.row||''}`)).join('\n'),
      '目录更新时间':compact([...new Set(selected.map(record=>record.metadata?.catalog_refreshed_at||'未刷新').filter(Boolean))]),'已知部分时长(小时)':known,'已知轨迹数':partial.known_episodes,'已知帧数':partial.known_frames,'未统计轨迹记录数':partial.unknown_episodes,'未统计帧数记录数':partial.unknown_frames,'未统计批次数':selected.length-measured.length})
    const used=new Set(selected.map(record=>record.id))
    const kind=statisticsBasis==='collection'?'batch':'published'
    const candidates=group.records.filter(record=>['huggingface','modelscope'].includes(record.platform)&&record.metadata?.catalog_listing_status!=='absent'&&identify(record).record_kind===kind)
    for(const record of group.records.filter(record=>['huggingface','modelscope'].includes(record.platform))){
      const id=identify(record),measure=platformMetrics(record)
      source_records.push({'采集方':companyName(record.collector||'qianjue'),'英文数据名':group.english_name,'采集类型':collection,'来源平台':record.platform==='huggingface'?'HuggingFace':'ModelScope',
        '当前统计采用':used.has(record.id)?'是':'仅供追溯','原始仓库或英文名':record.repo_id,'平台链接':record.urls?.hub||'',
        '此记录时长(小时)':measure.hours,'轨迹数':measure.episodes,'帧数':measure.frames,
        '来源仓库':record.hub_repo_id||record.metadata?.hub_repo_id||record.repo_id,
        '数据格式':dataFormats([record]).map(formatLabel).join(' / ')||'未确认','MCAP消息数':record.mcap?.message_count??null,
        '已知录制时长(小时)':knownPlatformHours(record),'未读取MCAP文件数':record.mcap?.failed_files.length??null,
        '仓库口径':datasetRecordType(record),'日期后缀':id.batch,
        '元数据地址':record.metadata?.stats_source_url||'','元数据校验':record.metadata?.info_sha256||'',
        '刷新状态':record.metadata?.last_refresh_status||'旧缓存','平台冲突':issues.filter(issue=>issue.selected_id===record.id||issue.other_id===record.id).map(issue=>issue.message).join('\n'),
        '原始记录位置':record.provenance.map(origin=>[origin.file,origin.sheet||'',origin.row||''].join(' / ')).join('\n'),
        '目录更新时间':record.metadata?.catalog_refreshed_at||record.metadata?.last_modified||''})
      for(const file of record.mcap?.files||[])mcap_files.push({'仓库':record.hub_repo_id||record.repo_id,'原始目录':record.repo_id,'当前统计采用':used.has(record.id)?'是':'仅供追溯','文件':file.path,'版本':file.revision,'平台文件SHA256':file.source_sha256||'','episode标识':file.episode_id,'录制时长(秒)':file.duration_ns/1e9,'消息数':file.message_count,'时长依据':file.duration_basis,'文件大小(字节)':file.size_bytes,'元数据读取(字节)':file.range_body_bytes,'元数据校验':file.metadata_sha256})
      for(const file of record.mcap?.failed_files||[])mcap_files.push({'仓库':record.hub_repo_id||record.repo_id,'原始目录':record.repo_id,'当前统计采用':used.has(record.id)?'是':'仅供追溯','文件':file.path,'版本':'','平台文件SHA256':'','episode标识':'','录制时长(秒)':null,'消息数':null,'时长依据':'未统计：'+file.error,'文件大小(字节)':null,'元数据读取(字节)':null,'元数据校验':''})
    }
    reconciliation.push({'采集类型':collection,'任务名称':name,'英文数据名':group.english_name,'同口径平台记录数':candidates.length,'采用记录数':selected.length,'去重排除记录数':candidates.length-selected.length,'已知时长(小时)':known,'未统计批次数':selected.length-measured.length,'统计依据':evidenceText})
  }
  const matrices=['scene_capability','capability_object','scene_object'].map(key=>{const matrix=snapshot.taxonomy.matrices[key];return {
    name:{scene_capability:'场景域 × 任务族',capability_object:'任务族 × 操作物体',scene_object:'场景域 × 操作物体'}[key],heading:{scene_capability:'场景域 / 任务族',capability_object:'任务族 / 操作物体',scene_object:'场景域 / 操作物体'}[key],rows:matrix.rows,columns:matrix.columns,values:matrix.values.map(row=>row.map(value=>typeof value==='number'?(value>0?'○':null):value))}})
  return {kind:'inventory',basis,rows,matrices,details,reconciliation,source_records,mcap_files,
    metadata:{collector:'千觉机器人',generated_at:snapshot.metadata.generated_at||'',current_items:details.length,
      current_hours:knownHours,unknown_items:details.filter(row=>row['当前时长(小时)']===null).length,
      source_file:snapshot.metadata.source_policy?.authoritative?.qianjue||inventory[0]?.provenance[0]?.file||'',basis_label:labels[basis],
      scope:'统计仅采用 HF / MS 平台元数据。原表只参考分类、命名与格式，忽略其数据量；平台测量缺失标记未统计。LeRobot 按帧数 / FPS 计算时长，MCAP 按录制时长计算；消息数不作为帧数。',
      matrix_basis:'三张本体矩阵仅保留分类关系；○ 为原表关联或候选参考，空白不代表缺口，均不表示采集数量'}}
}
