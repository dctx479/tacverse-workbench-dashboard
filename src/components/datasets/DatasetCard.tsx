import { ExternalLink, Database, Clock, HardDrive, CheckCircle, XCircle, Loader } from 'lucide-react'
import { cn, formatBytes, formatDuration } from '@/lib/utils'
import type { Dataset } from '@/lib/types'

interface DatasetCardProps {
  dataset: Dataset
  onClick?: (dataset: Dataset) => void
}

/**
 * 数据集卡片组件
 */
export function DatasetCard({ dataset, onClick }: DatasetCardProps) {
  const getStatusIcon = () => {
    switch (dataset.status) {
      case 'valid':
        return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />
      case 'processing':
        return <Loader className="w-4 h-4 text-blue-500 animate-spin" />
      default:
        return <Database className="w-4 h-4 text-gray-500" />
    }
  }

  const getStatusText = () => {
    switch (dataset.status) {
      case 'valid':
        return '正常'
      case 'error':
        return '错误'
      case 'processing':
        return '处理中'
      default:
        return '未知'
    }
  }

  const getStatusColor = () => {
    switch (dataset.status) {
      case 'valid':
        return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
      case 'error':
        return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
      case 'processing':
        return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
      default:
        return 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300'
    }
  }

  return (
    <div
      className={cn(
        "bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden transition-all",
        onClick && "cursor-pointer hover:shadow-md hover:border-blue-300 dark:hover:border-blue-600"
      )}
      onClick={() => onClick?.(dataset)}
    >
      {/* 头部 */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-semibold text-gray-900 dark:text-gray-100 line-clamp-2 flex-1">
            {dataset.name}
          </h3>
          <div className="flex items-center gap-1">
            {getStatusIcon()}
          </div>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 font-mono truncate">
          {dataset.repo_id}
        </p>
        <div className="flex items-center gap-2 mt-2">
          <span className={cn(
            "px-2 py-0.5 text-xs font-medium rounded-full",
            getStatusColor()
          )}>
            {getStatusText()}
          </span>
          <span className="px-2 py-0.5 text-xs font-medium bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 rounded-full">
            {dataset.layout}
          </span>
        </div>
      </div>

      {/* 统计信息 */}
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-gray-400 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-gray-500 dark:text-gray-400">Episodes</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {dataset.episodes ?? '未统计'}
              </p>
            </div>
          </div>

          {dataset.duration && (
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-gray-500 dark:text-gray-400">时长</p>
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {formatDuration(dataset.duration.total_seconds)}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-gray-400 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-gray-500 dark:text-gray-400">大小</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {formatBytes(dataset.size_bytes)}
              </p>
            </div>
          </div>

          {dataset.total_frames && (
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-gray-500 dark:text-gray-400">帧数</p>
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {dataset.total_frames.toLocaleString()}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* 配置信息 */}
        {dataset.config && (
          <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">配置</p>
            <div className="flex flex-wrap gap-1">
              <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 rounded">
                {dataset.config.robot}
              </span>
              <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 rounded">
                {dataset.config.fps} FPS
              </span>
              {dataset.config.cameras.length > 0 && (
                <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 rounded">
                  {dataset.config.cameras.length} 摄像头
                </span>
              )}
            </div>
          </div>
        )}

        {/* 标签 */}
        {(dataset.tags.scene.length > 0 || dataset.tags.capability.length > 0) && (
          <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">标签</p>
            <div className="flex flex-wrap gap-1">
              {dataset.tags.scene.slice(0, 2).map((tag, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded"
                >
                  {tag}
                </span>
              ))}
              {dataset.tags.capability.slice(0, 2).map((tag, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded"
                >
                  {tag}
                </span>
              ))}
              {(dataset.tags.scene.length + dataset.tags.capability.length > 4) && (
                <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 rounded">
                  +{dataset.tags.scene.length + dataset.tags.capability.length - 4}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 底部链接 */}
      <div className="px-4 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700">
        <a
          href={dataset.urls.hub}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 hover:underline"
        >
          <span>查看详情</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  )
}
