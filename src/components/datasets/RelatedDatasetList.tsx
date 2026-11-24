'use client'
import {useState} from 'react'
import type {Dataset} from '@/lib/types'
import {COLLECTION_MODES} from '@/lib/data-domain.mjs'
import {getPlatformText} from '@/lib/utils'

export function RelatedDatasetList({datasets,usedIds,onSelect}:{datasets:Dataset[];usedIds:string[];onSelect:(dataset:Dataset)=>void}){
  const [limit,setLimit]=useState(12)
  const used=new Set(usedIds)
  const ordered=[...datasets].sort((a,b)=>Number(used.has(b.id))-Number(used.has(a.id)))
  return <div className="space-y-2">{ordered.slice(0,limit).map(dataset=><div key={dataset.id} className="border rounded-lg p-3 space-y-2 text-sm">
    <div className="flex flex-wrap gap-2 text-xs"><span className="bg-blue-50 text-blue-800 rounded px-2 py-1">{getPlatformText(dataset.platform)}</span><span className="bg-gray-100 rounded px-2 py-1">{COLLECTION_MODES[dataset.collection_mode||'unknown']}</span><span className={used.has(dataset.id)?'text-green-700':'text-gray-500'}>{used.has(dataset.id)?'用于统计':dataset.platform==='inventory'?'汇总来源记录':'来源追溯'}</span></div>
    <button type="button" aria-label={`查看数据集 ${dataset.repo_id}`} className="text-left w-full text-blue-700 hover:underline break-all" onClick={()=>onSelect(dataset)}><span className="font-semibold">{dataset.english_name||dataset.name}</span><p className="font-mono text-xs text-gray-600 mt-1">{dataset.repo_id}</p></button>
    <div className="flex flex-wrap gap-4 text-xs text-gray-600"><span>{dataset.duration?`${dataset.duration.total_hours.toFixed(2)} 小时`:'时长未统计'}</span>{/^https?:\/\//.test(dataset.urls.hub)&&<a className="text-blue-700 underline" href={dataset.urls.hub} target="_blank" rel="noopener noreferrer">访问数据平台</a>}</div>
  </div>)}{datasets.length>limit&&<button type="button" className="border rounded px-3 py-2 text-sm" onClick={()=>setLimit(limit+12)}>显示更多来源（剩余 {datasets.length-limit} 条）</button>}</div>
}
