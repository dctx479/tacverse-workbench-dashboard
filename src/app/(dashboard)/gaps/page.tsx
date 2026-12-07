'use client'
import {Suspense,useMemo,useState} from 'react'
import Link from '@/components/shared/StaticLink'
import {useWorkbench,DataState} from '@/lib/workbench'
import {getSourceName} from '@/lib/utils'
import {ExportButton} from '@/components/shared/ExportButton'
import {PageHeader} from '@/components/shared/PageHeader'
import {StatisticsBasisControl} from '@/components/shared/StatisticsBasisControl'
import {taskDatasetSelections} from '@/lib/data-domain.mjs'
import {statisticsBasisDefaults} from '@/lib/filters.mjs'
import {useUrlState} from '@/hooks/useUrlState'
import {TASK_COLLECTORS} from '@/lib/companies.mjs'

export default function GapsPage(){return <Suspense fallback={<DataState/>}><Gaps/></Suspense>}

function Gaps(){
  const {data,error,loading}=useWorkbench(),[query,setQuery]=useState(''),[source,setSource]=useState('all'),[priority,setPriority]=useState('all'),[page,setPage]=useState(0)
  const {state:{basis},update}=useUrlState(statisticsBasisDefaults)
  const gaps=useMemo(()=>{
    if(!data)return []
    const selections=taskDatasetSelections(data.tasks,data.datasets,{basis})
    return data.tasks.filter(task=>!selections.get(task.id)?.size)
  },[data,basis])
  if(!data || error || loading)return <div className="p-6"><DataState/></div>
  const filtered=gaps.filter(t=>(source==='all'||t.sources.some(s=>s===source))&&(priority==='all'||(t.priority||'unknown')===priority)&&t.name.toLowerCase().includes(query.trim().toLowerCase()))
  const pages=Math.ceil(filtered.length/25),current=Math.min(page,Math.max(0,pages-1))
  return <div className="page-content"><PageHeader title="缺口分析" description={`当前口径有 ${gaps.length} 项规划暂无数据关联`}><ExportButton data={filtered} filename={`unlinked-tasks-${basis}`}/></PageHeader>
    <StatisticsBasisControl value={basis} onChange={basis=>{update({basis});setPage(0)}}/>
    <Link href="/ontology/#phase1-planning" className="text-sm text-blue-700 hover:underline">查看 Phase1 三维空间与有桥补采候选 →</Link>
    <p className="surface border-l-4 border-l-gray-300 p-4 text-sm leading-6 text-gray-600">此处为已有任务在当前数据口径下的关联缺口，与 Phase1 未占位组合候选分别展示。已完成但数据量待补的任务仍可能暂无数据关联；市场等级沿用明确评估结果，不用推算等级代替。</p>
    <div className="surface p-4 flex flex-wrap gap-3"><input placeholder="搜索未关联任务" aria-label="搜索未关联任务" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} className="control flex-1 basis-full sm:basis-0 min-w-0"/><select aria-label="缺口来源" value={source} onChange={e=>{setSource(e.target.value);setPage(0)}} className="control"><option value="all">全部来源</option>{TASK_COLLECTORS.map(s=><option key={s} value={s}>{getSourceName(s)}</option>)}</select><select aria-label="表内优先级" value={priority} onChange={e=>{setPriority(e.target.value);setPage(0)}} className="control"><option value="all">全部优先级</option>{['S','A','B','C'].map(p=><option key={p}>{p}</option>)}<option value="unknown">未标注</option></select></div>
    <p className="text-sm text-gray-600 tabular-nums">当前 {filtered.length} 项</p><div className="surface divide-y">{filtered.slice(current*25,current*25+25).map(t=><Link href={`/tasks?task=${encodeURIComponent(t.id)}&basis=${basis}`} key={t.id} className="block p-4 hover:bg-blue-50"><h2 className="font-medium">{t.name}</h2><p className="text-sm text-gray-600 mt-1">{t.sources.map(getSourceName).join(' / ')} · {t.priority||'未标注'} · {t.scene_primary||'场景未标注'}</p></Link>)}{filtered.length===0&&<p className="p-8 text-gray-500">没有匹配的未关联任务</p>}</div>
    {pages>1&&<div className="flex gap-4 items-center"><button disabled={current===0} onClick={()=>setPage(current-1)} className="btn-secondary">上一页</button><span>第 {current+1} / {pages} 页</span><button disabled={current+1>=pages} onClick={()=>setPage(current+1)} className="btn-secondary">下一页</button></div>}
  </div>
}
