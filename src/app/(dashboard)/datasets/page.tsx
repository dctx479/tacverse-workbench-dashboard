'use client'
import {useMemo,useState} from 'react'
import {DatasetGroupDetail} from '@/components/datasets/DatasetGroupDetail'
import {useWorkbench,DataState} from '@/lib/workbench'
import {getPlatformText,formatBytes} from '@/lib/utils'
import {ExportButton} from '@/components/shared/ExportButton'
import type {DatasetPlatform} from '@/lib/types'
import {COLLECTION_MODES,groupDatasets,inventorySummaryHours,resolveDemandSources} from '@/lib/data-domain.mjs'

export default function DatasetsPage(){
  const {data,error,loading}=useWorkbench()
  const [platform,setPlatform]=useState<DatasetPlatform>('inventory'),[query,setQuery]=useState(''),[mode,setMode]=useState('all'),[page,setPage]=useState(0),[selected,setSelected]=useState<string|null>(null)
  const groups=useMemo(()=>data?groupDatasets(data.datasets,data.tasks,{platform,mode,query}):[],[data,platform,mode,query])
  const records=useMemo(()=>groups.flatMap(group=>group.records),[groups])
  const excelSheets=useMemo(()=>{
    const used=new Set(groups.flatMap(group=>group.used_dataset_ids)),members=new Set(groups.flatMap(group=>group.member_ids))
    return [
      {name:'同名任务汇总',rows:groups.map(group=>({'中文任务名称':group.name,'英文数据名':group.english_names.join('\n'),'采集模式':group.collection_modes.map(m=>COLLECTION_MODES[m]).join('\n'),'来源平台':getPlatformText(platform),'数据时长(小时)':group.hours,'轨迹数':group.episodes,'帧数':group.frames,'来源记录数':group.records.length,'统计采用记录数':group.used_dataset_ids.length,'需求来源':[...new Set((data?.tasks||[]).filter(t=>group.related_tasks.includes(t.id)).flatMap(t=>resolveDemandSources(t).map(s=>s.name)))].join('\n')}))},
      {name:'来源明细',rows:(data?.datasets||[]).filter(d=>members.has(d.id)).map(d=>({'数据标识':d.id,'原始仓库':d.repo_id,'显示名称':d.name,'归类英文名':d.english_name,'采集模式':COLLECTION_MODES[d.collection_mode||'unknown'],'来源平台':getPlatformText(d.platform),'用于当前统计':used.has(d.id)?'是':'来源追溯','源记录时长(小时)':d.duration?.total_hours??null,'原表历史时长(小时)':d.reported_duration?.total_hours??null,'轨迹数':d.episodes,'数据平台链接':d.urls.hub,'来源文件':d.provenance.map(p=>[p.file,p.sheet||'',p.row||''].join(' / ')).join('\n')}))},
    ]
  },[groups,data,platform])
  if(!data||error||loading)return <div className="p-6"><DataState/></div>
  const pages=Math.ceil(groups.length/24),current=Math.min(page,Math.max(0,pages-1)),detail=groups.find(group=>group.id===selected)
  const hours=platform==='inventory'?inventorySummaryHours(records):groups.reduce((sum,group)=>sum+(group.hours||0),0)
  return <div className="p-4 md:p-6 space-y-5">
    <div className="flex flex-wrap gap-4 justify-between"><div><h1 className="text-3xl font-bold">数据集统计</h1><p className="mt-2 text-gray-600">按相同中文名称聚合，保留英文数据名和来源明细；头显模式分别统计，镜像与原始批次按统一规则去重。</p></div><ExportButton data={groups} filename={'datasets-'+platform} excelSheets={excelSheets}/></div>
    <div className="flex flex-wrap gap-2">{(['inventory','huggingface','modelscope','local'] as DatasetPlatform[]).map(p=><button key={p} aria-pressed={platform===p} className={'px-4 py-2 border rounded-lg '+(platform===p?'bg-blue-50 text-blue-800 border-blue-300':'bg-white')} onClick={()=>{setPlatform(p);setPage(0);setMode('all')}}>{getPlatformText(p)} ({data.datasets.filter(d=>d.platform===p).length})</button>)}</div>
    <div className="flex flex-wrap gap-3"><input aria-label="搜索数据集" placeholder="搜索中文任务、英文数据名、仓库 ID、标签..." className="border rounded-lg p-3 flex-1 min-w-0" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/><label className="flex items-center gap-2">采集模式<select aria-label="采集模式" value={mode} onChange={e=>{setMode(e.target.value);setPage(0)}} className="border rounded-lg p-3"><option value="all">全部模式</option>{Object.entries(COLLECTION_MODES).map(([value,label])=><option key={value} value={value}>{label} ({value})</option>)}</select></label></div>
    <p data-testid="dataset-count">当前 {groups.length} 项聚合 · {records.length} 条来源记录 · 已知 {hours.toFixed(2)} 小时{groups.some(group=>group.hours===null)?' · 部分时长未统计':''}</p>
    {!groups.length?<div className="border bg-white rounded-xl p-8 text-gray-600">{data.datasets.some(d=>d.platform===platform)?'没有匹配的数据':'该来源尚未导入已核验的统计快照'}</div>:<div className="grid sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">{groups.slice(current*24,(current+1)*24).map(group=><button key={group.id} onClick={()=>setSelected(group.id)} className="text-left bg-white border rounded-xl p-4 space-y-2 hover:border-blue-400" data-testid="dataset-card"><h2 className="font-semibold">{group.name}</h2><p className="text-xs font-mono break-all text-gray-600">{group.english_names.join(' / ')}</p><div className="flex flex-wrap gap-1 text-xs">{group.collection_modes.map(m=><span key={m} className="bg-blue-50 text-blue-800 px-2 py-1 rounded">{COLLECTION_MODES[m]}</span>)}</div><p>{group.hours===null?'时长未统计':group.hours.toFixed(2)+' h'} · {group.episodes===null?'轨迹数未统计':group.episodes+' episodes'}</p><p className="text-xs text-gray-600">大小：{formatBytes(group.size_bytes)}</p><p className="text-xs text-gray-500">{group.records.length} 条来源 · {group.related_tasks.length} 项规划关联</p></button>)}</div>}
    {pages>1&&<div className="flex gap-4 items-center"><button className="border p-2 rounded disabled:opacity-40" disabled={current===0} onClick={()=>setPage(current-1)}>上一页</button><span>第 {current+1} / {pages} 页</span><button className="border p-2 rounded disabled:opacity-40" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>下一页</button></div>}
    {detail&&<DatasetGroupDetail key={detail.id} group={detail} onClose={()=>setSelected(null)}/>}
  </div>
}
