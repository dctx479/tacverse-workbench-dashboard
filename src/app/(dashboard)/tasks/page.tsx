'use client'
import {useMemo,useState,useEffect} from 'react'
import {useSearchParams} from 'next/navigation'
import {Suspense} from 'react'
import {useWorkbench,DataState} from '@/lib/workbench'
import {TaskBoard} from '@/components/tasks/TaskBoard'
import {TaskTable} from '@/components/tasks/TaskTable'
import {TaskDetail} from '@/components/tasks/TaskDetail'
import {TaskFilters} from '@/components/tasks/TaskFilters'
import {ExportButton} from '@/components/shared/ExportButton'
import type {Task,TaskSource,TaskStatus} from '@/lib/types'
import {taskDataRows,taskDataHours,COLLECTION_MODES,resolveDemandSources} from '@/lib/data-domain.mjs'
import {TaskStatistics} from '@/components/tasks/TaskStatistics'
import {getSourceName,getTaskStatusText} from '@/lib/utils'
export default function TasksPage(){return <Suspense fallback={<DataState/>}><Tasks/></Suspense>}
function Tasks(){
  const {data,error,loading}=useWorkbench(), params=useSearchParams()
  const [view,setView]=useState('table'), [selected,setSelected]=useState<Task|null>(null)
  const [mode,setMode]=useState('all'),[platform,setPlatform]=useState('all'),[split,setSplit]=useState(false)
  const [sources,setSources]=useState<TaskSource[]>([]),[statuses,setStatuses]=useState<TaskStatus[]>([]),[scenes,setScenes]=useState<string[]>([]),[tags,setTags]=useState<string[]>([]),[query,setQuery]=useState(''),[coverage,setCoverage]=useState('all')
  useEffect(()=>{const task=data?.tasks.find(t=>t.id===params.get('task')); if(task) setSelected(task)},[params,data])
  const tasks=useMemo(()=>data?.tasks || [],[data])
  const options=useMemo(()=>({sources:Array.from(new Set(tasks.flatMap(t=>t.sources))),statuses:Array.from(new Set(tasks.map(t=>t.status))),scenes:Array.from(new Set(tasks.flatMap(t=>t.scenes_primary?.length?t.scenes_primary:[t.scene_primary]).filter(Boolean))).sort(),tags:Array.from(new Set(tasks.flatMap(t=>[t.tags.scene_domain,...t.tags.capability,...t.tags.object].filter(Boolean)))).sort()}),[tasks])
  const filtered=useMemo(()=>tasks.filter(t=>{
    if(sources.length && !t.sources.some(s=>sources.includes(s)))return false
    if(statuses.length && !statuses.includes(t.status))return false
    if(scenes.length && !(t.scenes_primary?.length?t.scenes_primary:[t.scene_primary]).some(s=>scenes.includes(s)))return false
    if(tags.length && !tags.some(tag=>[t.tags.scene_domain,...t.tags.capability,...t.tags.object].includes(tag)))return false
    if(coverage==='linked' && !t.related_datasets!.length)return false
    if(coverage==='gap' && t.related_datasets!.length)return false
    if(mode!=='all'&&!t.collection_modes?.includes(mode))return false
    const text=[t.name,t.code,...t.aliases,...(t.english_names||[]),...resolveDemandSources(t).flatMap(s=>[s.name,s.file,s.description]),t.scene_primary,t.scene_secondary,...t.tags.capability,...t.tags.object,...t.provenance.map(p=>p.original_code)].join(' ').toLowerCase()
    return text.includes(query.toLowerCase().trim())
  }),[tasks,sources,statuses,scenes,tags,query,coverage,mode])
  const statisticRows=useMemo(()=>filtered.flatMap(task=>taskDataRows(task,data?.datasets||[],{mode,platform,split})),[filtered,data,mode,platform,split])
  const excelSheets=useMemo(()=>[
    {name:'任务汇总',rows:filtered.map(t=>{const stats=taskDataRows(t,data?.datasets||[],{mode,platform}),demands=resolveDemandSources(t);return {'内部标识':t.code,'任务名称':t.name,'英文数据名':t.english_names?.join('\n'),'采集方':t.sources.map(getSourceName).join('\n'),'需求方':[...new Set(demands.map(s=>s.name))].join('\n'),'需求来源文件':demands.map(s=>s.file).join('\n'),'需求说明':demands.map(s=>(s.defaulted?'默认采集方；':'')+s.description).join('\n'),'采集模式':t.collection_modes?.filter(m=>mode==='all'||mode===m).map(m=>`${COLLECTION_MODES[m]} (${m})`).join('\n'),'状态':getTaskStatusText(t.status),'数据时长(小时)':taskDataHours(stats),'主场景':t.scene_primary,'任务族':t.tags.capability.join('\n'),'操作物体':t.tags.object.join('\n'),'备注':t.notes||''}})},
    {name:'按来源统计',rows:filtered.flatMap(t=>taskDataRows(t,data?.datasets||[],{mode,platform,split:true})).map(r=>({'内部标识':r.task_code,'任务名称':r.task_name,'英文数据名':r.english_name,'采集模式':r.mode_label,'模式前缀':r.collection_mode,'来源平台':r.platform,'数据时长(小时)':r.hours,'轨迹数':r.episodes,'帧数':r.frames,'采用的数据记录':r.dataset_ids.join('\n'),'统计口径':r.basis}))},
  ],[filtered,data,mode,platform])
  if(!data || error || loading)return <div className="p-6"><DataState/></div>
  return <div className="p-4 md:p-6 space-y-5"><div className="flex flex-wrap gap-4 justify-between items-center"><div><h1 className="text-3xl font-bold">任务管理</h1><p className="text-gray-600 mt-2">共 {tasks.length} 项去重规划 · 当前 {filtered.length} 项</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>setView('table')} aria-pressed={view==='table'} className="border rounded-lg px-4 py-2">表格</button><button onClick={()=>setView('board')} aria-pressed={view==='board'} className="border rounded-lg px-4 py-2">看板</button><button onClick={()=>setView('stats')} className="border rounded-lg px-4 py-2">数据统计</button><ExportButton data={filtered} filename="tasks" excelSheets={excelSheets}/></div></div>
    <TaskFilters filters={options} selectedSources={sources} selectedStatuses={statuses} selectedScenes={scenes} selectedTags={tags} searchQuery={query} onSourcesChange={setSources} onStatusesChange={setStatuses} onScenesChange={setScenes} onTagsChange={setTags} onSearchChange={setQuery} onReset={()=>{setSources([]);setStatuses([]);setScenes([]);setTags([]);setQuery('');setCoverage('all');setMode('all');setPlatform('all');setSplit(false)}}/>
    <label className="flex items-center gap-3 text-sm">存量关联<select aria-label="存量关联" className="border rounded p-2" value={coverage} onChange={e=>setCoverage(e.target.value)}><option value="all">全部</option><option value="linked">已有关联</option><option value="gap">暂无关联</option></select></label>
    <div className="flex flex-wrap gap-3 items-center"><label>采集模式<select aria-label="采集模式" value={mode} onChange={e=>setMode(e.target.value)} className="border rounded p-2 ml-2"><option value="all">全部模式</option>{Object.entries(COLLECTION_MODES).map(([m,label])=><option key={m} value={m}>{label} ({m})</option>)}</select></label><label>统计来源<select aria-label="统计来源" value={platform} onChange={e=>setPlatform(e.target.value)} className="border rounded p-2 ml-2"><option value="all">多平台汇总（去重）</option><option value="huggingface">Hugging Face</option><option value="modelscope">ModelScope</option></select></label><label className="flex items-center gap-2"><input type="checkbox" checked={split} onChange={e=>{setSplit(e.target.checked);setView('stats')}}/>拆分平台分别统计</label></div>
    {view==='stats'?<><p className="text-sm text-gray-600">发布库与日期批次分别保留；汇总优先采用发布库，未发布任务使用日期批次去重，避免镜像相加。表格仅作来源追溯及缺失时的历史快照。</p><TaskStatistics rows={statisticRows} onTaskClick={id=>setSelected(tasks.find(t=>t.id===id)||null)}/></>:view==='table'?<TaskTable tasks={filtered} mode={mode} platform={platform} onTaskClick={setSelected}/>:<TaskBoard tasks={filtered} onTaskClick={setSelected}/>}
    <TaskDetail task={selected} isOpen={!!selected} onClose={()=>setSelected(null)}/>
  </div>
}
