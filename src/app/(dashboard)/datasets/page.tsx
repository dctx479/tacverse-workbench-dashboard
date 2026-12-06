'use client'
import {useMemo,useState,useCallback,Suspense} from 'react'
import dynamic from 'next/dynamic'
import {DatasetGroupCard} from '@/components/datasets/DatasetGroupCard'
import {InventoryExportButton} from '@/components/datasets/InventoryExportButton'
import {InventoryBasisNotice} from '@/components/datasets/InventoryBasisNotice'
import {PageHeader} from '@/components/shared/PageHeader'
import {StatisticsBasisControl} from '@/components/shared/StatisticsBasisControl'
import {SegmentedControl} from '@/components/shared/SegmentedControl'
import {useDatasetFilters} from '@/hooks/useDatasetFilters'
import {ActiveFilters,type FilterChip} from '@/components/shared/ActiveFilters'
import {useWorkbench,DataState} from '@/lib/workbench'
import {getPlatformText,getSourceName} from '@/lib/utils'
import {ExportButton} from '@/components/shared/ExportButton'
import Link from '@/components/shared/StaticLink'
import type {DatasetPlatform,Dataset,Task} from '@/lib/types'
import {COLLECTION_MODES,resolveDemandSources,inventoryStatistics} from '@/lib/data-domain.mjs'
import {platformMetrics,dataFormats,formatLabel} from '@/lib/platform-statistics.mjs'
const DatasetGroupDetail=dynamic(()=>import('@/components/datasets/DatasetGroupDetail').then(m=>m.DatasetGroupDetail))
const emptyDatasets:Dataset[]=[],emptyTasks:Task[]=[]

