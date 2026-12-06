'use client'

import { useState } from 'react'
import type { PriorityLevel, Taxonomy } from '@/lib/types'
import type { OntologySelection } from './ontology-types'

interface Props {
  taxonomy: Taxonomy
  selection: OntologySelection
  onSelect: (selection: OntologySelection) => void
}

export default function TaxonomyTree({ taxonomy, selection, onSelect }: Props) {
  const [query, setQuery] = useState('')
  const { dimensions } = taxonomy
  const groups: {key: keyof OntologySelection; name: string; items: {id: string; name: string; task_count: number; market_grade?: PriorityLevel}[]}[] = [
    { key: 'scene' as const, name: '场景域', items: dimensions.scenes.domains },
    { key: 'capability' as const, name: '任务族', items: dimensions.capabilities.families },
    { key: 'object' as const, name: '操作物体', items: dimensions.objects.categories },
    ...(dimensions.core_difficulties?[{key:'difficulty' as const,name:'核心难点',items:dimensions.core_difficulties.items}]:[]),
    ...(dimensions.information_closures?[{key:'closure' as const,name:'信息闭环',items:dimensions.information_closures.items}]:[]),
  ]

  return (
    <section className="surface p-5 md:p-6 space-y-4" aria-label="本体标签分类">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium">本体标签分类</h2>
        <button type="button" onClick={() => onSelect({})} className="text-sm text-blue-600 hover:underline">清除标签选择</button>
      </div>
      <input aria-label="搜索本体标签" placeholder="搜索场景、任务族、物体、难点或闭环…" value={query} onChange={event => setQuery(event.target.value)} className="control w-full" />
      <p className="text-xs text-gray-500">标签来自 Phase1 规划，数量为当前任务记录的关联数；同一任务可关联多个标签。缺失或未明确适用的标签保持空白。</p>
      <div className="grid md:grid-cols-3 gap-4">
        {groups.map(group => {
          const items = group.items.filter(item => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
          return <details key={group.key} open className="min-w-0">
            <summary className="font-medium cursor-pointer mb-2">{group.name}（{group.items.length}）</summary>
            <div className="space-y-1 max-h-80 overflow-auto">
              {items.length === 0 && <p className="text-sm text-gray-500 p-2">没有匹配标签</p>}
              {items.map(item => <button key={item.id} type="button" aria-pressed={selection[group.key] === item.name} onClick={() => onSelect(selection[group.key] === item.name ? {} : { [group.key]: item.name })} className={`w-full text-left p-2 rounded flex gap-2 justify-between text-sm ${selection[group.key] === item.name ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200' : 'hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
                <span className="break-words">{item.name}{item.market_grade&&<span className="ml-2 text-xs text-gray-500">{item.market_grade} 级</span>}</span><span className="text-xs text-gray-500 shrink-0 tabular-nums">{item.task_count}</span>
              </button>)}
            </div>
          </details>
        })}
      </div>
    </section>
  )
}
