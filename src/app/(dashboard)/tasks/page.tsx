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
export default function TasksPage(){return <Suspense fallback={<DataState/>}><Tasks/></Suspense>}
function Tasks(){
  const {data,error,loading}=useWorkbench(), params=useSearchParams()
  const [view,setView]=useState('table'), [selected,setSelected]=useState<Task|null>(null)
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
    const text=[t.name,t.code,...t.aliases,t.scene_primary,t.scene_secondary,...t.tags.capability,...t.tags.object,...t.provenance.map(p=>p.original_code)].join(' ').toLowerCase()
    return text.includes(query.toLowerCase().trim())
  }),[tasks,sources,statuses,scenes,tags,query,coverage])
  if(!data || error || loading)return <div className="p-6"><DataState/></div>
  return <div className="p-4 md:p-6 space-y-5"><div className="flex flex-wrap gap-4 justify-between items-center"><div><h1 className="text-3xl font-bold">任务管理</h1><p className="text-gray-600 mt-2">共 {tasks.length} 项去重规划 · 当前 {filtered.length} 项</p></div><div className="flex gap-2"><button onClick={()=>setView('table')} aria-pressed={view==='table'} className="border rounded-lg px-4 py-2">表格</button><button onClick={()=>setView('board')} aria-pressed={view==='board'} className="border rounded-lg px-4 py-2">看板</button><ExportButton data={filtered} filename="tasks"/></div></div>
    <TaskFilters filters={options} selectedSources={sources} selectedStatuses={statuses} selectedScenes={scenes} selectedTags={tags} searchQuery={query} onSourcesChange={setSources} onStatusesChange={setStatuses} onScenesChange={setScenes} onTagsChange={setTags} onSearchChange={setQuery} onReset={()=>{setSources([]);setStatuses([]);setScenes([]);setTags([]);setQuery('');setCoverage('all')}}/>
    <label className="flex items-center gap-3 text-sm">存量关联<select aria-label="存量关联" className="border rounded p-2" value={coverage} onChange={e=>setCoverage(e.target.value)}><option value="all">全部</option><option value="linked">已有关联</option><option value="gap">暂无关联</option></select></label>
    {view==='table'?<TaskTable tasks={filtered} onTaskClick={setSelected}/>:<TaskBoard tasks={filtered} onTaskClick={setSelected}/>}
    <TaskDetail task={selected} isOpen={!!selected} onClose={()=>setSelected(null)}/>
  </div>
}
