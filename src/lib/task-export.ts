import type {Task,Dataset} from './types'
import type {ExcelSheet} from './excel-export'
import {taskDataRows,taskDataMetrics,COLLECTION_MODES,resolveDemandSources,type TaskDataIndex,type StatisticsBasis} from './data-domain.mjs'
import {formatLabel} from './platform-statistics.mjs'
import {getSourceName,getTaskStatusText} from './utils'
/** Compute workbook rows only when export is requested. */
export function taskExcelSheets(tasks:Task[],datasets:Dataset[],options:{mode:string;platform:string;index:TaskDataIndex;basis?:StatisticsBasis}):ExcelSheet[] {
  const {mode}=options
  return [
    {name:'任务汇总',rows:tasks.map(task=>{const metrics=taskDataMetrics(taskDataRows(task,datasets,options)),demands=resolveDemandSources(task);return {'任务名称':task.name,'英文数据名':task.english_names?.join('\n'),'场景域':task.tags.scene_domain,'任务族':task.tags.capability.join('\n'),'操作物体':task.tags.object.join('\n'),'采集模式':task.collection_modes?.filter(m=>mode==='all'||mode===m).map(m=>`${COLLECTION_MODES[m]} (${m})`).join('\n'),'状态':getTaskStatusText(task.status),'数据时长(小时)':metrics.known_hours,'轨迹数':metrics.known_episodes,'帧数':metrics.known_frames,'未统计时长记录数':metrics.unknown_hours,'未统计轨迹记录数':metrics.unknown_episodes,'未统计帧数记录数':metrics.unknown_frames,'数据项数':metrics.data_items,'采集方':task.sources.map(getSourceName).join('\n'),'需求方':[...new Set(demands.map(s=>s.name))].join('\n'),'需求来源文件':demands.map(s=>s.file).join('\n'),'需求说明':demands.map(s=>(s.defaulted?'默认采集方；':'')+s.description).join('\n'),'主场景':task.scene_primary,'备注':task.notes||'','内部标识':task.code}})},
    {name:'按来源统计',rows:tasks.flatMap(task=>taskDataRows(task,datasets,{...options,split:true}).map(row=>({'任务名称':row.task_name,'英文数据名':row.english_name,'场景域':task.tags.scene_domain,'任务族':task.tags.capability.join('\n'),'操作物体':task.tags.object.join('\n'),'采集模式':row.mode_label,'模式前缀':row.collection_mode,'来源平台':row.platform,'数据格式':row.data_formats.map(formatLabel).join(' / '),'数据时长(小时)':row.known_hours,'轨迹数':row.known_episodes,'帧数':row.known_frames,'未统计时长记录数':row.unknown_hours,'未统计轨迹记录数':row.unknown_episodes,'未统计帧数记录数':row.unknown_frames,'采用的数据记录':row.dataset_ids.join('\n'),'统计口径':row.basis,'内部标识':row.task_code})))},
  ]
}
