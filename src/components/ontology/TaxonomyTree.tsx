'use client'

import { useState } from 'react'
import type { Taxonomy } from '@/lib/types'
import type { OntologySelection } from './ontology-types'

interface Props {
  taxonomy: Taxonomy
  selection: OntologySelection
  onSelect: (selection: OntologySelection) => void
}

export default function TaxonomyTree({ taxonomy, selection, onSelect }: Props) {
  const [query, setQuery] = useState('')
  const { dimensions } = taxonomy
  const groups = [
    { key: 'scene' as const, name: '场景域', items: dimensions.scenes.domains },
    { key: 'capability' as const, name: '任务族', items: dimensions.capabilities.families },
    { key: 'object' as const, name: '操作物体', items: dimensions.objects.categories },
  ]

  return (
    <section className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5 space-y-4" aria-label="本体标签分类">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">本体标签分类</h2>
        <button type="button" onClick={() => onSelect({})} className="text-sm text-blue-600 hover:underline">清除标签选择</button>
      </div>
      <input aria-label="搜索本体标签" placeholder="搜索原表中的场景、任务族、物体…" value={query} onChange={event => setQuery(event.target.value)} className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-transparent p-2.5 text-sm" />
      <p className="text-xs text-gray-500">标签词典来自存量数据汇总表；右侧数量是当前去重任务中使用该标签的任务数。任务未填写的标签保持空白。</p>
      <div className="grid md:grid-cols-3 gap-4">
        {groups.map(group => {
          const items = group.items.filter(item => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
          return <details key={group.key} open className="min-w-0">
            <summary className="font-medium cursor-pointer mb-2">{group.name}（{group.items.length}）</summary>
            <div className="space-y-1 max-h-80 overflow-auto">
              {items.length === 0 && <p className="text-sm text-gray-500 p-2">没有匹配标签</p>}
              {items.map(item => <button key={item.id} type="button" aria-pressed={selection[group.key] === item.name} onClick={() => onSelect(selection[group.key] === item.name ? {} : { [group.key]: item.name })} className={`w-full text-left p-2 rounded flex gap-2 justify-between text-sm ${selection[group.key] === item.name ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200' : 'hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
                <span className="break-words">{item.name}</span><span className="text-xs text-gray-500 shrink-0 pt-0.5">{item.task_count}</span>
              </button>)}
            </div>
          </details>
        })}
      </div>
    </section>
  )
}