export default function DatasetsPage(){return <Suspense fallback={<DataState/>}><Datasets/></Suspense>}
function Datasets(){
  const {data,error,loading}=useWorkbench()
  const [selected,setSelected]=useState<string|null>(null)
  const {filters,groups,update,reset,pending}=useDatasetFilters(data?.datasets||emptyDatasets,data?.tasks||emptyTasks)
  const {platform,query,mode,page,basis}=filters
  const records=useMemo(()=>[...new Set(groups.flatMap(group=>group.used_dataset_ids))],[groups])
  const excelSheets=useCallback(()=>{
    const used=new Set(groups.flatMap(group=>group.used_dataset_ids)),members=new Set(groups.flatMap(group=>group.member_ids))
    return [
      {name:'同名任务汇总',rows:groups.map(group=>({'数据采集方':'千觉机器人','中文任务名称':group.name,'英文数据名':group.english_names.join('\n'),'采集模式':group.collection_modes.map(m=>COLLECTION_MODES[m]).join('\n'),'来源平台':getPlatformText(platform),'数据格式':group.data_formats.map(formatLabel).join(' / '),'数据时长(小时)':group.known_hours,'轨迹数':group.known_episodes,'帧数':group.known_frames,'未统计时长记录数':group.unknown_hours,'未统计轨迹记录数':group.unknown_episodes,'未统计帧数记录数':group.unknown_frames,'来源记录数':group.records.length,'统计采用记录数':group.used_dataset_ids.length,'需求来源':[...new Set((data?.tasks||[]).filter(t=>group.related_tasks.includes(t.id)).flatMap(t=>resolveDemandSources(t).map(s=>s.name)))].join('\n')}))},
      {name:'来源明细',rows:(data?.datasets||[]).filter(d=>members.has(d.id)).map(d=>({'数据采集方':getSourceName(d.collector),'数据标识':d.id,'原始仓库':d.repo_id,'显示名称':d.name,'归类英文名':d.english_name,'采集模式':COLLECTION_MODES[d.collection_mode||'unknown'],'来源平台':getPlatformText(d.platform),'来源仓库':d.hub_repo_id||d.repo_id,'数据格式':dataFormats([d]).map(formatLabel).join(' / '),'MCAP消息数':d.mcap?.message_count??null,'用于当前统计':used.has(d.id)?'是':d.platform==='inventory'?'分类参考':'来源追溯','源记录时长(小时)':platformMetrics(d).hours,'轨迹数':platformMetrics(d).episodes,'数据平台链接':d.urls.hub,'来源文件':d.provenance.map(p=>[p.file,p.sheet||'',p.row||''].join(' / ')).join('\n')}))},
    ]
  },[groups,data,platform])
  if(!data||error||loading)return <div className="p-6"><DataState/></div>
  const pages=Math.ceil(groups.length/24),current=Math.min(page,Math.max(0,pages-1)),detail=groups.find(group=>group.id===selected)
  const hours=groups.reduce((sum,group)=>sum+(group.known_hours??0),0)
  const chips:FilterChip[]=[]
  if(query)chips.push({key:'query',label:'搜索：'+query,onRemove:()=>update({query:'',page:0})})
  if(mode!=='all')chips.push({key:'mode',label:'模式：'+COLLECTION_MODES[mode],onRemove:()=>update({mode:'all',page:0})})
  return <div className="page-content">
    <PageHeader title="数据集统计" description="同名任务聚合，英文名与来源保留；头显模式分别统计，平台镜像与日期批次去重"><InventoryExportButton/><ExportButton data={groups} filename={'datasets-'+platform+'-'+basis} excelSheets={excelSheets}/></PageHeader>
    <InventoryBasisNotice data={data}/>
    <div className="flex flex-wrap items-start justify-between gap-3"><StatisticsBasisControl value={basis} onChange={basis=>update({basis,page:0})}/><Link href="/samples/" className="btn-secondary">查看 Samples 样本</Link></div>
    <SegmentedControl label="数据平台" value={platform} onChange={platform=>update({platform,page:0,mode:'all'})} items={(['inventory','huggingface','modelscope','local'] as DatasetPlatform[]).map(p=>({value:p,label:<>{getPlatformText(p)} <span className="tabular-nums text-gray-500">({inventoryStatistics(p==='inventory'?data.datasets:data.datasets.filter(d=>d.platform===p),basis).records})</span></>}))}/>
    <div className="surface p-4"><div className="flex flex-col sm:flex-row gap-3"><input type="search" aria-label="搜索数据集" placeholder="搜索任务、仓库名或标签" className="control flex-1 min-w-0" value={query} onChange={e=>update({query:e.target.value,page:0})}/><label className="flex flex-wrap items-center gap-2 text-sm">采集模式<select aria-label="采集模式" value={mode} onChange={e=>update({mode:e.target.value,page:0})} className="control"><option value="all">全部模式</option>{Object.entries(COLLECTION_MODES).map(([value,label])=><option key={value} value={value}>{label} ({value})</option>)}</select></label></div><ActiveFilters chips={chips} onReset={reset}/></div>
    <p data-testid="dataset-count" className="text-sm text-gray-600" aria-live="polite">当前 {groups.length} 项聚合 · {records.length} 条统计记录 · 已知 {hours.toFixed(2)} 小时{groups.some(group=>group.hours===null)?' · 部分批次时长未统计':''}{pending?' · 正在筛选…':''}</p>
    {!groups.length?<div className="surface p-8 text-gray-600">{data.datasets.some(d=>d.platform===platform)?'没有匹配的数据':'该来源尚未导入已核验的统计快照'}</div>:<div aria-busy={pending} className="grid sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">{groups.slice(current*24,(current+1)*24).map(group=><DatasetGroupCard key={group.id} group={group} onSelect={()=>setSelected(group.id)}/>)}</div>}
    {pages>1&&<div className="flex gap-4 items-center"><button className="btn-secondary disabled:opacity-40" disabled={current===0} onClick={()=>update({page:current-1})}>上一页</button><span>第 {current+1} / {pages} 页</span><button className="btn-secondary disabled:opacity-40" disabled={current+1>=pages} onClick={()=>update({page:current+1})}>下一页</button></div>}
    {detail&&<DatasetGroupDetail key={detail.id} group={detail} basis={basis} onClose={()=>setSelected(null)}/>}
  </div>
}
