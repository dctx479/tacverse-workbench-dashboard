'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { useWorkbench } from '@/lib/workbench'
import {PageHeader} from '@/components/shared/PageHeader'
import {MetricCard} from '@/components/shared/MetricCard'
import Link from '@/components/shared/StaticLink'
import TaxonomyTree from '@/components/ontology/TaxonomyTree'
import HeatmapMatrix from '@/components/ontology/HeatmapMatrix'
import { matchesOntologySelection, type OntologySelection } from '@/components/ontology/ontology-types'
import {OntologyTaskDialog} from '@/components/ontology/OntologyTaskDialog'
import {Phase1Planning} from '@/components/ontology/Phase1Planning'
import {buildPhase1Planning,taskTagValues} from '@/lib/phase1-planning.mjs'

const CubeVisualization = dynamic(() => import('@/components/ontology/CubeVisualization'), {
  ssr: false,
  loading: () => <p role="status" className="p-5 text-gray-500">正在加载三维视图…</p>,
})

const sourceNames: Record<string, string> = { qianjue: '千觉机器人', xinyi: '星依智能', boden: '博登智能', custom: '其他', inventory: '存量记录' }

export default function OntologyPage() {
  const { data, error, loading, retry } = useWorkbench()
  const [selection, setSelection] = useState<OntologySelection>({})
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [showCube, setShowCube] = useState(false)
  const [showTasks,setShowTasks]=useState(false)
  const planning=useMemo(()=>data&&(data.metadata.phase1_planning||buildPhase1Planning(data.tasks)),[data])
  const selectionMatches=useMemo(()=>(data?.tasks??[]).filter(task=>matchesOntologySelection(task,selection)),[data,selection])
  const matches = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase()
    return selectionMatches.filter(task => !normalized || [task.name, task.code,...task.aliases,task.completion_evidence?.code||''].some(value => value.toLocaleLowerCase().includes(normalized)))
  }, [selectionMatches, query])

  function select(next: OntologySelection) {
    setSelection(next)
    setPage(0)
    setQuery('')
    setShowTasks(Object.keys(next).length>0)
  }

  if (loading) return <div className="p-6" role="status">正在读取真实本体标签与任务数据…</div>
  if (error || !data || !planning) return <div className="p-6 space-y-3" role="alert"><h1 className="text-2xl font-bold">本体标签加载失败</h1><p>{error || '没有收到数据快照'}</p><button type="button" onClick={retry} className="px-4 py-2 rounded bg-blue-600 text-white">重试加载</button></div>
  const { taxonomy } = data
  const { dimensions, coverage_matrix } = taxonomy
  const cards = [
    ['场景域', dimensions.scenes.total, 'Phase1 部署场景'],
    ['任务族', dimensions.capabilities.total, `${planning.dimensions.capability.length} 个进入核心矩阵`],
    ['操作物体', dimensions.objects.total, 'Phase1 物体类别'],
    ['理论组合空间', coverage_matrix.total_cells.toLocaleString(), '词典维度相乘；不代表任务目标数'],
  ]
  const pageCount = Math.max(1, Math.ceil(matches.length / 25))
  const effectivePage = Math.min(page, pageCount - 1)

  return <div className="page-content">
    <PageHeader title="本体标签体系" description="对齐 Phase1：三维任务空间、核心难点、信息闭环与补采规划"/>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{cards.map(([label, value, note]) => <MetricCard key={label} label={String(label)} value={value} detail={note}/>)}</div>
    <TaxonomyTree taxonomy={taxonomy} selection={selection} onSelect={select} />
    <HeatmapMatrix planning={planning} selection={selection} onSelect={select} />
    <Phase1Planning tasks={data.tasks} planning={planning} onSelect={select}/>
    {showTasks&&<OntologyTaskDialog key={JSON.stringify(selection)} tasks={selectionMatches} selection={selection} onClose={()=>setShowTasks(false)}/>}
    <div className="space-y-3">
      <button type="button" aria-expanded={showCube} onClick={() => setShowCube(value => !value)} className="btn-secondary">{showCube ? '收起 3D 任务空间' : '展开 3D 任务空间'}</button>
      {showCube && <CubeVisualization taxonomy={taxonomy} tasks={data.tasks} onSelect={select} />}
    </div>
    <section className="surface p-5 md:p-6 space-y-4" aria-label="标签关联任务">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-medium">对应任务（{matches.length}）</h2><button type="button" onClick={() => { select({}); setQuery('') }} className="text-sm text-blue-600 hover:underline">清除关联筛选</button></div>
      <p className="text-sm text-gray-600 dark:text-gray-400">{Object.values(selection).length ? Object.values(selection).join(' × ') : '选择上方标签或矩阵单元格，查看关联任务。'}</p>
      <input aria-label="搜索关联任务" placeholder="搜索关联任务名称或代码…" value={query} onChange={event => { setQuery(event.target.value); setPage(0) }} className="w-full border border-gray-300 dark:border-gray-600 bg-transparent rounded p-2 text-sm" />
      {matches.length === 0 ? <p className="py-6 text-sm text-gray-500">当前去重清单中没有对应任务。原表候选标记和未填写的任务标签均不会自动产生任务。</p> : <>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-gray-500 border-b border-gray-200"><th className="py-3 pr-3">任务</th><th className="py-3 pr-3">来源</th><th className="py-3">本体标签</th></tr></thead><tbody>{matches.slice(effectivePage * 25, (effectivePage + 1) * 25).map(task => <tr key={task.id} className="border-b border-gray-100 dark:border-gray-700"><td className="py-3 pr-3 min-w-52"><Link href={`/tasks/?task=${encodeURIComponent(task.id)}`} className="font-medium text-blue-800 hover:underline">{task.name}</Link><p className="text-xs text-gray-500">{task.code}</p></td><td className="py-3 pr-3 min-w-24">{task.sources.map(source => sourceNames[source] || source).join('、') || '待确认'}</td><td className="py-3 min-w-48 text-xs">{[...taskTagValues(task,'scene'), ...task.tags.capability, ...task.tags.object].filter(Boolean).join(' · ') || '未填写'}</td></tr>)}</tbody></table></div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><p>第 {effectivePage + 1} / {pageCount} 页，共 {matches.length} 个任务</p><div className="flex gap-2"><button type="button" disabled={effectivePage === 0} onClick={() => setPage(effectivePage - 1)} className="px-3 py-2 rounded border disabled:opacity-40">上一页</button><button type="button" disabled={effectivePage + 1 >= pageCount} onClick={() => setPage(effectivePage + 1)} className="px-3 py-2 rounded border disabled:opacity-40">下一页</button></div></div>
      </>}
    </section>
  </div>
}
