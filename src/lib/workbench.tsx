'use client'
import {createContext,useContext,useEffect,useState,useCallback,type ReactNode} from 'react'
import {loadSnapshot,clearSnapshotCache,validateSnapshot,type WorkbenchSnapshot} from './snapshot'
import {editorRequest,isDevelopmentEditor,type EditorState,type EditOperation} from './editor'
import type {Mapping} from './types'
export type {WorkbenchSnapshot} from './snapshot'
interface WorkbenchContext {
  data:WorkbenchSnapshot|null; loading:boolean; error:string; retry:()=>void
  editable:boolean; editorState:EditorState|null; editError:string; saving:boolean
  saveChange:(operation:EditOperation)=>Promise<boolean>
  saveMapping:(mapping:Mapping)=>Promise<boolean>
  resetMappings:()=>Promise<boolean>; discardDraft:()=>Promise<boolean>; publishDraft:()=>Promise<boolean>
}
const noop=async()=>false
const Context=createContext<WorkbenchContext>({data:null,loading:true,error:'',retry:()=>{},editable:false,editorState:null,editError:'',saving:false,saveChange:noop,saveMapping:noop,resetMappings:noop,discardDraft:noop,publishDraft:noop})
export function WorkbenchProvider({children}:{children:ReactNode}) {
  const [data,setData]=useState<WorkbenchSnapshot|null>(null)
  const [loading,setLoading]=useState(true),[error,setError]=useState('')
  const [editorState,setEditorState]=useState<EditorState|null>(null),[editError,setEditError]=useState(''),[saving,setSaving]=useState(false)
  const accept=useCallback((state:EditorState)=>{setData(validateSnapshot(state.snapshot));setEditorState(state)},[])
  const retry=useCallback(()=>{
    setLoading(true);setError('');setEditError('');clearSnapshotCache()
    const request=isDevelopmentEditor?editorRequest('state').then(accept):loadSnapshot().then(setData)
    request.catch(e=>setError(e instanceof Error?e.message:'数据加载失败')).finally(()=>setLoading(false))
  },[accept])
  useEffect(()=>{retry()},[retry])
  useEffect(()=>{
    const timer=setInterval(()=>{
      const request=isDevelopmentEditor?editorRequest('state').then(accept):fetch(`${process.env.NEXT_PUBLIC_BASE_PATH||''}/data/workbench.json`,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('刷新失败');return r.json()}).then(validateSnapshot).then(setData)
      void request.catch(()=>{}) // Keep the last successful snapshot during a temporary outage.
    },300000)
    return ()=>clearInterval(timer)
  },[accept])
  const write=async(action:string,extra:Record<string,unknown>={})=>{
    if(!isDevelopmentEditor||!editorState||saving)return false
    setSaving(true);setEditError('')
    try{accept(await editorRequest(action,{revision:editorState.revision,...extra}));return true}
    catch(e){setEditError(e instanceof Error?e.message:'保存失败');return false}
    finally{setSaving(false)}
  }
  const saveChange=(operation:EditOperation)=>write('change',{operation})
  const saveMapping=(mapping:Mapping)=>saveChange({kind:'mapping',id:mapping.task_id,values:{dataset_ids:mapping.datasets.map(d=>d.dataset_id)}})
  return <Context.Provider value={{data,loading,error,retry,editable:isDevelopmentEditor,editorState,editError,saving,saveChange,saveMapping,
    resetMappings:()=>write('discard',{kind:'mapping'}),discardDraft:()=>write('discard'),publishDraft:()=>write('publish')}}>{children}</Context.Provider>
}
export function useWorkbench(){return useContext(Context)}
export function DataState(){
  const {error,loading,retry}=useWorkbench()
  if(error)return <div role="alert" className="p-6 border border-red-300 bg-red-50 rounded-lg text-red-800"><p>{error}</p><button className="mt-3 underline" onClick={retry}>重试加载</button></div>
  if(loading)return <p role="status" className="p-6">正在加载真实数据…</p>
  return null
}
