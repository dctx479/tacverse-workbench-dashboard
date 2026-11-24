'use client'

import { cn, getTaskStatusText } from '@/lib/utils'
import type { Task, TaskStatus } from '@/lib/types'
import {SourceBadge} from '@/components/shared/SourceBadge'
import { Clock, Tag } from 'lucide-react'

interface TaskBoardProps {
  tasks: Task[]
  onTaskClick: (task: Task) => void
  loading?: boolean
}

const COLUMNS: { status: TaskStatus; label: string; color: string }[] = [
  { status: 'planned', label: '计划中', color: 'bg-gray-100 dark:bg-gray-800' },
  { status: 'in_progress', label: '进行中', color: 'bg-blue-100 dark:bg-blue-900/30' },
  { status: 'completed', label: '已完成', color: 'bg-green-100 dark:bg-green-900/30' },
  { status: 'merged', label: '已合并', color: 'bg-purple-100 dark:bg-purple-900/30' },
  { status: 'failed', label: '失败', color: 'bg-red-100 dark:bg-red-900/30' },
]

/**
 * 任务看板组件
 */
export function TaskBoard({ tasks, onTaskClick, loading }: TaskBoardProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {COLUMNS.map((col) => (
          <div key={col.status} className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
            <div className="animate-pulse">
              <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-24 mb-4" />
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-24 bg-gray-200 dark:bg-gray-700 rounded" />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  const getTasksByStatus = (status: TaskStatus) => {
    return tasks.filter(task => task.status === status)
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
      {COLUMNS.map((column) => {
        const columnTasks = getTasksByStatus(column.status)
        return (
          <div
            key={column.status}
            className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden"
          >
            {/* 列头 */}
            <div className={cn("px-4 py-3 border-b border-gray-200 dark:border-gray-700", column.color)}>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                  {column.label}
                </h3>
                <span className="px-2 py-0.5 text-xs font-medium bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full">
                  {columnTasks.length}
                </span>
              </div>
            </div>

            {/* 任务列表 */}
            <div className="p-3 space-y-3 max-h-[calc(100vh-300px)] overflow-y-auto">
              {columnTasks.length === 0 ? (
                <div className="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
                  暂无任务
                </div>
              ) : (
                columnTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onClick={() => onTaskClick(task)}
                  />
                ))
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function TaskCard({ task, onClick }: { task: Task; onClick: () => void }) {
  // 安全获取时长
  const duration = task.duration.value !== null ? `${task.duration.value} ${task.duration.unit}` : null

  // 安全获取标签
  const allTags = [...task.tags.capability, ...task.tags.object]

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onClick()}}}
      className="bg-gray-50 dark:bg-gray-900/50 rounded-lg p-3 cursor-pointer hover:shadow-md transition-shadow border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600"
    >
      <h4 className="font-medium text-sm text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">
        {task.name}
      </h4>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-1">{task.sources.map(s=><SourceBadge source={s} key={s} showIcon={false}/>)}</div>
        <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
          <span className="font-mono">{task.code}</span>
        </div>

        {task.scene_primary && (
          <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
            <span>{task.scene_primary}</span>
          </div>
        )}

        {duration && (
          <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-400">
            <Clock className="w-3 h-3" />
            <span>{typeof duration === 'number' ? `${duration}h` : duration}</span>
          </div>
        )}

        {/* 标签 */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {allTags.slice(0, 3).map((tag, index) => (
              <span
                key={index}
                className="px-1.5 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded"
              >
                {tag}
              </span>
            ))}
            {allTags.length > 3 && (
              <span className="px-1.5 py-0.5 text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded">
                +{allTags.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
