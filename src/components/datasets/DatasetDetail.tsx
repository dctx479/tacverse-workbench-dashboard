'use client'
import {useState,useEffect} from 'react'
import {useDialogFocus} from '@/hooks/useDialogFocus'
import Link from '@/components/shared/StaticLink'
import {useWorkbench} from '@/lib/workbench'
import {getPlatformText,formatBytes,getSourceName} from '@/lib/utils'
import {DatasetForm} from '@/components/editor/DatasetForm'
import type {Dataset} from '@/lib/types'
import {sourceFileName} from '@/lib/source-files.mjs'
import {datasetRecordType} from '@/lib/data-domain.mjs'
export function DatasetDetail({dataset:source,onClose}:{dataset:Dataset;onClose:()=>void}){
  const {data,editable}=useWorkbench(),[editing,setEditing]=useState(false)
  const dialogRef=useDialogFocus(!editing)
  useEffect(()=>{const listener=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!editing)onClose()};document.addEventListener('keydown',listener);return()=>document.removeEventListener('keydown',listener)},[onClose,editing])
  const dataset=data?.datasets.find(d=>d.id===source.id)||source
  if(editable&&editing)return <DatasetForm dataset={dataset} onClose={()=>setEditing(false)}/>
  return <div onClick={onClose} className="fixed inset-0 bg-black/50 z-50 p-4 flex items-center justify-center"><section ref={dialogRef} tabIndex={-1} onClick={event=>event.stopPropagation()} role="dialog" aria-modal="true" aria-label="数据集详情" className="bg-white rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-auto space-y-3">
    <div className="flex justify-between gap-4"><h2 className="text-xl font-bold">{dataset.name}</h2><button aria-label="关闭数据集详情" onClick={onClose}>关闭</button></div>
    <p className="font-mono break-all">{dataset.repo_id}</p>{dataset.source_english_name&&<p className="text-blue-700">归入：{dataset.english_name} · 原始名称：{dataset.source_english_name}</p>}<p>{dataset.platform==='inventory'?'历史汇总表':getPlatformText(dataset.platform)} · {datasetRecordType(dataset)} · {dataset.collection_type}</p><p>此记录时长：{dataset.duration?.total_hours.toFixed(4)??'未统计'} 小时；大小：{formatBytes(dataset.size_bytes)}</p>
    <details className="text-xs text-gray-500"><summary>内部数据标识</summary><p className="font-mono break-all mt-1">{dataset.id}</p></details>
    <p className="text-sm">数据采集方：{getSourceName(dataset.collector||'qianjue')}</p>
    {dataset.notes&&<section><h3 className="font-semibold">管理备注</h3><p className="text-sm whitespace-pre-wrap">{dataset.notes}</p></section>}
    {dataset.tags.custom.length>0&&<p className="text-sm text-gray-600">补充标签：{dataset.tags.custom.join(' / ')}</p>}
    {editable&&<button onClick={()=>setEditing(true)} className="border border-blue-300 rounded px-4 py-2 text-blue-800">编辑数据备注</button>}
    <h3 className="font-semibold">导入凭据</h3>{dataset.provenance.map((p,i)=><p key={i} className="text-sm break-words">{sourceFileName(p.file)} {p.sheet} {p.row?`第${p.row}行`:''}</p>)}
    <h3 className="font-semibold">关联任务</h3>{dataset.related_tasks?.length?dataset.related_tasks.map(id=><Link onClick={onClose} key={id} href={`/tasks?task=${encodeURIComponent(id)}`} className="block text-blue-700 underline">{data?.tasks.find(t=>t.id===id)?.name||id}</Link>):<p className="text-gray-500">待确认关联，未猜测供应方。</p>}
    {/^https?:\/\//.test(dataset.urls.hub)&&<a href={dataset.urls.hub} target="_blank" rel="noopener noreferrer" className="block text-blue-700 underline">访问数据平台</a>}
  </section></div>
}
