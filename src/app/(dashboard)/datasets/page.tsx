'use client'
import {useState} from 'react'
import {DatasetDetail} from '@/components/datasets/DatasetDetail'
import {useWorkbench,DataState} from '@/lib/workbench'
import {getPlatformText,formatBytes} from '@/lib/utils'
import {ExportButton} from '@/components/shared/ExportButton'
import type {Dataset,DatasetPlatform} from '@/lib/types'
import {inventorySummaryHours} from '@/lib/data-domain.mjs'
export default function DatasetsPage(){
  const {data,error,loading}=useWorkbench()
  const [platform,setPlatform]=useState<DatasetPlatform>('inventory'),[query,setQuery]=useState(''),[collection,setCollection]=useState('all'),[page,setPage]=useState(0),[selected,setSelected]=useState<Dataset|null>(null)
  if(!data || error || loading)return <div className="p-6"><DataState/></div>
  const filtered=data.datasets.filter(d=>d.platform===platform && (collection==='all' || d.collection_type===collection) && [d.name,d.repo_id,d.scene_primary,...d.tags.scene,...d.tags.capability].join(' ').toLowerCase().includes(query.toLowerCase()))
  const pages=Math.ceil(filtered.length/24),current=Math.min(page,Math.max(0,pages-1))
  return <div className="p-4 md:p-6 space-y-5"><div className="flex flex-wrap gap-4 justify-between"><div><h1 className="text-3xl font-bold">数据集统计</h1><p className="mt-2 text-gray-600">平台仓库与存量表记录分别展示，同一数据的多平台副本不相加为总存量。</p></div><ExportButton data={filtered} filename={`datasets-${platform}`}/></div>
    <div className="flex flex-wrap gap-2">{(['inventory','huggingface','modelscope','local'] as DatasetPlatform[]).map(p=><button key={p} aria-pressed={platform===p} className={`px-4 py-2 border rounded-lg ${platform===p?'bg-blue-50 text-blue-800 border-blue-300':'bg-white'}`} onClick={()=>{setPlatform(p);setPage(0);setCollection('all')}}>{getPlatformText(p)} ({data.datasets.filter(d=>d.platform===p).length})</button>)}</div>
    <div className="flex flex-wrap gap-3"><input aria-label="搜索数据集" placeholder="搜索数据集名称、仓库 ID、标签..." className="border rounded-lg p-3 flex-1 min-w-0" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/>{platform==='inventory' && <select aria-label="采集类型" value={collection} onChange={e=>{setCollection(e.target.value);setPage(0)}} className="border rounded-lg px-3"><option value="all">全部采集类型</option>{Array.from(new Set(data.datasets.filter(d=>d.platform==='inventory').map(d=>d.collection_type))).map(c=><option key={c} value={c}>{c}</option>)}</select>}</div>
    <p data-testid="dataset-count">当前 {filtered.length} 条 · {(platform==='inventory'?inventorySummaryHours(filtered):filtered.reduce((a,d)=>a+(d.duration?.total_hours||0),0)).toFixed(2)} 小时（{platform==='inventory'?'按任务英文名与采集模式去重汇总；保留原表来源行':'仅合计当前平台目录记录'}）</p>
    {filtered.length===0?<div className="border bg-white rounded-xl p-8 text-gray-600">{data.datasets.some(d=>d.platform===platform)?'没有匹配的数据':'该来源尚未导入已核验的统计快照'}</div>:<div className="grid sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">{filtered.slice(current*24,(current+1)*24).map(d=><button key={d.id} onClick={()=>setSelected(d)} className="text-left bg-white border rounded-xl p-4 space-y-2 hover:border-blue-400" data-testid="dataset-card"><h2 className="font-semibold">{d.name}</h2><p className="text-xs font-mono break-all text-gray-600">{d.repo_id}</p><p className="text-sm">{d.collection_type || d.layout} · {d.duration ? `${d.duration.total_hours.toFixed(2)} h` : '时长未统计'}</p><p className="text-xs text-gray-600">{d.episodes===null?'轨迹数未统计':`${d.episodes} episodes`} · {formatBytes(d.size_bytes)}</p><p className="text-xs text-gray-500">{d.related_tasks?.length||0} 项规划关联 · {d.status==='error'?'元数据读取失败':d.status==='unknown'?'平台状态未核验':'缓存元数据'}</p></button>)}</div>}
    {pages>1 && <div className="flex gap-4 items-center"><button className="border p-2 rounded disabled:opacity-40" disabled={current===0} onClick={()=>setPage(current-1)}>上一页</button><span>第 {current+1} / {pages} 页</span><button className="border p-2 rounded disabled:opacity-40" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>下一页</button></div>}
    {selected&&<DatasetDetail dataset={selected} onClose={()=>setSelected(null)}/>}
  </div>
}
