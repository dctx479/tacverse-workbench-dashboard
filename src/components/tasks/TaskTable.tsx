'use client'
import {useReactTable,flexRender,getCoreRowModel,getSortedRowModel,getPaginationRowModel,type ColumnDef,type SortingState,type VisibilityState} from '@tanstack/react-table'
import {useState,useMemo,useEffect} from 'react'
import {MeasuredValue} from '@/components/shared/MeasuredValue'
import {DataFormatBadges} from '@/components/datasets/DataFormatBadges'
import {SourceBadge} from '@/components/shared/SourceBadge'
import {TaskIdentity} from './TaskIdentity'
import {TableSkeleton} from '@/components/shared/LoadingSkeleton'
import {StatusBadge} from './StatusBadge'
import {ColumnVisibilityMenu} from './ColumnVisibilityMenu'
import {COLLECTION_MODES,resolveDemandSources,type TaskDataMetrics} from '@/lib/data-domain.mjs'
import {useTaskMetrics} from '@/hooks/useTaskMetrics'
import type {Task} from '@/lib/types'

interface TaskTableProps {tasks:Task[];onTaskClick:(task:Task)=>void;loading?:boolean;mode?:string;platform?:string;basis?:import('@/lib/data-domain.mjs').StatisticsBasis}
type TableTask=Task & TaskDataMetrics & {data_hours:number|null;data_formats:string[]}
const defaultVisibility={code:false,scene_secondary:false,planning:false,capabilities:false}

