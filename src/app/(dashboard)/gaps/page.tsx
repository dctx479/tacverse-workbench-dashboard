'use client'
import {useState} from 'react'
import Link from '@/components/shared/StaticLink'
import {useWorkbench,DataState} from '@/lib/workbench'
import {getSourceName} from '@/lib/utils'
import {ExportButton} from '@/components/shared/ExportButton'
import {PageHeader} from '@/components/shared/PageHeader'
export default function GapsPage(){
  const {data,error,loading}=useWorkbench(),[query,setQuery]=useState(''),[source,setSource]=useState('all'),[priority,setPriority]=useState('all'),[page,setPage]=useState(0)
  if(!data || error || loading)return <div className="p-6"><DataState/></div>
  const gaps=data.tasks.filter(t=>!t.related_datasets!.length), filtered=gaps.filter(t=>(source==='all'||t.sources.some(s=>s===source))&&(priority==='all'||(t.priority||'unknown')===priority)&&t.name.toLowerCase().includes(query.toLowerCase()))
  const pages=Math.ceil(filtered.length/25),current=Math.min(page,Math.max(0,pages-1))
  return <div className="page-content"><PageHeader title="缺口分析" description={`${gaps.length} 项规划暂无确定数据关联，不等同于已确认缺采`}><ExportButton data={filtered} filename="unlinked-tasks"/></PageHeader>
    <p className="surface border-l-4 border-l-gray-300 p-4 text-sm leading-6 text-gray-600">优先级采用原表标记，空白显示“未标注”。未提供目标时长或轨迹数，因此不估算采集缺口。存量表另有 {data.metadata.unmatched_inventory.length} 条待确认记录，可在数据集详情查看来源。</p>
    <div className="surface p-4 flex flex-wrap gap-3"><input placeholder="搜索未关联任务" aria-label="搜索未关联任务" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} className="control flex-1 basis-full sm:basis-0 min-w-0"/><select aria-label="缺口来源" value={source} onChange={e=>{setSource(e.target.value);setPage(0)}} className="control"><option value="all">全部来源</option>{['qianjue','xinyi','boden'].map(s=><option key={s} value={s}>{getSourceName(s)}</option>)}</select><select aria-label="表内优先级" value={priority} onChange={e=>{setPriority(e.target.value);setPage(0)}} className="control"><option value="all">全部优先级</option>{['S','A','B','C'].map(p=><option key={p}>{p}</option>)}<option value="unknown">未标注</option></select></div>
    <p className="text-sm text-gray-600 tabular-nums">当前 {filtered.length} 项</p><div className="surface divide-y">{filtered.slice(current*25,current*25+25).map(t=><Link href={`/tasks?task=${encodeURIComponent(t.id)}`} key={t.id} className="block p-4 hover:bg-blue-50"><h2 className="font-medium">{t.name}</h2><p className="text-sm text-gray-600 mt-1">{t.sources.map(getSourceName).join(' / ')} · {t.priority||'未标注'} · {t.scene_primary||'场景未标注'}</p></Link>)}{filtered.length===0&&<p className="p-8 text-gray-500">没有匹配的未关联任务</p>}</div>
    {pages>1&&<div className="flex gap-4 items-center"><button disabled={current===0} onClick={()=>setPage(current-1)} className="btn-secondary">上一页</button><span>第 {current+1} / {pages} 页</span><button disabled={current+1>=pages} onClick={()=>setPage(current+1)} className="btn-secondary">下一页</button></div>}
  </div>
}
