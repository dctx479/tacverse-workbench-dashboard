'use client'

import { useState } from 'react'
import { cn, getPlatformText } from '@/lib/utils'
import type { DatasetPlatform } from '@/lib/types'

interface PlatformTabsProps {
  platforms: DatasetPlatform[]
  activePlatform: DatasetPlatform
  onPlatformChange: (platform: DatasetPlatform) => void
  counts?: Record<DatasetPlatform, number>
}

/**
 * 数据集平台标签切换组件
 */
export function PlatformTabs({
  platforms,
  activePlatform,
  onPlatformChange,
  counts
}: PlatformTabsProps) {
  const getPlatformIcon = (platform: DatasetPlatform) => {
    switch (platform) {
      case 'huggingface':
        return '🤗'
      case 'modelscope':
        return '🔷'
      case 'local':
        return '💾'
      default:
        return '📦'
    }
  }

  const getPlatformColor = (platform: DatasetPlatform, isActive: boolean) => {
    const colors = {
      inventory: isActive ? 'bg-green-50 border-green-300 text-green-800' : 'border-gray-200 text-gray-600',
      huggingface: isActive
        ? 'bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-700 text-yellow-700 dark:text-yellow-300'
        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700',
      modelscope: isActive
        ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300'
        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700',
      local: isActive
        ? 'bg-purple-50 dark:bg-purple-900/30 border-purple-200 dark:border-purple-700 text-purple-700 dark:text-purple-300'
        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700',
    }
    return colors[platform] || colors.local
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex flex-wrap gap-3">
        {platforms.map((platform) => (
          <button
            key={platform}
            onClick={() => onPlatformChange(platform)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors font-medium',
              getPlatformColor(platform, activePlatform === platform)
            )}
          >
            <span className="text-xl">{getPlatformIcon(platform)}</span>
            <span>{getPlatformText(platform).replace(/\s.*/, '')}</span>
            {counts && counts[platform] !== undefined && (
              <span className={cn(
                'px-2 py-0.5 text-xs font-medium rounded-full',
                activePlatform === platform
                  ? 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
              )}>
                {counts[platform]}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
