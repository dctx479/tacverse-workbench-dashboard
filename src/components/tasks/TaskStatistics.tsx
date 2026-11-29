'use client'
import {useMemo} from 'react'
import type {Task} from '@/lib/types'
import type {TaskDataRow} from '@/lib/data-domain.mjs'
import {getPlatformText} from '@/lib/utils'
import {DataFormatBadges} from '@/components/datasets/DataFormatBadges'
import {MeasuredValue} from '@/components/shared/MeasuredValue'
import {TaskIdentity} from './TaskIdentity'

export function TaskStatistics({rows,tasks,onTaskClick}:{rows:TaskDataRow[];tasks:Task[];onTaskClick:(id:string)=>void}) {
  const taskIndex=useMemo(()=>new Map(tasks.map(task=>[task.id,task])),[tasks])
  return <div className="surface overflow-x-auto"><table className="w-full text-sm"><thead className="bg-gray-50"><tr>{['任务信息 / 本体标签','采集模式','统计来源','时长(小时)','轨迹数','帧数','统计口径'].map(header=><th key={header} scope="col" className="p-3 text-left whitespace-nowrap">{header}</th>)}</tr></thead>
    <tbody>{rows.map((row,index)=>{const task=taskIndex.get(row.task_id);return <tr key={`${row.task_id}-${row.english_name}-${row.collection_mode}-${row.platform}-${index}`} className="border-t hover:bg-blue-50 cursor-pointer" onClick={()=>onTaskClick(row.task_id)}>
      <td className="p-3 min-w-[280px] max-w-md align-top">{task?<TaskIdentity task={task} englishNames={[row.english_name]} onOpen={()=>onTaskClick(row.task_id)}/>:<p>{row.task_name} / {row.english_name}</p>}</td>
      <td className="p-3 align-top whitespace-nowrap">{row.mode_label}<p className="text-xs font-mono text-gray-500">{row.collection_mode}</p><div className="flex flex-wrap gap-1 mt-2"><DataFormatBadges formats={row.data_formats}/></div></td>
      <td className="p-3 align-top">{row.platform==='all'?(row.platforms.map(getPlatformText).join(' / ')||'表格快照'):getPlatformText(row.platform)}</td>
      <td className="p-3 align-top tabular-nums font-semibold"><MeasuredValue value={row.hours} known={row.known_hours} unknown={row.unknown_hours} decimals={2}/></td>
      <td className="p-3 align-top tabular-nums"><MeasuredValue value={row.episodes} known={row.known_episodes} unknown={row.unknown_episodes}/></td>
      <td className="p-3 align-top tabular-nums"><MeasuredValue value={row.frames} known={row.known_frames} unknown={row.unknown_frames} unknownLabel={row.data_formats.includes('mcap')?'不适用 / 未统计':'未统计'}/></td>
      <td className="p-3 align-top whitespace-nowrap">{row.basis==='published'?'发布汇总参考':'日期批次去重'}<p className="text-xs text-gray-500">采用 {row.dataset_ids.length} 条 / 目录 {row.source_count} 条</p></td>
    </tr>})}</tbody></table>{!rows.length&&<p className="p-8 text-gray-500">暂无匹配的数据统计</p>}</div>
}