export function TaskTable({tasks,onTaskClick,loading,mode='all',platform='all',basis='collection'}:TaskTableProps) {
  const [sorting,setSorting]=useState<SortingState>([])
  const [columnVisibility,setColumnVisibility]=useState<VisibilityState>(defaultVisibility)
  const metrics=useTaskMetrics(tasks,mode,platform,basis)
  const tableData=useMemo<TableTask[]>(()=>tasks.map(task=>({...task,...metrics.get(task.id)!,data_hours:metrics.get(task.id)!.known_hours})),[tasks,metrics])
  useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem('workbench-task-columns')||'null');if(saved&&typeof saved==='object'&&!Array.isArray(saved))setColumnVisibility({...defaultVisibility,...Object.fromEntries(Object.entries(saved).filter(([,v])=>typeof v==='boolean'))})}catch{/* Invalid preferences use defaults. */}},[])
  const columns=useMemo<ColumnDef<TableTask>[]>(()=>[
    {accessorKey:'name',header:'任务信息',size:390,enableHiding:false,cell:({row})=><TaskIdentity task={row.original} onOpen={()=>onTaskClick(row.original)}/>},
    {accessorKey:'sources',header:'采集方',size:115,enableSorting:false,cell:({row})=><div className="flex flex-wrap gap-1">{row.original.sources.map(source=><SourceBadge key={source} source={source} showIcon={false}/>)}</div>},
    {id:'demand',header:'需求来源',size:150,enableSorting:false,cell:({row})=>{const sources=resolveDemandSources(row.original),files=sources.map(s=>s.file).filter(Boolean);return <div className="text-xs leading-5"><p>{[...new Set(sources.map(s=>s.name).filter(Boolean))].join(' / ')}</p>{sources.some(s=>s.defaulted)&&<p className="text-gray-500">默认采集方</p>}{files.length?<details onClick={event=>event.stopPropagation()}><summary className="cursor-pointer text-blue-700">{files.length} 个需求文件</summary>{files.map(file=><p key={file} className="mt-1 [overflow-wrap:anywhere]">{file}</p>)}</details>:<p className="text-gray-500">未绑定需求文件</p>}</div>}},
    {id:'modes',header:'采集模式',size:130,enableSorting:false,cell:({row})=><div className="space-y-2 text-xs">{row.original.collection_modes?.map(m=><p key={m}>{COLLECTION_MODES[m]}<span className="block font-mono text-gray-500 break-all">{m}</span></p>)}<div className="flex flex-wrap gap-1"><DataFormatBadges formats={row.original.data_formats}/></div></div>},
    {accessorKey:'data_hours',header:'数据时长(小时)',size:115,cell:({row})=><div><MeasuredValue value={row.original.hours} known={row.original.known_hours} unknown={row.original.unknown_hours} decimals={2}/><p className="mt-1 text-xs text-gray-500">{row.original.data_items} 项数据</p></div>},
    {id:'episodes',accessorFn:task=>task.known_episodes,header:'轨迹数 / 帧数',size:150,cell:({row})=><div className="space-y-1 tabular-nums"><MeasuredValue value={row.original.episodes} known={row.original.known_episodes} unknown={row.original.unknown_episodes}/><div className="text-xs text-gray-500"><span>帧数</span><MeasuredValue value={row.original.frames} known={row.original.known_frames} unknown={row.original.unknown_frames}/></div></div>},
    {accessorKey:'status',header:'状态',size:95,cell:({row})=><StatusBadge status={row.original.status}/>},
    {accessorKey:'code',header:'内部标识',size:200},
    {accessorKey:'scene_secondary',header:'次场景',size:140},
    {id:'planning',accessorFn:task=>task.duration.value,header:'规划时长',size:120,cell:({row})=>row.original.duration.value===null?'未标注':`${row.original.duration.value} ${row.original.duration.unit}`},
    {id:'capabilities',header:'能力标签',size:180,enableSorting:false,cell:({row})=>row.original.tags.capability.join(' / ')||'未标注'},
  ],[onTaskClick])
  const table=useReactTable({data:tableData,columns,getRowId:task=>task.id,state:{sorting,columnVisibility},onSortingChange:setSorting,onColumnVisibilityChange:setColumnVisibility,getCoreRowModel:getCoreRowModel(),getSortedRowModel:getSortedRowModel(),getPaginationRowModel:getPaginationRowModel(),initialState:{pagination:{pageSize:20}}})
  const rows=table.getRowModel().rows,{pageIndex,pageSize}=table.getState().pagination
  if(loading)return <TableSkeleton/>
  return <div className="surface overflow-hidden">
    <div className="flex flex-wrap justify-between items-center gap-3 px-4 py-3 border-b"><p className="text-xs text-gray-500">点击任务查看完整详情</p><div className="hidden lg:block"><ColumnVisibilityMenu columns={table.getAllLeafColumns()} onReset={()=>setColumnVisibility(defaultVisibility)} onSave={()=>{try{localStorage.setItem('workbench-task-columns',JSON.stringify(table.getState().columnVisibility))}catch{/* Storage may be unavailable. */}}}/></div></div>
    {!tasks.length?<p className="p-10 text-center text-gray-500">没有找到匹配的任务</p>:<>
      <div className="hidden lg:block overflow-x-auto" data-testid="task-table-scroll">
        <table className="w-full table-fixed" style={{minWidth:table.getTotalSize()}}><caption className="sr-only">任务规划列表，可排序并打开详情</caption><colgroup>{table.getVisibleLeafColumns().map(column=><col key={column.id} style={{width:column.getSize()}}/>)}</colgroup>
          <thead className="bg-gray-50 border-b">{table.getHeaderGroups().map(group=><tr key={group.id}>{group.headers.map(header=><th key={header.id} scope="col" aria-sort={header.column.getIsSorted()==='asc'?'ascending':header.column.getIsSorted()==='desc'?'descending':'none'} className={`px-3 py-3 text-xs font-medium text-gray-600 whitespace-nowrap ${['data_hours','episodes'].includes(header.column.id)?'text-right':'text-left'}`}>{header.column.getCanSort()?<button onClick={header.column.getToggleSortingHandler()} className={`flex items-center gap-1 ${['data_hours','episodes'].includes(header.column.id)?'ml-auto':''}`}><span>{flexRender(header.column.columnDef.header,header.getContext())}</span><span aria-hidden="true">{header.column.getIsSorted()==='asc'?'↑':header.column.getIsSorted()==='desc'?'↓':'↕'}</span></button>:flexRender(header.column.columnDef.header,header.getContext())}</th>)}</tr>)}</thead>
          <tbody className="divide-y">{rows.map(row=><tr key={row.id} onClick={()=>onTaskClick(row.original)} className="hover:bg-gray-50 cursor-pointer">{row.getVisibleCells().map(cell=><td key={cell.id} className={`px-3 py-3 text-sm align-top [overflow-wrap:anywhere] ${['data_hours','episodes'].includes(cell.column.id)?'text-right':''}`}>{flexRender(cell.column.columnDef.cell,cell.getContext())}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="lg:hidden divide-y" data-testid="task-mobile-list">{rows.map(row=><article key={row.id} className="p-4 space-y-3"><StatusBadge status={row.original.status}/><TaskIdentity task={row.original} onOpen={()=>onTaskClick(row.original)}/><div className="flex flex-wrap gap-2">{row.original.sources.map(s=><SourceBadge source={s} key={s} showIcon={false}/>)}</div><p className="text-xs text-gray-600">{row.original.collection_modes?.map(mode=>COLLECTION_MODES[mode]).join(' / ')||'采集模式未标注'}</p><div className="flex flex-wrap gap-1"><DataFormatBadges formats={row.original.data_formats}/></div><div className="grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3"><div><p className="text-xs text-gray-500">数据时长</p><MeasuredValue value={row.original.hours} known={row.original.known_hours} unknown={row.original.unknown_hours} decimals={2} suffix=" 小时"/></div><div><p className="text-xs text-gray-500">轨迹数</p><MeasuredValue value={row.original.episodes} known={row.original.known_episodes} unknown={row.original.unknown_episodes}/></div></div><button onClick={()=>onTaskClick(row.original)} className="text-sm text-blue-700">查看任务详情 →</button></article>)}</div>
    </>}
    <div className="px-4 py-3 border-t flex flex-wrap gap-3 items-center justify-between text-sm text-gray-600"><span>显示 {tasks.length?pageIndex*pageSize+1:0} 到 {Math.min((pageIndex+1)*pageSize,tasks.length)} 条，共 {tasks.length} 条</span><div className="flex flex-wrap gap-2 items-center"><label className="flex gap-2 items-center">每页<select aria-label="每页任务数" value={pageSize} onChange={e=>table.setPageSize(Number(e.target.value))} className="rounded border p-1">{[20,50,100].map(size=><option key={size}>{size}</option>)}</select></label><button aria-label="上一页任务" onClick={()=>table.previousPage()} disabled={!table.getCanPreviousPage()} className="btn-secondary disabled:opacity-40">上一页</button><span>第 {tasks.length?pageIndex+1:0} / {table.getPageCount()} 页</span><button aria-label="下一页任务" onClick={()=>table.nextPage()} disabled={!table.getCanNextPage()} className="btn-secondary disabled:opacity-40">下一页</button></div></div>
  </div>
}
