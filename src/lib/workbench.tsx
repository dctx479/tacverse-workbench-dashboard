'use client'
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import { loadSnapshot, clearSnapshotCache, type WorkbenchSnapshot } from './snapshot'
import type {Mapping} from './types'
export type { WorkbenchSnapshot } from './snapshot'
const Context = createContext<{data: WorkbenchSnapshot | null; loading: boolean; error: string; retry: () => void; saveMapping:(mapping:Mapping)=>void; resetMappings:()=>void}>({data:null,loading:true,error:'',retry:()=>{},saveMapping:()=>{},resetMappings:()=>{}})
const storageKey='tacverse-mappings-v2'
function applyDrafts(snapshot:WorkbenchSnapshot,drafts:Mapping[]) {
  const valid=drafts.filter(m=>snapshot.tasks.some(t=>t.id===m.task_id) && Array.isArray(m.datasets) && m.datasets.every(d=>snapshot.datasets.some(ds=>ds.id===d.dataset_id))).map(m=>{
    const base=snapshot.mappings.find(b=>b.task_id===m.task_id)!
    const ids=Array.from(new Set(m.datasets.map(d=>d.dataset_id)))
    return {...base,coverage_status:ids.length?'partial' as const:'gap' as const,datasets:ids.map(id=>{const d=snapshot.datasets.find(ds=>ds.id===id)!;return {dataset_id:id,repo_id:d.repo_id,platform:d.platform,match_type:'manual' as const,match_confidence:1}})}
  })
  const mappings=snapshot.mappings.map(m=>valid.find(v=>v.task_id===m.task_id)||m)
  const tasks=snapshot.tasks.map(t=>({...t,related_datasets:mappings.find(m=>m.task_id===t.id)!.datasets.map(d=>d.dataset_id)}))
  const datasets=snapshot.datasets.map(d=>({...d,related_tasks:tasks.filter(t=>t.related_datasets.includes(d.id)).map(t=>t.id)}))
  const associated=tasks.filter(t=>t.related_datasets.length).length
  return {...snapshot,tasks,datasets,mappings,metadata:{...snapshot.metadata,statistics:{...snapshot.metadata.statistics,total_mappings:associated,coverage_rate:Number((tasks.length?associated/tasks.length*100:0).toFixed(2))}}}
}
function readDrafts():Mapping[] {
  try {const d=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(d)?d.filter(m=>m && typeof m.task_id==='string' && Array.isArray(m.datasets) && m.datasets.every((ds:unknown)=>ds && typeof (ds as {dataset_id?:unknown}).dataset_id==='string')):[]}catch{return []}
}
export function WorkbenchProvider({children}: {children: ReactNode}) {
  const [data,setData] = useState<WorkbenchSnapshot|null>(null)
  const [loading,setLoading] = useState(true), [error,setError] = useState('')
  const retry=useCallback(() => {
    clearSnapshotCache(); setLoading(true); setError('')
    loadSnapshot().then(d=>setData(applyDrafts(d,readDrafts()))).catch(e=>setError(e instanceof Error ? e.message : '数据加载失败')).finally(()=>setLoading(false))
  },[])
  useEffect(()=>{retry()},[retry])
  const saveMapping=(mapping:Mapping)=>{
    if(!data)return
    const drafts=[...readDrafts().filter(m=>m.task_id!==mapping.task_id),mapping]
    try {localStorage.setItem(storageKey,JSON.stringify(drafts));setData(applyDrafts(data,drafts))}catch{setError('浏览器存储不可用，关联草稿未保存。请导出后重试。')}
  }
  const resetMappings=()=>{try{localStorage.removeItem(storageKey);retry()}catch{setError('无法清除本地草稿')}}
  return <Context.Provider value={{data,loading,error,retry,saveMapping,resetMappings}}>{children}</Context.Provider>
}
export function useWorkbench() { return useContext(Context) }
export function DataState() {
  const {error,loading,retry} = useWorkbench()
  if (error) return <div role="alert" className="p-6 border border-red-300 bg-red-50 rounded-lg text-red-800"><p>{error}</p><button className="mt-3 underline" onClick={retry}>重试加载</button></div>
  if (loading) return <p role="status" className="p-6">正在加载真实数据…</p>
  return null
}
