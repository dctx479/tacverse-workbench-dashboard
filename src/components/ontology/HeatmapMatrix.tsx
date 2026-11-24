'use client'

import { useState } from 'react'
import type { OntologyTaxonomy, OntologySelection } from './ontology-types'

type MatrixType = keyof OntologyTaxonomy['matrices']

const views = [
  { id: 'scene_capability' as const, label: '场景×任务族', row: 'scene' as const, column: 'capability' as const },
  { id: 'capability_object' as const, label: '任务族×物体', row: 'capability' as const, column: 'object' as const },
  { id: 'scene_object' as const, label: '场景×物体', row: 'scene' as const, column: 'object' as const },
]

export default function HeatmapMatrix({ taxonomy, selection, onSelect }: {
  taxonomy: OntologyTaxonomy
  selection: OntologySelection
  onSelect: (selection: OntologySelection) => void
}) {
  const [view, setView] = useState<MatrixType>('scene_capability')
  const [query, setQuery] = useState('')
  const configuration = views.find(item => item.id === view)!
  const matrix = taxonomy.matrices[view]
  const maximum = Math.max(0, ...matrix.values.flat().filter((value): value is number => typeof value === 'number'))
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const rows = matrix.rows.map((label, index) => ({ label, index })).filter(item => !normalizedQuery || item.label.toLocaleLowerCase().includes(normalizedQuery))

  return (
    <section className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-5 space-y-4" aria-label="原表关联矩阵">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h2 className="text-lg font-semibold">存量汇总表关联矩阵</h2>
        <div className="flex flex-wrap gap-2">
          {views.map(item => <button type="button" key={item.id} aria-pressed={view === item.id} onClick={() => { setView(item.id); setQuery('') }} className={`px-3 py-2 rounded text-sm ${view === item.id ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200'}`}>{item.label}</button>)}
        </div>
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-400">数值、○ 和空白均保留原工作表内容。○ 是原表候选标记；空白不表示任务缺口。点击单元格查看当前去重清单中的相关任务，数量可能与原表统计不同。</p>
      <input aria-label="筛选矩阵行" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索矩阵行标签…" className="w-full sm:max-w-sm bg-transparent border border-gray-300 dark:border-gray-600 rounded p-2 text-sm" />
      {rows.length === 0 || matrix.columns.length === 0 ? <p className="text-gray-500 text-sm py-6">没有匹配的矩阵行</p> : <div className="overflow-auto max-h-[560px] border border-gray-200 dark:border-gray-700 rounded">
        <table className="border-collapse text-sm w-full" aria-label={configuration.label}>
          <thead className="sticky top-0 z-20 bg-gray-50 dark:bg-gray-900">
            <tr><th scope="col" className="sticky left-0 z-30 bg-gray-50 dark:bg-gray-900 p-3 min-w-44 text-left border-b border-gray-200">{configuration.label}</th>
              {matrix.columns.map(column => <th key={column} scope="col" className="p-2 min-w-20 max-w-28 text-xs font-medium border-b border-gray-200 break-words">{column}</th>)}
            </tr>
          </thead>
          <tbody>{rows.map(row => <tr key={row.label}>
            <th scope="row" className="sticky left-0 z-10 bg-gray-50 dark:bg-gray-900 text-left p-3 text-xs font-medium border-b border-gray-200">{row.label}</th>
            {matrix.columns.map((column, index) => {
              const value = matrix.values[row.index]?.[index] ?? null
              const selected = selection[configuration.row] === row.label && selection[configuration.column] === column
              const number = typeof value === 'number' ? value : 0
              return <td key={column} className="border border-gray-200 dark:border-gray-700 p-0">
                <button type="button" aria-pressed={selected} aria-label={`${row.label} × ${column}：${value === null ? '原表空白' : value}`} onClick={() => onSelect({ [configuration.row]: row.label, [configuration.column]: column })} className={`w-full min-h-12 px-2 py-3 text-sm hover:ring-2 hover:ring-inset hover:ring-blue-500 ${selected ? 'ring-2 ring-inset ring-blue-700' : ''} ${typeof value === 'string' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200' : ''}`} style={number > 0 ? { backgroundColor: `rgba(37,99,235,${0.08 + 0.42 * number / (maximum || 1)})` } : undefined}>{value ?? '—'}</button>
              </td>
            })}
          </tr>)}</tbody>
        </table>
      </div>}
      <div className="flex flex-wrap gap-5 text-xs text-gray-600 dark:text-gray-400"><span>蓝色深浅：原表数值大小</span><span>○：原表候选标记</span><span>—：原表空白</span></div>
    </section>
  )
}
