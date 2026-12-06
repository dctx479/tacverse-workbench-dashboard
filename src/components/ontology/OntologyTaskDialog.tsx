'use client'
import {useState} from 'react'
import type {Task} from '@/lib/types'
import {useDialogFocus} from '@/hooks/useDialogFocus'
import {StatusBadge} from '@/components/tasks/StatusBadge'
import {TaskOntologyTags} from '@/components/tasks/TaskOntologyTags'
import {getSourceName} from '@/lib/utils'
import Link from '@/components/shared/StaticLink'
import type {OntologySelection} from './ontology-types'

export function OntologyTaskDialog({tasks,selection,onClose}:{tasks:Task[];selection:OntologySelection;onClose:()=>void}) {
  const ref=useDialogFocus()
  const [query,setQuery]=useState('')
  const [page,setPage]=useState(0)
  const visible=tasks.filter(task=>[task.name,task.code,...task.aliases,task.completion_evidence?.code||''].some(value=>value.toLowerCase().includes(query.trim().toLowerCase())))
  const pages=Math.max(1,Math.ceil(visible.length/25)),current=Math.min(page,pages-1)
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 md:p-6" onClick={onClose}>
    <section ref={node=>{ref.current=node}} role="dialog" aria-modal="true" aria-label="本体标签关联任务" tabIndex={-1} onClick={event=>event.stopPropagation()} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();onClose()}}} className="surface w-full max-w-4xl max-h-[90dvh] flex flex-col">
      <header className="p-4 border-b flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">对应任务（{tasks.length}）</h2><p className="text-sm text-gray-600 mt-1">{Object.values(selection).join(' × ')}</p></div><button className="btn-secondary" onClick={onClose} aria-label="关闭关联任务">关闭</button></header>
      <div className="px-4 pt-4"><input className="control w-full" aria-label="搜索弹窗关联任务" placeholder="搜索任务名称或编号" value={query} onChange={event=>{setQuery(event.target.value);setPage(0)}}/></div>
      <div className="overflow-y-auto p-4 space-y-3 min-h-0">
        {!visible.length&&<p className="py-6 text-gray-500">当前清单中没有同时满足这些标签的任务。有桥候选或原表参考关系不代表已有关联任务。</p>}
        {visible.slice(current*25,(current+1)*25).map(task=><article key={task.id} data-testid="ontology-matched-task" className="border rounded-lg p-3 space-y-2"><div className="flex flex-wrap justify-between gap-2"><Link href={`/tasks/?task=${encodeURIComponent(task.id)}`} className="font-medium text-blue-800 hover:underline">{task.name}</Link><StatusBadge status={task.status}/></div><p className="text-xs text-gray-600">{task.sources.map(getSourceName).join('、')}{task.completion_evidence&&` · ${task.completion_evidence.code}`}{task.demand_sources?.some(source=>source.name==='Memories')&&' · 需求方 Memories'}</p><TaskOntologyTags task={task}/></article>)}
      </div>
      <footer className="border-t p-4 flex flex-wrap items-center justify-between gap-2 text-sm"><span>共 {visible.length} 个任务 · 第 {current+1} / {pages} 页</span><div className="flex gap-2"><button className="btn-secondary" disabled={!current} onClick={()=>setPage(current-1)}>上一页</button><button className="btn-secondary" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>下一页</button></div></footer>
    </section>
  </div>
}
