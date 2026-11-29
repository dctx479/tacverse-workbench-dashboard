/**
 * SourceBadge 组件
 * 显示任务来源徽章
 */

'use client'

import { getSourceName, getSourceColor } from '@/lib/utils'
import type { TaskSource } from '@/lib/types'

interface SourceBadgeProps {
  source: TaskSource
  showIcon?: boolean
  className?: string
}

export function SourceBadge({ source, showIcon = true, className = '' }: SourceBadgeProps) {
  const name = getSourceName(source)
  const color = getSourceColor(source)

  return (
    <span
      className={`inline-flex items-center gap-2 rounded border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 whitespace-nowrap ${className}`}
    >
      {showIcon && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{backgroundColor:color}}/>}
      <span>{name}</span>
    </span>
  )
}
