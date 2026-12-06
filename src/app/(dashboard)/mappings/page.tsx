'use client'
import {Suspense,useMemo,useState} from 'react'
import {useWorkbench,DataState} from '@/lib/workbench'
import {getSourceName,getPlatformText} from '@/lib/utils'
import {ExportButton} from '@/components/shared/ExportButton'
import {PageHeader} from '@/components/shared/PageHeader'
import type {Mapping} from '@/lib/types'
import {canAssignDataset} from '@/lib/companies.mjs'
import {isOutsideTaskStatistics} from '@/lib/platform-statistics.mjs'
import {datasetRecordType,taskDatasetSelections} from '@/lib/data-domain.mjs'
import {statisticsBasisDefaults} from '@/lib/filters.mjs'
import {useUrlState} from '@/hooks/useUrlState'
import {StatisticsBasisControl} from '@/components/shared/StatisticsBasisControl'
import Link from '@/components/shared/StaticLink'

const defaults={...statisticsBasisDefaults,query:''}
export default function MappingsPage(){return <Suspense fallback={<DataState/>}><Mappings/></Suspense>}

function Mappings(){
  const {data,error,loading,saveMapping,resetMappings,editable,saving,editError,editorState}=useWorkbench()
  const {state:{basis,query},update}=useUrlState(defaults)
  const [source,setSource]=useState('all'),[coverage,setCoverage]=useState('all')
  const [page,setPage]=useState(0),[view,setView]=useState('list'),[columnPage,setColumnPage]=useState(0)
  const [edit,setEdit]=useState<Mapping|null>(null),[dsQuery,setDsQuery]=useState(''),[addId,setAddId]=useState('')
  const selections=useMemo(()=>data?taskDatasetSelections(data.tasks,data.datasets,{basis}):new Map<string,Set<string>>(),[data,basis])
  const scoped=useMemo(()=>data?.mappings.map(mapping=>{
    const datasets=mapping.datasets.filter(record=>selections.get(mapping.task_id)?.has(record.dataset_id))
    return {...mapping,datasets,coverage_status:datasets.length?'partial' as const:'gap' as const}
  })??[],[data,selections])
  if(!data||error||loading)return <div className="p-6"><DataState/></div>
  const search=query.normalize('NFKC').trim().toLowerCase()
  const matchesRepo=(record:Mapping['datasets'][number])=>record.repo_id.toLowerCase().includes(search)
  const filtered=scoped.filter(m=>(source==='all'||m.task_sources?.some(s=>s===source))&&
    (coverage==='all'||(coverage==='linked'?m.datasets.length>0:m.datasets.length===0))&&
    (m.task_name.normalize('NFKC').toLowerCase().includes(search)||m.datasets.some(matchesRepo)))
  const pages=Math.ceil(filtered.length/20),current=Math.min(page,Math.max(0,pages-1))
  const shown=filtered.slice(current*20,current*20+20)
  const scopedIds=new Set(filtered.flatMap(mapping=>mapping.datasets.map(record=>record.dataset_id)))
  const records=data.datasets.filter(dataset=>scopedIds.has(dataset.id))
  const columnPages=Math.ceil(records.length/12),activeColumnPage=Math.min(columnPage,Math.max(0,columnPages-1))
  const columns=records.slice(activeColumnPage*12,activeColumnPage*12+12)
  const editingTask=data.tasks.find(task=>task.id===edit?.task_id)
  const choices=data.datasets.filter(d=>editingTask&&!isOutsideTaskStatistics(d)&&canAssignDataset(editingTask,d)&&!edit?.datasets.some(ds=>ds.dataset_id===d.id)&&`${d.name} ${d.repo_id}`.toLowerCase().includes(dsQuery.toLowerCase())).slice(0,100)
  const open=(taskId:string)=>{const m=data.mappings.find(mapping=>mapping.task_id===taskId);if(!editable||!m)return;setEdit({...m,datasets:m.datasets.map(d=>({...d}))});setDsQuery('');setAddId('')}
  const resetPage=()=>{setPage(0);setColumnPage(0)}
  const renderRecord=(record:Mapping['datasets'][number])=><p key={record.dataset_id} className="text-sm text-gray-600 [overflow-wrap:anywhere]">{getPlatformText(record.platform)} · <Link href={`/datasets/?basis=${basis}&query=${encodeURIComponent(record.repo_id)}`} className="text-blue-800 underline">{record.repo_id}</Link>{record.match_type==='manual'?'（手工关联）':''}</p>
  const button='btn-secondary'
  return <div className="page-content">
    <PageHeader title="任务与数据关联" description={`当前口径 ${scoped.filter(mapping=>mapping.datasets.length).length} 项有数据关联`}><ExportButton data={filtered} filename={`mappings-${basis}`}/></PageHeader>
    <StatisticsBasisControl value={basis} onChange={basis=>{update({basis});resetPage()}}/>
    {editable&&<p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">关联修改保存到本地磁盘草稿，刷新后保留；在管理面板预览并确认后写入展示数据。<button disabled={saving} onClick={()=>void resetMappings()} className="underline ml-3">清除本地关联草稿</button></p>}
    <div className="surface p-4 flex flex-wrap gap-3">
      <input aria-label="搜索关联任务" placeholder="搜索任务或仓库名" value={query} onChange={e=>{update({query:e.target.value});resetPage()}} className="control flex-1 basis-full sm:basis-0 min-w-0"/>
      <select aria-label="关联来源" value={source} onChange={e=>{setSource(e.target.value);resetPage()}} className="control"><option value="all">全部来源</option>{['qianjue','xinyi','boden','custom'].map(s=><option key={s} value={s}>{getSourceName(s)}</option>)}</select>
      <select aria-label="关联状态" value={coverage} onChange={e=>{setCoverage(e.target.value);resetPage()}} className="control"><option value="all">全部状态</option><option value="linked">当前口径已关联</option><option value="gap">当前口径暂无关联</option></select>
      <button className={button} onClick={()=>setView(view==='list'?'matrix':'list')}>{view==='list'?'矩阵视图':'列表视图'}</button>
    </div>
    <p className="text-sm text-gray-600 tabular-nums">当前 {filtered.length} 项</p>
    {shown.length===0?<p className="bg-white border p-8 rounded">没有匹配的任务</p>:view==='list'?
      <div className="surface divide-y">{shown.map(m=>{
        const bindings=search?[...m.datasets].sort((a,b)=>Number(matchesRepo(b))-Number(matchesRepo(a))):m.datasets
        return <div key={m.task_id} className="p-4 flex justify-between gap-4 items-start">
        <div className="min-w-0"><h2 className="font-medium"><Link href={`/tasks/?task=${encodeURIComponent(m.task_id)}&basis=${basis}`} className="hover:underline">{m.task_name}</Link></h2><p className="text-xs text-gray-600 mt-1">{m.task_sources?.map(getSourceName).join(' / ')} · {m.datasets.length} 条采用记录</p>
          {m.datasets.length?<>
            <div className="mt-2 space-y-2">{bindings.slice(0,3).map(renderRecord)}</div>
            {bindings.length>3&&<details className="mt-3 text-sm"><summary className="cursor-pointer text-blue-700">展开其余 {bindings.length-3} 条数据关联</summary><div className="mt-3 space-y-2">{bindings.slice(3).map(renderRecord)}</div></details>}
          </>:<p className="text-gray-500 text-sm mt-1">当前口径暂无关联</p>}
        </div>{editable&&<button disabled={saving||editorState?.stale} onClick={()=>open(m.task_id)} className={`${button} text-sm whitespace-nowrap`}>编辑关联</button>}
      </div>})}</div>:
      <div className="border rounded-lg bg-white p-3"><div className="overflow-x-auto"><table className="min-w-full text-sm">
        <thead><tr><th className="p-2 text-left min-w-48">任务</th>{columns.map(d=><th key={d.id} className="p-2 min-w-28 max-w-40 break-all text-xs"><Link href={`/datasets/?basis=${basis}&query=${encodeURIComponent(d.repo_id)}`} className="text-blue-800 underline">{d.name}</Link><br/>{getPlatformText(d.platform)} · {datasetRecordType(d)}</th>)}</tr></thead>
        <tbody>{shown.map(m=><tr key={m.task_id} className="border-t"><th className="p-2 text-left">{m.task_name}</th>{columns.map(d=><td key={d.id} className="p-2 text-center">
          {editable?<button disabled={saving||editorState?.stale} aria-label={`${m.task_name}关联${d.name}`} onClick={()=>open(m.task_id)} className="w-8 h-8 rounded hover:bg-blue-50">{selections.get(m.task_id)?.has(d.id)?'●':'·'}</button>:<span>{selections.get(m.task_id)?.has(d.id)?'●':'·'}</span>}
        </td>)}</tr>)}</tbody>
      </table></div>{columnPages>0?<div className="flex flex-wrap gap-3 mt-3"><button disabled={activeColumnPage===0} onClick={()=>setColumnPage(activeColumnPage-1)} className={button}>前一组数据</button><span className="p-2">数据列 {activeColumnPage+1} / {columnPages}</span><button disabled={activeColumnPage+1>=columnPages} onClick={()=>setColumnPage(activeColumnPage+1)} className={button}>后一组数据</button></div>:<p className="p-3 text-sm text-gray-500">当前筛选下暂无采用记录。</p>}</div>}
    {pages>1&&<div className="flex gap-4 items-center"><button disabled={current===0} onClick={()=>setPage(current-1)} className={button}>上一页</button><span>第 {current+1} / {pages} 页</span><button disabled={current+1>=pages} onClick={()=>setPage(current+1)} className={button}>下一页</button></div>}
    {editable&&edit&&<div className="fixed inset-0 bg-black/50 z-50 flex justify-center items-center p-4"><section role="dialog" aria-modal="true" aria-label="编辑关联" className="bg-white rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-4">
      <h2 className="font-bold text-xl">{edit.task_name}</h2><p className="text-gray-600 text-sm">保存到本地草稿，确认后才更新正式展示数据。</p>
      {edit.datasets.map(ds=><div key={ds.dataset_id} className="border p-3 rounded flex gap-4 justify-between"><span className="text-sm break-all">{getPlatformText(ds.platform)} · {ds.repo_id}</span><button aria-label={`移除${ds.dataset_id}`} onClick={()=>setEdit({...edit,datasets:edit.datasets.filter(d=>d.dataset_id!==ds.dataset_id)})} className="text-red-700 text-sm">移除</button></div>)}
      <input aria-label="搜索待关联数据" placeholder="先搜索数据名称或仓库" value={dsQuery} onChange={e=>{setDsQuery(e.target.value);setAddId('')}} className="border p-2 rounded w-full"/>
      <select aria-label="选择关联数据" value={addId} onChange={e=>setAddId(e.target.value)} className="border p-2 rounded w-full"><option value="">选择数据（最多显示100条匹配结果）</option>{choices.map(d=><option key={d.id} value={d.id}>{getPlatformText(d.platform)} · {d.repo_id}</option>)}</select>
      <button disabled={!addId||saving} onClick={()=>{const d=data.datasets.find(d=>d.id===addId)!;setEdit({...edit,datasets:[...edit.datasets,{dataset_id:d.id,platform:d.platform,repo_id:d.repo_id,match_type:'manual',match_confidence:1}]});setAddId('')}} className={button}>添加关联</button>
      {editError&&<p role="alert" className="text-red-700">{editError}</p>}
      <div className="flex justify-end gap-3"><button disabled={saving} onClick={()=>setEdit(null)} className={button}>取消</button><button disabled={saving} onClick={async()=>{if(await saveMapping({...edit,coverage_status:edit.datasets.length?'partial':'gap'}))setEdit(null)}} className="bg-blue-700 text-white rounded px-4 py-2 disabled:opacity-40">{saving?'保存中…':'保存关联草稿'}</button></div>
    </section></div>}
  </div>
}
