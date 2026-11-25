'use client'

import {
  useReactTable,
  flexRender,
  type ColumnDef,
  type SortingState,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
} from '@tanstack/react-table'
import { useState, useMemo } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn, getTaskStatusText } from '@/lib/utils'
import type { Task } from '@/lib/types'
import {SourceBadge} from '@/components/shared/SourceBadge'
import {taskDataRows,taskDataHours,COLLECTION_MODES,resolveDemandSources} from '@/lib/data-domain.mjs'
import {useWorkbench} from '@/lib/workbench'

interface TaskTableProps {
  tasks: Task[]
  onTaskClick: (task: Task) => void
  loading?: boolean
  mode?: string
  platform?: string
}
type TableTask = Task & {data_hours:number|null}

/**
 * 任务表格组件
 */
export function TaskTable({ tasks, onTaskClick, loading, mode='all', platform='all' }: TaskTableProps) {
  const [sorting, setSorting] = useState<SortingState>([])
  const {data}=useWorkbench()
  const tableData=useMemo<TableTask[]>(()=>tasks.map(task=>({...task,data_hours:taskDataHours(taskDataRows(task,data?.datasets||[],{mode,platform}))})),[tasks,data,mode,platform])

  const columns = useMemo<ColumnDef<TableTask>[]>(
    () => [
      {accessorKey:'sources',header:'采集方',cell:({row})=><div className="flex flex-wrap gap-1">{row.original.sources.map(s=><SourceBadge key={s} source={s} showIcon={false}/>)}</div>,enableSorting:false,size:140},
      {id:'demand',header:'需求来源',cell:({row})=>{const sources=resolveDemandSources(row.original),files=sources.map(s=>s.file).filter(Boolean);return <div className="text-xs leading-relaxed" title={files.join('\n')}>{[...new Set(sources.map(s=>s.name).filter(Boolean))].join(' / ')}{sources.some(s=>s.defaulted)&&<p className="text-gray-500">默认采集方</p>}<p className="text-gray-500 mt-1">{files.length?`已绑定 ${files.length} 个需求文件`:'未绑定需求文件'}</p></div>},enableSorting:false,size:210},
      {
        accessorKey: 'code',
        header: '内部标识',
        cell: ({ row }) => (
          <span className="font-mono text-xs whitespace-nowrap">{row.original.code}</span>
        ),
        size: 220,
      },
      {
        accessorKey: 'name',
        header: '任务名称',
        cell: ({ row }) => (
          <div className="min-w-0 whitespace-normal leading-relaxed" title={row.original.name}>
            {row.original.name}
            <p className="text-xs font-mono text-blue-700 whitespace-nowrap truncate mt-1" title={row.original.english_names?.join(' / ')}>{row.original.english_names?.join(' / ')||'英文数据名未关联'}</p>
          </div>
        ),
        size: 340,
      },
      {id:'modes',header:'采集模式',cell:({row})=><div className="text-xs space-y-1">{row.original.collection_modes?.map(m=><p key={m}>{COLLECTION_MODES[m]}<br/><span className="font-mono text-gray-500">{m}</span></p>)}</div>,enableSorting:false,size:180},
      {accessorKey:'data_hours',header:'数据时长(小时)',cell:({getValue})=>{const hours=getValue<number|null>();return hours===null?'未统计':hours.toFixed(2)},size:160},
      {
        accessorKey: 'scene_primary',
        header: '主场景',
        size: 150,
      },
      {
        accessorKey: 'scene_secondary',
        header: '次场景',
        size: 150,
      },
      {
        accessorKey: 'status',
        header: '状态',
        cell: ({ row }) => {
          const status = row.original.status
          const getStatusColor = () => {
            switch (status) {
              case 'completed':
              case 'merged':
                return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
              case 'failed':
                return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
              case 'in_progress':
                return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
              case 'planned':
                return 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300'
              default:
                return 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300'
            }
          }
          return (
            <span className={cn('inline-flex whitespace-nowrap px-2 py-1 text-xs font-medium rounded-full', getStatusColor())}>
              {getTaskStatusText(status)}
            </span>
          )
        },
        size: 110,
      },
      {
        accessorKey: 'duration.value',
        header: '规划时长',
        cell: ({ row }) => {
          const duration = row.original.duration
          return duration.value !== null ? `${duration.value} ${duration.unit}` : '未标注'
        },
        size: 130,
      },
      {
        accessorKey: 'tags.capability',
        header: '能力标签',
        cell: ({ row }) => {
          const capabilities = row.original.tags.capability
          if (capabilities.length === 0) return '-'
          return (
            <div className="flex flex-wrap gap-1 max-w-xs">
              {capabilities.slice(0, 2).map((cap, idx) => (
                <span
                  key={idx}
                  className="whitespace-nowrap px-1.5 py-0.5 text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded"
                >
                  {cap}
                </span>
              ))}
              {capabilities.length > 2 && (
                <span className="text-xs text-gray-500">+{capabilities.length - 2}</span>
              )}
            </div>
          )
        },
        enableSorting: false,
        size: 220,
      },
    ],
    []
  )

  const table = useReactTable({
    data: tableData,
    columns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 20,
      },
    },
  })

  if (loading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="animate-pulse p-6 space-y-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-12 bg-gray-200 dark:bg-gray-700 rounded" />
          ))}
        </div>
      </div>
    )
  }

  if (tasks.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
        <p className="text-gray-500 dark:text-gray-400">没有找到匹配的任务</p>
      </div>
    )
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="overflow-x-auto" data-testid="task-table-scroll">
        <table className="w-full table-fixed" style={{minWidth:table.getTotalSize()}}>
          <colgroup>{table.getAllLeafColumns().map(column=><col key={column.id} style={{width:column.getSize()}}/>)}</colgroup>
          <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap"
                    style={{ width: header.getSize() }}
                  >
                    {header.isPlaceholder ? null : (
                      <div
                        className={cn(
                          'flex items-center gap-2',
                          header.column.getCanSort() && 'cursor-pointer select-none hover:text-gray-900 dark:hover:text-gray-100'
                        )}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getCanSort() && (
                          <span className="text-gray-400 shrink-0">
                            {{
                              asc: <ChevronUp className="w-4 h-4" />,
                              desc: <ChevronDown className="w-4 h-4" />,
                            }[header.column.getIsSorted() as string] ?? (
                              <ChevronsUpDown className="w-4 h-4" />
                            )}
                          </span>
                        )}
                      </div>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => onTaskClick(row.original)}
                className="hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition-colors"
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className="px-4 py-3 text-sm text-gray-900 dark:text-gray-100 whitespace-nowrap align-top"
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 分页 */}
      <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div className="text-sm text-gray-700 dark:text-gray-300">
          显示 {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1} 到{' '}
          {Math.min(
            (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
            tasks.length
          )}{' '}
          条，共 {tasks.length} 条
        </div>
        <div className="flex items-center gap-2">
          <button
            aria-label="上一页任务"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm text-gray-700 dark:text-gray-300">
            第 {table.getState().pagination.pageIndex + 1} / {table.getPageCount()} 页
          </span>
          <button
            aria-label="下一页任务"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  )
}
