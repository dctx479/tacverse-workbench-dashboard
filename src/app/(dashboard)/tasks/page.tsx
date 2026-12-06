'use client'
import {useMemo,useCallback,Suspense} from 'react'
import dynamic from 'next/dynamic'
import {useSearchParams} from 'next/navigation'
import {useWorkbench,DataState} from '@/lib/workbench'
import {useTaskFilters} from '@/hooks/useTaskFilters'
import {TaskTable} from '@/components/tasks/TaskTable'
import {TasksPageFilters} from '@/components/tasks/TasksPageFilters'
import {TaskSummary} from '@/components/tasks/TaskSummary'
import {ExportButton} from '@/components/shared/ExportButton'
import {PageHeader} from '@/components/shared/PageHeader'
import {StatisticsBasisControl} from '@/components/shared/StatisticsBasisControl'
import {SegmentedControl} from '@/components/shared/SegmentedControl'
import {TableSkeleton} from '@/components/shared/LoadingSkeleton'
import {taskDataRows,createTaskDataIndex,taskCollectionSummary} from '@/lib/data-domain.mjs'
import {taskExcelSheets} from '@/lib/task-export'
import type {Dataset,Task} from '@/lib/types'
const TaskBoard=dynamic(()=>import('@/components/tasks/TaskBoard').then(m=>m.TaskBoard),{loading:()=> <TableSkeleton/>})
const TaskStatistics=dynamic(()=>import('@/components/tasks/TaskStatistics').then(m=>m.TaskStatistics),{loading:()=> <TableSkeleton/>})
const TaskDetail=dynamic(()=>import('@/components/tasks/TaskDetail').then(m=>m.TaskDetail))
const empty:Task[]=[]
const emptyDatasets:Dataset[]=[]

export default function TasksPage(){return <Suspense fallback={<DataState/>}><Tasks/></Suspense>}
function Tasks(){
  const {data,error,loading}=useWorkbench(),params=useSearchParams()
  const tasks=data?.tasks||empty
  const datasets=data?.datasets||emptyDatasets
  const index=useMemo(()=>createTaskDataIndex(datasets),[datasets])
  const {filters,filtered,options,selections,update,reset,pending}=useTaskFilters(tasks,datasets,index)
  const {view,mode,platform,split,basis}=filters
  const selected=tasks.find(task=>task.id===params.get('task'))||null
  const select=useCallback((task:Task|null)=>{
    const next=new URLSearchParams(window.location.search)
    if(task)next.set('task',task.id);else next.delete('task')
    const query=next.toString()
    window.history.replaceState(null,'',`${window.location.pathname}${query?'?'+query:''}`)
  },[])
  const summary=useMemo(()=>taskCollectionSummary(filtered,datasets,{mode,platform,index,basis,selections}),[filtered,datasets,mode,platform,index,basis,selections])
  const statisticRows=useMemo(()=>view==='stats'?filtered.flatMap(task=>taskDataRows(task,datasets,{mode,platform,split,index,basis})):[],[filtered,datasets,view,mode,platform,split,index,basis])
  const excelSheets=useCallback(()=>taskExcelSheets(filtered,datasets,{mode,platform,index,basis}),[filtered,datasets,mode,platform,index,basis])
  if(!data||error||loading)return <div className="p-6"><DataState/></div>
  return <div className="page-content">
    <PageHeader title="任务管理" description={<span aria-live="polite">共 {tasks.length} 项来源任务 · 当前 {filtered.length} 项{pending?' · 正在筛选…':''}</span>}><SegmentedControl label="任务视图" value={view} onChange={view=>update({view})} items={[{value:'table',label:'表格'},{value:'board',label:'看板'},{value:'stats',label:'数据统计'}]}/><ExportButton data={filtered} filename="tasks" excelSheets={excelSheets}/></PageHeader>
    <TasksPageFilters filters={filters} options={options} update={update} reset={reset}/>
    <StatisticsBasisControl value={basis} onChange={basis=>update({basis})}/><TaskSummary summary={summary}/>
    <div aria-busy={pending}>
      {view==='stats'?<><p className="text-sm text-gray-600 mb-3">当前口径按平台元数据计算；日期批次与发布参考独立统计。拆分平台用于追溯，不能再次相加为去重总量。</p><TaskStatistics tasks={filtered} rows={statisticRows} onTaskClick={id=>select(tasks.find(task=>task.id===id)||null)}/></>:view==='table'?<TaskTable tasks={filtered} mode={mode} platform={platform} basis={basis} onTaskClick={select}/>:<TaskBoard tasks={filtered} mode={mode} platform={platform} basis={basis} onTaskClick={select}/>}
    </div>
    {selected&&<TaskDetail task={selected} statistics={{basis,mode,platform,split:view==='stats'&&split,index}} isOpen onClose={()=>select(null)}/>}
  </div>
}
