/**
 * SourceBadge 组件
 * 显示任务来源徽章
 */

'use client'

import { getSourceName, getSourceColor, getSourceIcon } from '@/lib/utils'
import type { TaskSource } from '@/lib/types'

interface SourceBadgeProps {
  source: TaskSource
  showIcon?: boolean
  className?: string
}

export function SourceBadge({ source, showIcon = true, className = '' }: SourceBadgeProps) {
  const name = getSourceName(source)
  const color = getSourceColor(source)
  const icon = getSourceIcon(source)

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${className}`}
      style={{
        backgroundColor: `${color}20`,
        color: color,
        borderColor: `${color}40`,
        borderWidth: '1px',
      }}
    >
      {showIcon && <span>{icon}</span>}
      <span>{name}</span>
    </span>
  )
}
