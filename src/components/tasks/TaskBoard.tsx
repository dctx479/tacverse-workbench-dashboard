'use client'
import {useState} from 'react'
import type {Task,TaskStatus} from '@/lib/types'
import {SourceBadge} from '@/components/shared/SourceBadge'
import {CardSkeleton} from '@/components/shared/LoadingSkeleton'
import {COLLECTION_MODES,type TaskDataMetrics} from '@/lib/data-domain.mjs'
import {useTaskMetrics} from '@/hooks/useTaskMetrics'
import {TaskIdentity} from './TaskIdentity'

interface TaskBoardProps {tasks:Task[];onTaskClick:(task:Task)=>void;loading?:boolean;mode?:string;platform?:string;basis?:import('@/lib/data-domain.mjs').StatisticsBasis}
const columns:{status:TaskStatus;label:string}[]=[
  {status:'planned',label:'计划中'},
  {status:'in_progress',label:'进行中'},
  {status:'completed',label:'已完成'},
  {status:'merged',label:'已合并'},
  {status:'failed',label:'失败'},
]
export function TaskBoard({tasks,onTaskClick,loading,mode='all',platform='all',basis='collection'}:TaskBoardProps) {
  const metrics=useTaskMetrics(tasks,mode,platform,basis)
  if(loading)return <CardSkeleton/>
  return <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">{columns.map(column=>{
    const items=tasks.filter(task=>task.status===column.status)
    return <section key={column.status} className="surface overflow-hidden"><div className="px-4 py-3 border-b bg-gray-50 flex justify-between items-center"><h2 className="font-medium">{column.label}</h2><span className="text-xs text-gray-500 tabular-nums">{items.length}</span></div><div className="p-3 space-y-3 max-h-[70vh] overflow-y-auto">{items.length?<TaskColumn tasks={items} metrics={metrics} onTaskClick={onTaskClick}/>:<p className="py-8 text-center text-sm text-gray-500">暂无任务</p>}</div></section>
  })}</div>
}
function TaskColumn({tasks,metrics,onTaskClick}:{tasks:Task[];metrics:Map<string,TaskDataMetrics>;onTaskClick:(task:Task)=>void}) {
  const [limit,setLimit]=useState(20)
  return <>{tasks.slice(0,limit).map(task=>{const statistic=metrics.get(task.id)!;return <article key={task.id} onClick={()=>onTaskClick(task)} className="rounded-lg border bg-gray-50 p-3 space-y-3 cursor-pointer hover:border-blue-300">
    <TaskIdentity task={task} onOpen={()=>onTaskClick(task)}/>
    <div className="flex flex-wrap gap-1">{task.sources.map(source=><SourceBadge source={source} key={source} showIcon={false}/>)}</div>
    <p className="text-xs text-gray-500">{task.collection_modes?.map(value=>COLLECTION_MODES[value]).join(' / ')||'采集模式未标注'}</p>
    <div className="grid grid-cols-2 gap-2 text-xs"><div><p className="text-gray-500">数据时长</p><p className="font-semibold tabular-nums mt-1">{statistic.hours===null?'未统计':`${statistic.hours.toFixed(2)} h`}</p></div><div><p className="text-gray-500">轨迹数</p><p className="font-semibold tabular-nums mt-1">{statistic.episodes===null?'未统计':statistic.episodes.toLocaleString()}</p></div></div>
  </article>})}{tasks.length>limit&&<button onClick={()=>setLimit(limit+20)} className="btn-secondary w-full">查看更多（剩余 {tasks.length-limit} 项）</button>}</>
}
