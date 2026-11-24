'use client'
import {useEffect,useState} from 'react'
import type {Dataset} from '@/lib/types'
import type {DatasetGroup} from '@/lib/data-domain.mjs'
import {useWorkbench} from '@/lib/workbench'
import Link from '@/components/shared/StaticLink'
import {RelatedDatasetList} from './RelatedDatasetList'
import {DatasetDetail} from './DatasetDetail'

export function DatasetGroupDetail({group,onClose}:{group:DatasetGroup;onClose:()=>void}){
  const {data}=useWorkbench(),[selected,setSelected]=useState<Dataset|null>(null)
  useEffect(()=>{const listener=(event:KeyboardEvent)=>{if(event.key==='Escape'){if(selected)setSelected(null);else onClose()}};document.addEventListener('keydown',listener);return()=>document.removeEventListener('keydown',listener)},[selected,onClose])
  if(selected)return <DatasetDetail dataset={selected} onClose={()=>setSelected(null)}/>
  const members=data?.datasets.filter(dataset=>group.member_ids.includes(dataset.id))||group.records
  return <div className="fixed inset-0 bg-black/50 z-50 p-4 flex items-center justify-center"><section role="dialog" aria-modal="true" aria-label="数据聚合详情" className="bg-white rounded-xl p-6 max-w-3xl w-full max-h-[90vh] overflow-auto space-y-4">
    <div className="flex justify-between gap-4"><h2 className="text-xl font-bold">{group.name}</h2><button aria-label="关闭数据聚合详情" onClick={onClose}>关闭</button></div>
    <p className="text-sm font-mono text-blue-700 break-all">{group.english_names.join(' / ')}</p>
    <p className="text-sm text-gray-600">{group.records.length} 条来源记录，{group.used_dataset_ids.length} 条记录用于当前统计。优先采用主发布库，其余发布分库和日期批次按去重规则计入；汇总表作为来源和缺失时的历史快照。</p>
    <div className="grid sm:grid-cols-2 gap-3">{group.mode_rows.map(row=><div key={row.collection_mode} className="border rounded-lg p-3"><h3 className="font-semibold">{row.mode_label}</h3><p className="text-xs font-mono text-gray-500">{row.collection_mode}</p><p className="mt-2">{row.hours===null?'时长未统计':`${row.hours.toFixed(2)} 小时`} · {row.episodes===null?'轨迹数未统计':`${row.episodes} episodes`}</p></div>)}</div>
    <section><h3 className="font-semibold mb-2">关联规划</h3>{group.related_tasks.length?group.related_tasks.map(id=><Link key={id} href={`/tasks?task=${encodeURIComponent(id)}`} className="block text-blue-700 underline">{data?.tasks.find(task=>task.id===id)?.name||id}</Link>):<p className="text-gray-500">暂无确定关联</p>}</section>
    <section><h3 className="font-semibold mb-2">来源与统计记录</h3><RelatedDatasetList datasets={members} usedIds={group.used_dataset_ids} onSelect={setSelected}/></section>
  </section></div>
}
