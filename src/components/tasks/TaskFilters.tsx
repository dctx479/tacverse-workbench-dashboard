'use client'

import { useState } from 'react'
import { Search, Filter } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TaskStatus, TaskSource } from '@/lib/types'

interface FilterOptions {
  sources: TaskSource[]
  statuses: TaskStatus[]
  scenes: string[]
  tags: string[]
}

interface TaskFiltersProps {
  filters: FilterOptions
  selectedSources: TaskSource[]
  selectedStatuses: TaskStatus[]
  selectedScenes: string[]
  selectedTags: string[]
  searchQuery: string
  onSourcesChange: (sources: TaskSource[]) => void
  onStatusesChange: (statuses: TaskStatus[]) => void
  onScenesChange: (scenes: string[]) => void
  onTagsChange: (tags: string[]) => void
  onSearchChange: (query: string) => void
  onReset: () => void
}

/**
 * 任务筛选器组件
 */
export function TaskFilters({
  filters,
  selectedSources,
  selectedStatuses,
  selectedScenes,
  selectedTags,
  searchQuery,
  onSourcesChange,
  onStatusesChange,
  onScenesChange,
  onTagsChange,
  onSearchChange,
  onReset,
}: TaskFiltersProps) {
  const [showFilters, setShowFilters] = useState(false)

  const sourceLabels: Record<TaskSource, string> = {
    qianjue: '千觉',
    xinyi: '星依',
    boden: '博登',
    custom: '自定义',
    inventory: '库存',
  }

  const statusLabels: Record<TaskStatus, string> = {
    planned: '计划中',
    in_progress: '进行中',
    completed: '已完成',
    merged: '已合并',
    failed: '失败',
  }

  const toggleSource = (source: TaskSource) => {
    if (selectedSources.includes(source)) {
      onSourcesChange(selectedSources.filter(s => s !== source))
    } else {
      onSourcesChange([...selectedSources, source])
    }
  }

  const toggleStatus = (status: TaskStatus) => {
    if (selectedStatuses.includes(status)) {
      onStatusesChange(selectedStatuses.filter(s => s !== status))
    } else {
      onStatusesChange([...selectedStatuses, status])
    }
  }

  const toggleScene = (scene: string) => {
    if (selectedScenes.includes(scene)) {
      onScenesChange(selectedScenes.filter(s => s !== scene))
    } else {
      onScenesChange([...selectedScenes, scene])
    }
  }

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      onTagsChange(selectedTags.filter(t => t !== tag))
    } else {
      onTagsChange([...selectedTags, tag])
    }
  }

  const activeFilterCount =
    selectedSources.length +
    selectedStatuses.length +
    selectedScenes.length +
    selectedTags.length

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700">
      {/* 搜索栏和筛选按钮 */}
      <div className="flex gap-3 mb-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="搜索任务名称、代码、场景..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors",
            showFilters
              ? "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300"
              : "bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600"
          )}
        >
          <Filter className="w-5 h-5" />
          <span>筛选</span>
          {activeFilterCount > 0 && (
            <span className="px-2 py-0.5 text-xs font-medium bg-blue-600 text-white rounded-full">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* 筛选面板 */}
      {showFilters && (
        <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          {/* 数据源筛选 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              数据源
            </label>
            <div className="flex flex-wrap gap-2">
              {filters.sources.map((source) => (
                <button
                  key={source}
                  onClick={() => toggleSource(source)}
                  className={cn(
                    "px-3 py-1.5 text-sm rounded-lg border transition-colors",
                    selectedSources.includes(source)
                      ? "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300"
                      : "bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600"
                  )}
                >
                  {sourceLabels[source]}
                </button>
              ))}
            </div>
          </div>

          {/* 状态筛选 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              状态
            </label>
            <div className="flex flex-wrap gap-2">
              {filters.statuses.map((status) => (
                <button
                  key={status}
                  onClick={() => toggleStatus(status)}
                  className={cn(
                    "px-3 py-1.5 text-sm rounded-lg border transition-colors",
                    selectedStatuses.includes(status)
                      ? "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300"
                      : "bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600"
                  )}
                >
                  {statusLabels[status]}
                </button>
              ))}
            </div>
          </div>

          {/* 场景筛选 */}
          {filters.scenes.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                场景
              </label>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                {filters.scenes.map((scene) => (
                  <button
                    key={scene}
                    onClick={() => toggleScene(scene)}
                    className={cn(
                      "px-3 py-1.5 text-sm rounded-lg border transition-colors",
                      selectedScenes.includes(scene)
                        ? "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300"
                        : "bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600"
                    )}
                  >
                    {scene}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 标签筛选 */}
          {filters.tags.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                标签
              </label>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                {filters.tags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className={cn(
                      "px-3 py-1.5 text-sm rounded-lg border transition-colors",
                      selectedTags.includes(tag)
                        ? "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300"
                        : "bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600"
                    )}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 重置按钮 */}
          {activeFilterCount > 0 && (
            <div className="pt-2">
              <button
                onClick={onReset}
                className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
              >
                清除所有筛选
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
