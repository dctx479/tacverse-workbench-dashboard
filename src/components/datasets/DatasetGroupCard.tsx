'use client'
import type {DatasetGroup} from '@/lib/data-domain.mjs'
import {COLLECTION_MODES} from '@/lib/data-domain.mjs'
import {formatBytes} from '@/lib/utils'
import {DataFormatBadges} from './DataFormatBadges'
import {NameTags} from '@/components/shared/NameTags'
export function DatasetGroupCard({group,onSelect}:{group:DatasetGroup;onSelect:()=>void}) {
  return <article onClick={onSelect} className="surface p-5 flex flex-col gap-3 hover:border-gray-400 cursor-pointer" data-testid="dataset-card">
    <button onClick={onSelect} className="text-left font-medium text-gray-900 hover:text-blue-700">{group.name}</button>
    <NameTags names={group.english_names}/>
    <div className="flex flex-wrap gap-2 text-xs text-gray-600"><DataFormatBadges formats={group.data_formats}/>{group.collection_modes.map(mode=><span key={mode} className="rounded border border-gray-200 px-2 py-1">{COLLECTION_MODES[mode]}</span>)}</div>
    <div className="grid grid-cols-2 gap-3 border-y border-gray-100 py-3"><div><p className="text-xs text-gray-500 mb-1">{group.hours===null?'已知部分时长':'数据时长'}</p><p className="text-xl font-medium tabular-nums">{group.has_known_hours?group.known_hours!.toFixed(2)+' h':'未统计'}</p>{group.hours===null&&<p className="text-xs text-amber-800 mt-1">部分批次未统计</p>}</div><div><p className="text-xs text-gray-500 mb-1">轨迹数</p><p className="text-xl font-medium tabular-nums">{group.known_episodes===null?'未统计':group.known_episodes.toLocaleString()}</p>{group.episodes===null&&group.known_episodes!==null&&<p className="text-xs text-amber-800 mt-1">已知部分轨迹数</p>}</div></div>
    <div className="mt-auto space-y-2"><p className="text-xs text-gray-500">大小：{formatBytes(group.size_bytes)} · {group.records.length} 条来源 · {group.related_tasks.length} 项规划关联</p><button onClick={onSelect} className="text-sm text-blue-700">查看数据与来源 →</button></div>
  </article>
}
