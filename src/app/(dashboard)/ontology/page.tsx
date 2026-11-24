'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { useWorkbench } from '@/lib/workbench'
import TaxonomyTree from '@/components/ontology/TaxonomyTree'
import HeatmapMatrix from '@/components/ontology/HeatmapMatrix'
import { matchesOntologySelection, type OntologySelection } from '@/components/ontology/ontology-types'

const CubeVisualization = dynamic(() => import('@/components/ontology/CubeVisualization'), {
  ssr: false,
  loading: () => <p role="status" className="p-5 text-gray-500">正在加载三维视图…</p>,
})

const sourceNames: Record<string, string> = { qianjue: '千觉', xinyi: '星依智能', boden: '博登', custom: '其他', inventory: '存量记录' }

export default function OntologyPage() {
  const { data, error, loading, retry } = useWorkbench()
  const [selection, setSelection] = useState<OntologySelection>({})
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [showCube, setShowCube] = useState(false)
  const matches = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase()
    return (data?.tasks ?? []).filter(task => matchesOntologySelection(task, selection) && (!normalized || [task.name, task.code].some(value => value.toLocaleLowerCase().includes(normalized))))
  }, [data, selection, query])

  function select(next: OntologySelection) {
    setSelection(next)
    setPage(0)
  }

  if (loading) return <div className="p-6" role="status">正在读取真实本体标签与任务数据…</div>
  if (error || !data) return <div className="p-6 space-y-3" role="alert"><h1 className="text-2xl font-bold">本体标签加载失败</h1><p>{error || '没有收到数据快照'}</p><button type="button" onClick={retry} className="px-4 py-2 rounded bg-blue-600 text-white">重试加载</button></div>
  const { taxonomy } = data
  const { dimensions, coverage_matrix } = taxonomy
  const cards = [
    ['场景域', dimensions.scenes.total, '存量汇总表行标签'],
    ['任务族', dimensions.capabilities.total, '存量汇总表列标签'],
    ['操作物体', dimensions.objects.total, '存量汇总表列标签'],
    ['理论组合空间', coverage_matrix.total_cells.toLocaleString(), '词典维度相乘；不代表任务目标数'],
  ]
  const pageCount = Math.max(1, Math.ceil(matches.length / 25))
  const effectivePage = Math.min(page, pageCount - 1)

  return <div className="p-4 md:p-6 space-y-6">
    <div><h1 className="text-3xl font-bold">本体标签体系</h1><p className="mt-2 text-gray-600 dark:text-gray-400">以存量数据汇总表中的标签词典与三份关联矩阵为准，关联当前去重任务清单。</p></div>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{cards.map(([label, value, note]) => <div key={label} className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700"><p className="text-sm text-gray-500">{label}</p><p className="text-3xl font-semibold my-2">{value}</p><p className="text-xs text-gray-500">{note}</p></div>)}</div>
    <TaxonomyTree taxonomy={taxonomy} selection={selection} onSelect={select} />
    <HeatmapMatrix taxonomy={taxonomy} selection={selection} onSelect={select} />
    <div className="space-y-3">
      <button type="button" aria-expanded={showCube} onClick={() => setShowCube(value => !value)} className="px-4 py-2 rounded border border-blue-300 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30">{showCube ? '收起 3D 任务空间' : '展开 3D 任务空间'}</button>
      {showCube && <CubeVisualization taxonomy={taxonomy} tasks={data.tasks} onSelect={select} />}
    </div>
    <section className="bg-white dark:bg-gray-800 rounded-lg p-5 border border-gray-200 dark:border-gray-700 space-y-4" aria-label="标签关联任务">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">对应任务（{matches.length}）</h2><button type="button" onClick={() => { select({}); setQuery('') }} className="text-sm text-blue-600 hover:underline">清除关联筛选</button></div>
      <p className="text-sm text-gray-600 dark:text-gray-400">{Object.values(selection).length ? Object.values(selection).join(' × ') : '选择上方标签或矩阵单元格，查看关联任务。'}</p>
      <input aria-label="搜索关联任务" placeholder="搜索关联任务名称或代码…" value={query} onChange={event => { setQuery(event.target.value); setPage(0) }} className="w-full border border-gray-300 dark:border-gray-600 bg-transparent rounded p-2 text-sm" />
      {matches.length === 0 ? <p className="py-6 text-sm text-gray-500">当前去重清单中没有对应任务。原表候选标记和未填写的任务标签均不会自动产生任务。</p> : <>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-gray-500 border-b border-gray-200"><th className="py-3 pr-3">任务</th><th className="py-3 pr-3">来源</th><th className="py-3">本体标签</th></tr></thead><tbody>{matches.slice(effectivePage * 25, (effectivePage + 1) * 25).map(task => <tr key={task.id} className="border-b border-gray-100 dark:border-gray-700"><td className="py-3 pr-3 min-w-52"><p className="font-medium">{task.name}</p><p className="text-xs text-gray-500">{task.code}</p></td><td className="py-3 pr-3 min-w-24">{task.sources.map(source => sourceNames[source] || source).join('、') || '待确认'}</td><td className="py-3 min-w-48 text-xs">{[task.tags.scene_domain, ...task.tags.capability, ...task.tags.object].filter(Boolean).join(' · ') || '未填写'}</td></tr>)}</tbody></table></div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><p>第 {effectivePage + 1} / {pageCount} 页，共 {matches.length} 个任务</p><div className="flex gap-2"><button type="button" disabled={effectivePage === 0} onClick={() => setPage(effectivePage - 1)} className="px-3 py-2 rounded border disabled:opacity-40">上一页</button><button type="button" disabled={effectivePage + 1 >= pageCount} onClick={() => setPage(effectivePage + 1)} className="px-3 py-2 rounded border disabled:opacity-40">下一页</button></div></div>
      </>}
    </section>
  </div>
}
