'use client'
import {useState} from 'react'
import type {Dataset} from '@/lib/types'
import {COLLECTION_MODES,datasetRecordType,groupDatasetBindings} from '@/lib/data-domain.mjs'
import {getPlatformText} from '@/lib/utils'
import {dataFormats} from '@/lib/platform-statistics.mjs'
import {DataFormatBadges} from './DataFormatBadges'

export function RelatedDatasetList({datasets,usedIds,onSelect}:{datasets:Dataset[];usedIds:string[];onSelect:(dataset:Dataset)=>void}){
  const [limit,setLimit]=useState(12)
  const groups=groupDatasetBindings(datasets,usedIds)
  return <div className="space-y-3">{groups.slice(0,limit).map(group=>{
    const primary=group.records.find(dataset=>dataset.id===group.primary_id)!
    const platformRecords=group.records.filter(dataset=>dataset.platform!=='inventory').sort((a,b)=>Number(usedIds.includes(b.id))-Number(usedIds.includes(a.id)))
    const history=group.records.filter(dataset=>dataset.platform==='inventory')
    const selected=group.records.filter(dataset=>group.used_ids.includes(dataset.id))
    const explanation=!selected.length?'当前口径及筛选条件下暂无可采用记录。':selected.every(dataset=>datasetRecordType(dataset)==='采集批次')?'Raw 原始采集包含带日期采集批次，平台副本不重复累计。':'TacVerse 正式发布按集合内的数据目录统计。'
    return <section key={group.id} data-testid="association-group" className="border rounded-lg p-3 space-y-3 text-sm">
      <h4 data-testid="association-name" className="font-semibold text-blue-700 break-words">{group.english_name}</h4>
      <div className="flex flex-wrap gap-2 text-xs"><span className="bg-gray-100 rounded px-2 py-1">{COLLECTION_MODES[group.collection_mode]}</span><DataFormatBadges formats={dataFormats(selected.length?selected:platformRecords)}/>{group.platforms.map(platform=><span key={platform} className="bg-blue-50 text-blue-800 rounded px-2 py-1">{getPlatformText(platform)}</span>)}</div>
      <div className="bg-green-50 rounded p-3 space-y-1">
        <p>{group.used_ids.length?`当前统计：${group.known_hours===null?'时长未统计':group.known_hours.toFixed(2)+' 小时'}${group.known_episodes===null?'':' · '+group.known_episodes+' 条轨迹'}`:'未计入当前统计'}</p>
        <p className="text-xs text-gray-600">{explanation}</p>{group.hours===null&&group.known_hours!==null&&<p className="text-xs text-amber-800">已知部分 · {group.unknown_hours} 条时长未统计</p>}{group.episodes===null&&group.known_episodes!==null&&<p className="text-xs text-amber-800">轨迹数为已知部分 · {group.unknown_episodes} 条未统计</p>}
      </div>
      <button type="button" aria-label={`查看数据集 ${primary.repo_id}`} className="text-xs text-blue-700 underline" onClick={()=>onSelect(primary)}>{group.used_ids.length?'查看统计记录详情':'查看记录详情'}</button>
      <details className="border-t pt-2">
        <summary className="cursor-pointer text-gray-600">展开记录明细（{platformRecords.length} 条平台记录{history.length?` · ${history.length} 条历史表记录`:''}）</summary>
        <div className="space-y-2 mt-3">
          {platformRecords.length>0&&<p className="font-medium text-xs">平台数据记录</p>}
          {[...platformRecords,...history].map(dataset=><div key={dataset.id} data-testid="association-binding" className="bg-gray-50 rounded p-3 space-y-1 text-xs">
            <div className="flex flex-wrap gap-2"><span>{dataset.platform==='inventory'?'历史汇总表':getPlatformText(dataset.platform)}</span><DataFormatBadges formats={dataFormats([dataset])}/>{dataset.platform!=='inventory'&&<span>{datasetRecordType(dataset)}</span>}<span className={group.used_ids.includes(dataset.id)?'text-green-700':'text-gray-500'}>{group.used_ids.includes(dataset.id)?'计入统计':'仅供追溯'}</span></div>
            {dataset.platform==='inventory'?<p>导入的 HF / ModelScope 历史统计凭据</p>:<p className="font-mono break-all">{dataset.repo_id}</p>}
            <div className="flex flex-wrap gap-3"><button type="button" aria-label={`查看来源记录 ${dataset.repo_id}`} className="text-blue-700 underline" onClick={()=>onSelect(dataset)}>查看记录详情</button>{/^https?:\/\//.test(dataset.urls.hub)&&<a className="text-blue-700 underline" href={dataset.urls.hub} target="_blank" rel="noopener noreferrer">打开平台仓库</a>}</div>
          </div>)}
        </div>
      </details>
    </section>
  })}{groups.length>limit&&<button type="button" className="border rounded px-3 py-2 text-sm" onClick={()=>setLimit(limit+12)}>显示更多数据项（剩余 {groups.length-limit} 项）</button>}</div>
}
