/**
 * FilterPanel 组件
 * 通用筛选面板
 */

'use client'

import { useState } from 'react'
import type { FilterState } from '@/lib/types'

interface FilterOption {
  label: string
  value: string
  count?: number
}

interface FilterSection {
  title: string
  key: keyof FilterState
  options: FilterOption[]
  multi?: boolean
}

interface FilterPanelProps {
  sections: FilterSection[]
  filters: Partial<FilterState>
  onChange: (filters: Partial<FilterState>) => void
  onReset?: () => void
}

export function FilterPanel({ sections, filters, onChange, onReset }: FilterPanelProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const toggleSection = (key: string) => {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }))
  }

  const handleChange = (key: keyof FilterState, value: string, multi: boolean) => {
    if (multi) {
      const currentValues = (filters[key] as string[]) || []
      const newValues = currentValues.includes(value)
        ? currentValues.filter(v => v !== value)
        : [...currentValues, value]
      onChange({ ...filters, [key]: newValues })
    } else {
      onChange({ ...filters, [key]: value })
    }
  }

  const getActiveCount = () => {
    return Object.values(filters).filter(v =>
      Array.isArray(v) ? v.length > 0 : Boolean(v)
    ).length
  }

  return (
    <div className="w-64 bg-gray-800 rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">筛选器</h3>
        {getActiveCount() > 0 && (
          <button
            onClick={onReset}
            className="text-sm text-blue-400 hover:text-blue-300"
          >
            重置 ({getActiveCount()})
          </button>
        )}
      </div>

      {sections.map((section) => {
        const isExpanded = expanded[section.key] ?? true
        const selectedValues = filters[section.key] as string[] || []

        return (
          <div key={section.key} className="border-b border-gray-700 pb-4 last:border-0">
            <button
              onClick={() => toggleSection(section.key)}
              className="w-full flex items-center justify-between text-sm font-medium text-gray-300 hover:text-white mb-2"
            >
              <span>{section.title}</span>
              <span className="text-gray-500">
                {isExpanded ? '−' : '+'}
              </span>
            </button>

            {isExpanded && (
              <div className="space-y-2 mt-2">
                {section.options.map((option) => {
                  const isSelected = section.multi
                    ? selectedValues.includes(option.value)
                    : filters[section.key] === option.value

                  return (
                    <label
                      key={option.value}
                      className="flex items-center gap-2 text-sm text-gray-400 hover:text-white cursor-pointer"
                    >
                      <input
                        type={section.multi ? 'checkbox' : 'radio'}
                        checked={isSelected}
                        onChange={() => handleChange(section.key, option.value, section.multi || false)}
                        className="rounded border-gray-600 bg-gray-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-gray-800"
                      />
                      <span className="flex-1">{option.label}</span>
                      {option.count !== undefined && (
                        <span className="text-gray-500 text-xs">({option.count})</span>
                      )}
                    </label>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
