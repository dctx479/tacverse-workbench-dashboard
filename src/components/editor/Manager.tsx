'use client'
import {useState} from 'react'
import Link from '@/components/shared/StaticLink'
import {useWorkbench,DataState} from '@/lib/workbench'
import {TaskForm} from './TaskForm'
import {DatasetForm} from './DatasetForm'
import {getSourceName,getTaskStatusText} from '@/lib/utils'
import type {Task,Dataset} from '@/lib/types'
import {resolveDemandSources} from '@/lib/data-domain.mjs'

const labels:Record<string,string>={name:'名称',status:'状态',sources:'采集方',scene_primary:'主场景',scene_secondary:'次场景',config:'配置',notes:'备注',priority:'市场等级',market_grade:'市场等级',task_tier:'任务等级',tags:'标签',dataset_ids:'关联数据',english_names:'英文数据名',demand_sources:'需求来源',allow_multiple_sources:'多来源许可'}
function display(value:unknown){return value===null||value===''?'未填写':typeof value==='object'?JSON.stringify(value,null,2):String(value)}
export default function Manager(){
  const {data,error,loading,editorState,saving,publishDraft,discardDraft,editError}=useWorkbench()
  const [tab,setTab]=useState<'tasks'|'datasets'|'review'>('tasks'),[query,setQuery]=useState(''),[page,setPage]=useState(0)
  const [task,setTask]=useState<Task|null>(null),[taskOpen,setTaskOpen]=useState(false),[dataset,setDataset]=useState<Dataset|null>(null),[confirm,setConfirm]=useState<'publish'|'discard'|null>(null),[notice,setNotice]=useState('')
  if(!data||error||loading)return <div className="p-6"><DataState/></div>
  const rows=tab==='tasks'?data.tasks.filter(t=>[t.name,t.code,...t.aliases,...(t.english_names||[]),...resolveDemandSources(t).flatMap(s=>[s.name,s.file,s.description])].join(' ').toLowerCase().includes(query.toLowerCase())):data.datasets.filter(d=>`${d.name} ${d.repo_id}`.toLowerCase().includes(query.toLowerCase()))
  const pages=Math.ceil(rows.length/20),current=Math.min(page,Math.max(0,pages-1))
  return <div className="p-4 md:p-6 space-y-5">
    <div><h1 className="text-3xl font-bold">本地管理面板</h1><p className="mt-2 text-gray-600">直接编辑并保存草稿，检查变更后写入展示数据，再通过 Git 提交和合并。</p></div>
    <div className="flex flex-wrap gap-2">{([['tasks','任务编辑'],['datasets','数据备注'],['review',`变更预览 (${editorState?.draft_count||0})`]] as const).map(([key,label])=><button key={key} onClick={()=>{setTab(key);setQuery('');setPage(0)}} className={`border rounded-lg px-4 py-2 ${tab===key?'bg-blue-50 text-blue-800 border-blue-300':'bg-white'}`}>{label}</button>)}<Link href="/mappings" className="border rounded-lg px-4 py-2">编辑任务与数据关联</Link></div>
    {notice&&<p role="status" className="bg-green-50 border border-green-200 rounded-lg p-3">{notice}</p>}
    {editorState?.stale&&<p role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3">正式展示数据已更新，草稿引用的版本过期。请查看源数据并丢弃旧草稿后重新编辑。</p>}
    {tab==='review'?<>
      <div className="bg-white border rounded-xl p-5 space-y-3"><h2 className="font-semibold text-lg">检查本地草稿</h2><p className="text-sm text-gray-600">保存草稿不会修改正式展示数据。确认后写入版本化编辑文件与展示快照；自动备份旧文件，不自动提交或推送 Git。</p><div className="flex flex-wrap gap-3"><button onClick={()=>setConfirm('publish')} disabled={saving||!editorState?.draft_count||editorState.stale} className="bg-blue-700 text-white rounded px-4 py-2 disabled:opacity-40">确认并写入展示数据</button><button onClick={()=>setConfirm('discard')} disabled={saving||!editorState?.draft_count} className="border rounded px-4 py-2 disabled:opacity-40">丢弃全部草稿</button></div></div>
      {!editorState?.changes.length?<p className="bg-white border rounded-xl p-8 text-gray-500">{editorState?.stale?'旧草稿未应用，请丢弃后重新编辑。':'没有待确认的变更'}</p>:<div className="space-y-3">{editorState.changes.map((change,i)=><section key={`${change.id}-${change.field}-${i}`} className="bg-white border rounded-xl p-4"><h3 className="font-semibold">{change.name} · {labels[change.field]||change.field}</h3><div className="grid md:grid-cols-2 gap-3 mt-3 text-sm"><div className="bg-red-50 rounded p-3"><p className="font-semibold mb-2">原值</p><pre className="whitespace-pre-wrap break-all max-h-48 overflow-y-auto">{display(change.before)}</pre></div><div className="bg-green-50 rounded p-3"><p className="font-semibold mb-2">草稿值</p><pre className="whitespace-pre-wrap break-all max-h-48 overflow-y-auto">{display(change.after)}</pre></div></div></section>)}</div>}
    </>:<>
      <div className="flex gap-3"><input aria-label="搜索管理记录" placeholder={tab==='tasks'?'搜索任务名称、内部编号…':'搜索数据名称或仓库…'} value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} className="border rounded-lg p-3 flex-1 min-w-0"/>{tab==='tasks'&&<button disabled={editorState?.stale} onClick={()=>{setTask(null);setTaskOpen(true)}} className="bg-blue-700 text-white rounded-lg px-4 py-2 disabled:opacity-40">新增任务</button>}</div>
      <p>当前 {rows.length} 条</p><div className="bg-white border rounded-xl divide-y">{rows.slice(current*20,current*20+20).map(row=><div key={row.id} className="p-4 flex gap-4 justify-between items-center"><div className="min-w-0"><h2 className="font-semibold">{row.name}</h2><p className="text-sm text-gray-500 break-all">{'sources' in row?`${row.sources.map(getSourceName).join(' / ')} · ${getTaskStatusText(row.status)}`:row.repo_id}</p></div><button disabled={editorState?.stale||saving} className="border rounded px-4 py-2 whitespace-nowrap disabled:opacity-40" onClick={()=>{if('sources' in row){setTask(row);setTaskOpen(true)}else setDataset(row)}}>{tab==='tasks'?'编辑任务':'编辑备注'}</button></div>)}{!rows.length&&<p className="p-8 text-gray-500">没有匹配的记录</p>}</div>
      {pages>1&&<div className="flex items-center gap-4"><button disabled={current===0} onClick={()=>setPage(current-1)} className="border rounded px-3 py-2 disabled:opacity-40">上一页</button><span>第 {current+1} / {pages} 页</span><button disabled={current+1>=pages} onClick={()=>setPage(current+1)} className="border rounded px-3 py-2 disabled:opacity-40">下一页</button></div>}
    </>}
    {taskOpen&&<TaskForm key={task?.id||'new'} task={task} onClose={()=>setTaskOpen(false)}/>} {dataset&&<DatasetForm key={dataset.id} dataset={dataset} onClose={()=>setDataset(null)}/>}
    {confirm&&<div className="fixed inset-0 bg-black/50 z-50 p-4 flex items-center justify-center"><section role="dialog" aria-modal="true" aria-label="确认草稿操作" className="bg-white rounded-xl p-6 max-w-xl w-full space-y-4"><h2 className="font-bold text-xl">{confirm==='publish'?'确认写入展示数据':'丢弃全部未确认编辑'}</h2><p>{confirm==='publish'?'确认这些变更无误后，将写入本地正式展示快照。后续提交并合并到正式分支即可发布只读版本。':'所有尚未确认的任务、备注与关联修改将丢弃；已确认展示数据保留。'}</p>{editError&&<p role="alert" className="text-red-700">{editError}</p>}<div className="flex justify-end gap-3"><button disabled={saving} onClick={()=>setConfirm(null)} className="border rounded px-4 py-2">取消</button><button disabled={saving} onClick={async()=>{const action=confirm;const ok=await(action==='publish'?publishDraft():discardDraft());if(ok){setConfirm(null);setNotice(action==='publish'?'已写入展示数据与编辑文件，可检查 Git 变更后提交。':'未确认草稿已丢弃。')}}} className="bg-blue-700 text-white rounded px-4 py-2 disabled:opacity-40">{saving?'处理中…':confirm==='publish'?'确认写入':'确认丢弃'}</button></div></section></div>}
  </div>
}
