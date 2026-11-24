'use client'
import {useState} from 'react'
import type {Dataset} from '@/lib/types'
import {COLLECTION_MODES,groupDatasetBindings} from '@/lib/data-domain.mjs'
import {getPlatformText} from '@/lib/utils'

export function RelatedDatasetList({datasets,usedIds,onSelect}:{datasets:Dataset[];usedIds:string[];onSelect:(dataset:Dataset)=>void}){
  const [limit,setLimit]=useState(12)
  const groups=groupDatasetBindings(datasets,usedIds)
  return <div className="space-y-3">{groups.slice(0,limit).map(group=>{
    const primary=group.records.find(dataset=>dataset.id===group.primary_id)!
    return <section key={group.id} data-testid="association-group" className="border rounded-lg p-3 space-y-3 text-sm">
      <h4 data-testid="association-name" className="font-semibold text-blue-700 break-all">{group.english_name}</h4>
      <div className="flex flex-wrap gap-2 text-xs"><span className="bg-gray-100 rounded px-2 py-1">{COLLECTION_MODES[group.collection_mode]}</span>{group.platforms.map(platform=><span key={platform} className="bg-blue-50 text-blue-800 rounded px-2 py-1">{getPlatformText(platform)}</span>)}</div>
      <div className="flex flex-wrap gap-3 text-xs">{group.purposes.map(purpose=><span key={purpose} className={purpose==='用于统计'?'text-green-700':'text-gray-500'}>{purpose}</span>)}</div>
      <p>{group.used_ids.length?`当前统计：${group.hours===null?'时长未统计':group.hours.toFixed(2)+' 小时'}${group.episodes===null?'':' · '+group.episodes+' episodes'}`:'仅保留来源，未计入当前统计'}</p>
      <div className="flex flex-wrap gap-4 text-xs"><button type="button" aria-label={`查看数据集 ${primary.repo_id}`} className="text-blue-700 underline" onClick={()=>onSelect(primary)}>{group.used_ids.length>1?'查看首条采用记录':'查看数据详情'}</button>{/^https?:\/\//.test(primary.urls.hub)&&<a className="text-blue-700 underline" href={primary.urls.hub} target="_blank" rel="noopener noreferrer">访问数据平台</a>}</div>
      <details className="border-t pt-2"><summary className="cursor-pointer text-gray-600">查看 {group.records.length} 个来源与用途（统计采用 {group.used_ids.length} 条）</summary><div className="space-y-2 mt-3">{group.records.map(dataset=><div key={dataset.id} data-testid="association-binding" className="bg-gray-50 rounded p-3 space-y-1 text-xs"><div className="flex flex-wrap gap-2"><span>{getPlatformText(dataset.platform)}</span>{group.used_ids.includes(dataset.id)&&<span className="text-green-700">用于统计</span>}{dataset.platform==='inventory'&&<span>汇总来源记录</span>}{dataset.platform!=='inventory'&&!group.used_ids.includes(dataset.id)&&<span>来源追溯</span>}</div><p className="font-mono break-all">{dataset.platform==='inventory'?'原表汇总记录':dataset.repo_id}</p><div className="flex flex-wrap gap-3"><button type="button" aria-label={`查看来源记录 ${dataset.repo_id}`} className="text-blue-700 underline" onClick={()=>onSelect(dataset)}>查看此绑定详情</button>{/^https?:\/\//.test(dataset.urls.hub)&&<a className="text-blue-700 underline" href={dataset.urls.hub} target="_blank" rel="noopener noreferrer">打开平台链接</a>}</div></div>)}</div></details>
    </section>
  })}{groups.length>limit&&<button type="button" className="border rounded px-3 py-2 text-sm" onClick={()=>setLimit(limit+12)}>显示更多数据项（剩余 {groups.length-limit} 项）</button>}</div>
}
