'use client'

import { useMemo, useState } from 'react'
import type {Phase1PlanningSummary} from '@/lib/phase1-planning.mjs'
import {SegmentedControl} from '@/components/shared/SegmentedControl'
import {OntologyMatrixGrid} from './OntologyMatrixGrid'
import type { OntologyTaxonomy, OntologySelection } from './ontology-types'

type MatrixType = keyof OntologyTaxonomy['matrices']

const views = [
  { id: 'scene_capability' as const, label: '场景×任务族', rowLabel:'场景域', row: 'scene' as const, column: 'capability' as const },
  { id: 'capability_object' as const, label: '任务族×物体', rowLabel:'任务族', row: 'capability' as const, column: 'object' as const },
  { id: 'scene_object' as const, label: '场景×物体', rowLabel:'场景域', row: 'scene' as const, column: 'object' as const },
]

export default function HeatmapMatrix({ planning, selection, onSelect }: {
  planning:Phase1PlanningSummary
  selection: OntologySelection
  onSelect: (selection: OntologySelection) => void
}) {
  const [view, setView] = useState<MatrixType>('scene_capability')
  const [query, setQuery] = useState('')
  const configuration = views.find(item => item.id === view)!
  const columns=planning.dimensions[configuration.column]
  const allRows=planning.dimensions[configuration.row]
  const counts=planning.pair_counts[view]
  const bridges=useMemo(()=>new Set(planning.candidates.map(candidate=>JSON.stringify([candidate[configuration.row],candidate[configuration.column]]))),[planning.candidates,configuration.row,configuration.column])
  const maximum = Math.max(1,...Object.values(counts))
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const rows=allRows.filter(label=>label.toLocaleLowerCase().includes(normalizedQuery))

  return (
    <section className="surface p-5 md:p-6 space-y-4" aria-label="原表关联矩阵">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h2 className="text-lg font-medium">当前任务标签矩阵</h2>
        <SegmentedControl label="本体矩阵维度" value={view} onChange={value=>{setView(value);setQuery('')}} items={views.map(item=>({value:item.id,label:item.label}))}/>
      </div>
      <p className="text-sm tabular-nums text-gray-600">当前投影占位 {Object.keys(counts).length} / {allRows.length * columns.length} 格</p>
      <p className="text-sm text-gray-600 dark:text-gray-400">数字是同时满足行、列标签的当前任务数，每项任务只计一次。○ 表示该投影暂无任务、但可经第三维两条已有关系桥接。点击直接查看当前清单。</p>
      <input aria-label="筛选矩阵行" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索矩阵行标签…" className="w-full sm:max-w-sm bg-transparent border border-gray-300 dark:border-gray-600 rounded p-2 text-sm" />
      <OntologyMatrixGrid key={view} label={configuration.label} rowLabel={configuration.rowLabel} rows={rows} columns={columns} cell={(row,column,showLabel)=>{
        const selected=selection[configuration.row]===row&&selection[configuration.column]===column
        const key=JSON.stringify([row,column])
        const count=counts[key]||0
        const bridge=!count&&bridges.has(key)
        return <button type="button" aria-pressed={selected} aria-label={`${row} × ${column}：${count} 个任务${bridge?'；有桥候选':''}`}
          onClick={()=>onSelect({[configuration.row]:row,[configuration.column]:column})}
          className={`min-h-10 w-full p-2 text-sm hover:ring-2 hover:ring-inset hover:ring-blue-500 ${selected?'ring-2 ring-inset ring-blue-700':''} ${bridge?'bg-amber-50 text-amber-800':''}`}
          style={count?{backgroundColor:`rgba(37,99,235,${0.08+0.42*count/maximum})`}:undefined}>
          {showLabel&&<span className="block text-xs [overflow-wrap:anywhere]">{column}</span>}
          <span className="tabular-nums">{count||(bridge?'○':'—')}</span>
        </button>
      }}/>
      <div className="flex flex-wrap gap-5 text-xs text-gray-600 dark:text-gray-400"><span>数字：当前任务数</span><span>○：有桥候选关系</span><span>—：没有足够桥接证据</span></div>
    </section>
  )
}
