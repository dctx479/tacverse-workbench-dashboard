'use client'
import {useState} from 'react'
import {useWorkbench} from '@/lib/workbench'
import type {Dataset} from '@/lib/types'
export function DatasetForm({dataset,onClose}:{dataset:Dataset;onClose:()=>void}){
  const {saveChange,saving,editError}=useWorkbench()
  const [name,setName]=useState(dataset.name),[notes,setNotes]=useState(dataset.notes||''),[custom,setCustom]=useState(dataset.tags.custom.join('\n'))
  return <div className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center"><form role="dialog" aria-modal="true" aria-label="编辑数据备注" className="bg-white rounded-xl p-6 max-w-xl w-full space-y-4" onSubmit={async e=>{e.preventDefault();if(await saveChange({kind:'dataset',id:dataset.id,values:{name,notes,tags:{custom:custom.split('\n').map(v=>v.trim()).filter(Boolean)}}}))onClose()}}>
    <h2 className="font-bold text-xl">编辑数据备注</h2><p className="text-sm text-gray-600 break-all">{dataset.repo_id}</p><p className="text-sm text-gray-600">平台身份、统计和原始来源来自导入文件；任务关联可在关联页面调整。</p>
    <label className="block">显示名称<input aria-label="编辑数据名称" className="border rounded p-2 w-full" value={name} required onChange={e=>setName(e.target.value)}/></label>
    <label className="block">补充标签（每行一个）<textarea aria-label="编辑数据标签" className="border rounded p-2 w-full" value={custom} onChange={e=>setCustom(e.target.value)} rows={3}/></label>
    <label className="block">管理备注<textarea aria-label="编辑数据备注" className="border rounded p-2 w-full" value={notes} onChange={e=>setNotes(e.target.value)} rows={5}/></label>
    {editError&&<p role="alert" className="text-red-700">{editError}</p>}
    <div className="flex justify-end gap-3"><button type="button" onClick={onClose} className="border rounded px-4 py-2">取消</button><button disabled={saving||!name.trim()} className="bg-blue-700 text-white rounded px-4 py-2 disabled:opacity-40">保存数据草稿</button></div>
  </form></div>
}
