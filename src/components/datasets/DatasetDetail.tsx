'use client'
import {useState,useEffect} from 'react'
import {useDialogFocus} from '@/hooks/useDialogFocus'
import Link from '@/components/shared/StaticLink'
import {useWorkbench} from '@/lib/workbench'
import {getPlatformText,formatBytes,getSourceName} from '@/lib/utils'
import {DatasetForm} from '@/components/editor/DatasetForm'
import type {Dataset} from '@/lib/types'
import {sourceFileName} from '@/lib/source-files.mjs'
import {datasetIdentity,datasetRecordType,type StatisticsBasis} from '@/lib/data-domain.mjs'
import {dataFormats,platformMetrics,knownPlatformHours} from '@/lib/platform-statistics.mjs'
import {DataFormatBadges} from './DataFormatBadges'
export function DatasetDetail({dataset:source,basis,onClose}:{dataset:Dataset;basis?:StatisticsBasis;onClose:()=>void}){
  const {data,editable}=useWorkbench(),[editing,setEditing]=useState(false)
  const dialogRef=useDialogFocus(!editing)
  useEffect(()=>{const listener=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!editing)onClose()};document.addEventListener('keydown',listener);return()=>document.removeEventListener('keydown',listener)},[onClose,editing])
  const dataset=data?.datasets.find(d=>d.id===source.id)||source
  const {batch,record_kind}=datasetIdentity(dataset)
  const taskBasis=basis??(record_kind==='published'?'publication':'collection')
  const rawCollection=data?.metadata.tacverse_collections?.raw
  const outsideRaw=record_kind==='batch'&&dataset.platform==='huggingface'&&!!rawCollection&&!rawCollection.repo_ids.includes(dataset.repo_id)
  const metrics=platformMetrics(dataset),knownHours=knownPlatformHours(dataset)
  if(editable&&editing)return <DatasetForm dataset={dataset} onClose={()=>setEditing(false)}/>
  return <div onClick={onClose} className="fixed inset-0 bg-black/50 z-50 p-4 flex items-center justify-center"><section ref={dialogRef} tabIndex={-1} onClick={event=>event.stopPropagation()} role="dialog" aria-modal="true" aria-label="数据集详情" className="bg-white rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-auto space-y-3">
    <div className="flex justify-between gap-4"><h2 className="text-xl font-bold">{dataset.name}</h2><button aria-label="关闭数据集详情" onClick={onClose}>关闭</button></div>
    <p className="font-mono break-all">{dataset.repo_id}</p>{dataset.source_english_name&&<p className="text-blue-700">归入：{dataset.english_name} · 原始名称：{dataset.source_english_name}</p>}<p>{dataset.platform==='inventory'?'历史汇总表':getPlatformText(dataset.platform)} · {datasetRecordType(dataset)} · {dataset.collection_type}</p><div className="flex gap-2"><DataFormatBadges formats={dataFormats([dataset])}/></div><p>此记录{metrics.hours===null&&knownHours!==null?'已知部分':''}时长：{knownHours?.toFixed(4)??'未统计'} 小时；大小：{formatBytes(dataset.size_bytes)}</p>
    {record_kind==='batch'&&batch&&<p className="text-sm text-gray-600">仓库日期后缀：{batch}{outsideRaw?' · Raw 集合外日期批次，纳入原始采集统计':''}</p>}
    {dataset.mcap&&<section className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm space-y-2">
      <p>MCAP 文件：{dataset.episodes??'未统计'} 个 episode · 消息数：{dataset.mcap.message_count?.toLocaleString()??'未统计'}</p>
      <p>时长按 episode 录制时长统计，缺少该字段时使用消息时间跨度。消息数包含多个传感器通道，不作为 LeRobot 帧数。</p>
      {!!dataset.mcap.failed_files.length&&<p className="text-amber-800">{dataset.mcap.failed_files.length} 个文件元数据未读取成功，仅合计已知时长。</p>}
      <details><summary className="cursor-pointer">文件统计依据</summary><div className="mt-2 space-y-2">{dataset.mcap.files.map(file=><div key={file.path} className="break-all text-xs"><p>{file.path.split('/').at(-1)} · {(file.duration_ns/1e9).toFixed(3)} 秒 · {file.message_count.toLocaleString()} 条消息</p><p>{file.duration_basis} · revision {file.revision}</p></div>)}</div></details>
    </section>}
    <details className="text-xs text-gray-500"><summary>内部数据标识</summary><p className="font-mono break-all mt-1">{dataset.id}</p></details>
    <p className="text-sm">数据采集方：{getSourceName(dataset.collector||'qianjue')}</p>
    {dataset.hub_repo_id&&<p className="text-sm break-all">来源仓库：{dataset.hub_repo_id}</p>}
    {dataset.notes&&<section><h3 className="font-semibold">管理备注</h3><p className="text-sm whitespace-pre-wrap">{dataset.notes}</p></section>}
    {dataset.tags.custom.length>0&&<p className="text-sm text-gray-600">补充标签：{dataset.tags.custom.join(' / ')}</p>}
    {editable&&<button onClick={()=>setEditing(true)} className="border border-blue-300 rounded px-4 py-2 text-blue-800">编辑数据备注</button>}
    <h3 className="font-semibold">导入凭据</h3>{dataset.provenance.map((p,i)=><p key={i} className="text-sm break-words">{sourceFileName(p.file)} {p.sheet} {p.row?`第${p.row}行`:''}</p>)}
    <h3 className="font-semibold">关联任务</h3>{dataset.related_tasks?.length?dataset.related_tasks.map(id=><Link onClick={onClose} key={id} href={`/tasks?task=${encodeURIComponent(id)}&basis=${taskBasis}`} className="block text-blue-700 underline">{data?.tasks.find(t=>t.id===id)?.name||id}</Link>):<p className="text-gray-500">暂无确定关联。</p>}
    {/^https?:\/\//.test(dataset.urls.hub)&&<a href={dataset.urls.hub} target="_blank" rel="noopener noreferrer" className="block text-blue-700 underline">访问数据平台</a>}
  </section></div>
}
