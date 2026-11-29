'use client'
import {createContext,useContext,useEffect,useState,useCallback,useRef,type ReactNode} from 'react'
import {loadSnapshot,clearSnapshotCache,validateSnapshot,type WorkbenchSnapshot} from './snapshot'
import {TableSkeleton,CardSkeleton} from '@/components/shared/LoadingSkeleton'
import {editorRequest,isDevelopmentEditor,type EditorState,type EditOperation} from './editor'
import type {Mapping} from './types'
export type {WorkbenchSnapshot} from './snapshot'
interface WorkbenchContext {
  data:WorkbenchSnapshot|null; loading:boolean; error:string; retry:()=>void
  refreshing:boolean;refreshError:string
  checkMessage:string;lastSnapshotCheck:number|null;nextSnapshotCheck:number|null
  editable:boolean; editorState:EditorState|null; editError:string; saving:boolean
  saveChange:(operation:EditOperation)=>Promise<boolean>
  saveMapping:(mapping:Mapping)=>Promise<boolean>
  resetMappings:()=>Promise<boolean>; discardDraft:()=>Promise<boolean>; publishDraft:()=>Promise<boolean>
}
const noop=async()=>false
const Context=createContext<WorkbenchContext>({data:null,loading:true,error:'',retry:()=>{},refreshing:false,refreshError:'',checkMessage:'',lastSnapshotCheck:null,nextSnapshotCheck:null,editable:false,editorState:null,editError:'',saving:false,saveChange:noop,saveMapping:noop,resetMappings:noop,discardDraft:noop,publishDraft:noop})
const SNAPSHOT_CHECK_INTERVAL=300000
export function WorkbenchProvider({children}:{children:ReactNode}) {
  const [data,setData]=useState<WorkbenchSnapshot|null>(null)
  const [loading,setLoading]=useState(true),[error,setError]=useState('')
  const [refreshing,setRefreshing]=useState(false),[refreshError,setRefreshError]=useState('')
  const [checkMessage,setCheckMessage]=useState(''),[lastSnapshotCheck,setLastSnapshotCheck]=useState<number|null>(null),[nextSnapshotCheck,setNextSnapshotCheck]=useState<number|null>(null)
  const current=useRef<WorkbenchSnapshot|null>(null),version=useRef(0),writing=useRef(false)
  const [editorState,setEditorState]=useState<EditorState|null>(null),[editError,setEditError]=useState(''),[saving,setSaving]=useState(false)
  const accept=useCallback((state:EditorState)=>{const snapshot=validateSnapshot(state.snapshot);current.current=snapshot;setData(snapshot);setEditorState(state)},[])
  const retry=useCallback(()=>{
    if(writing.current)return
    const requestVersion=++version.current
    const previous=current.current?.metadata.generated_at
    setLoading(!current.current);setRefreshing(!!current.current);setError('');setRefreshError('');setCheckMessage('');clearSnapshotCache()
    const checked=(snapshot:WorkbenchSnapshot)=>{setLastSnapshotCheck(Date.now());if(previous)setCheckMessage(snapshot.metadata.generated_at===previous?'已检查，暂无新快照':'已载入新快照')}
    const request=isDevelopmentEditor?editorRequest('state').then(state=>{if(version.current===requestVersion){accept(state);checked(state.snapshot)}}):loadSnapshot().then(snapshot=>{if(version.current===requestVersion){current.current=snapshot;setData(snapshot);checked(snapshot)}})
    request.catch(e=>{if(version.current!==requestVersion)return;const message=e instanceof Error?e.message:'数据加载失败';if(current.current)setRefreshError(message);else setError(message)}).finally(()=>{if(version.current===requestVersion){setLoading(false);setRefreshing(false)}})
  },[accept])
  const cancelRead=useCallback(()=>{version.current++},[])
  useEffect(()=>{retry();return cancelRead},[retry,cancelRead])
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>,due=0
    const schedule=()=>{due=Date.now()+SNAPSHOT_CHECK_INTERVAL;setNextSnapshotCheck(due);timer=setTimeout(()=>{if(document.visibilityState==='visible')retry();schedule()},SNAPSHOT_CHECK_INTERVAL)}
    const visible=()=>{if(document.visibilityState==='visible'&&Date.now()>=due){clearTimeout(timer);retry();schedule()}}
    schedule();document.addEventListener('visibilitychange',visible)
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',visible)}
  },[retry])
  const write=async(action:string,extra:Record<string,unknown>={})=>{
    if(!isDevelopmentEditor||!editorState||saving||writing.current)return false
    writing.current=true;version.current++;setRefreshing(false);setSaving(true);setEditError('')
    try{accept(await editorRequest(action,{revision:editorState.revision,...extra}));return true}
    catch(e){setEditError(e instanceof Error?e.message:'保存失败');return false}
    finally{writing.current=false;setSaving(false)}
  }
  const saveChange=(operation:EditOperation)=>write('change',{operation})
  const saveMapping=(mapping:Mapping)=>saveChange({kind:'mapping',id:mapping.task_id,values:{dataset_ids:mapping.datasets.map(d=>d.dataset_id)}})
  return <Context.Provider value={{data,loading,error,retry,refreshing,refreshError,checkMessage,lastSnapshotCheck,nextSnapshotCheck,editable:isDevelopmentEditor,editorState,editError,saving,saveChange,saveMapping,
    resetMappings:()=>write('discard',{kind:'mapping'}),discardDraft:()=>write('discard'),publishDraft:()=>write('publish')}}>{children}</Context.Provider>
}
export function useWorkbench(){return useContext(Context)}
export function DataState(){
  const {error,loading,retry}=useWorkbench()
  if(error)return <div role="alert" className="p-6 border border-red-300 bg-red-50 rounded-lg text-red-800"><p>{error}</p><button className="mt-3 underline" onClick={retry}>重试加载</button></div>
  if(loading)return <div role="status" aria-label="正在加载真实数据" className="space-y-5"><p className="text-sm text-gray-500">正在加载真实数据…</p><CardSkeleton/><TableSkeleton rows={6}/></div>
  return null
}
export function RefreshStatus(){
  const {data,refreshing,refreshError,retry,checkMessage,nextSnapshotCheck}=useWorkbench()
  const [localPreview,setLocalPreview]=useState(false)
  const detectPreview=useCallback(()=>setLocalPreview(['localhost','127.0.0.1','[::1]','::1'].includes(window.location.hostname)||/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(window.location.hostname)),[])
  useEffect(()=>{detectPreview()},[detectPreview])
  if(!data)return null
  const time=(value:string|number)=>new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})
  return <div data-testid="snapshot-refresh" className="relative space-y-1 text-xs text-gray-500">
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={retry} disabled={refreshing} className="btn-secondary">{refreshing?'正在检查…':refreshError?'重试检查':'检查快照更新'}</button>
      <details>
        <summary className="cursor-pointer py-3 hover:text-gray-900">更新详情</summary>
        <div className="popover absolute left-0 sm:left-auto sm:right-0 top-full z-20 w-80 max-w-[calc(100vw-2rem)] space-y-2 p-3 leading-5">
          <p className="tabular-nums">快照生成：{time(data.metadata.generated_at)}</p>
          <p className="tabular-nums" data-testid="next-snapshot-check">下次检查：{nextSnapshotCheck?time(nextSnapshotCheck):'正在安排'}（北京时间）</p>
          <p>每5分钟检查已有快照。{isDevelopmentEditor?'平台采集由本地服务执行。':localPreview?'本机平台自动采集未启用。':'平台采集由后台任务安排。'}</p>
        </div>
      </details>
    </div>
    <p aria-live="polite">{refreshError?'检查失败，保留当前数据':checkMessage}</p>
  </div>
}
