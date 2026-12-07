'use client'
import {useState} from 'react'
import {useWorkbench} from '@/lib/workbench'
import {getSourceName,getTaskStatusText} from '@/lib/utils'
import type {Task,TaskSource,TaskStatus,PriorityLevel} from '@/lib/types'
import {sourceFileName,sourceFileOptions} from '@/lib/source-files.mjs'
import {PHASE1_PLAN,taskTagValues} from '@/lib/phase1-planning.mjs'
import {TASK_COLLECTORS} from '@/lib/companies.mjs'

export function TaskForm({task,onClose}:{task:Task|null;onClose:()=>void}){
  const {data,saveChange,saving,editError}=useWorkbench()
  const [name,setName]=useState(task?.name||''),[status,setStatus]=useState<TaskStatus>(task?.status||'planned')
  const [sources,setSources]=useState<TaskSource[]>(task?.sources||['custom'])
  const [multiple,setMultiple]=useState(task?.allow_multiple_sources===true)
  const [primary,setPrimary]=useState(task?.scene_primary||''),[secondary,setSecondary]=useState(task?.scene_secondary||'')
  const [config,setConfig]=useState(task?.config||''),[notes,setNotes]=useState(task?.notes||''),[priority,setPriority]=useState(task?.priority||'')
  const [english,setEnglish]=useState(task?.english_names?.join('\n')||'')
  const [demands,setDemands]=useState((task?.demand_sources||[]).map(source=>({...source,file:sourceFileName(source.file)})))
  const [scene,setScene]=useState(task?.tags.scene_domain||''),[capabilities,setCapabilities]=useState(task?.tags.capability||[]),[objects,setObjects]=useState(task?.tags.object||[]),[custom,setCustom]=useState(task?.tags.custom.join('\n')||'')
  const [sceneDomains,setSceneDomains]=useState(task?taskTagValues(task,'scene'):[])
  const [difficulties,setDifficulties]=useState(task?.tags.core_difficulties||[]),[closure,setClosure]=useState(task?.tags.information_closure||[])
  const [taskTier,setTaskTier]=useState(task?.task_tier||'')
  const [closedLoop,setClosedLoop]=useState(task?.closed_loop||{signal:'',criterion:'',recovery:'',state_change:'',diversion:'',writeback:''})
  function changeCollector(source:TaskSource,checked:boolean) {
    if(!multiple||source==='unassigned') {
      setSources([source])
      return
    }
    setSources(current=>checked?[...current.filter(item=>item!=='unassigned'),source]:current.filter(item=>item!==source))
  }
  if(!data)return null
  const inputClass='border rounded-lg p-2 w-full bg-white'
  const fileOptions=[...new Set([...sourceFileOptions(data,task),...demands.map(source=>source.file).filter(Boolean)])]
  const bindFile=(index:number,file:string)=>setDemands(demands.map((source,i)=>i===index?{...source,file:sourceFileName(file),reference:'',url:''}:source))
  const save=async()=>{
    const names=english.split('\n').map(v=>v.trim()).filter(Boolean)
    const values={name,status,sources,allow_multiple_sources:multiple,scene_primary:primary,scene_secondary:secondary,config,notes,market_grade:priority?priority as PriorityLevel:null,task_tier:taskTier||null,...(JSON.stringify(closedLoop)!==JSON.stringify(task?.closed_loop||{signal:'',criterion:'',recovery:'',state_change:'',diversion:'',writeback:''})?{closed_loop:closedLoop}:{}),
      ...(JSON.stringify(names)!==JSON.stringify(task?.english_names||[])?{english_names:names}:{}),demand_sources:demands,
      tags:{scene_domain:scene,scene_domains:sceneDomains,capability:capabilities,object:objects,core_difficulties:difficulties,information_closure:closure,custom:custom.split('\n').map(v=>v.trim()).filter(Boolean)}}
    if(await saveChange({kind:task?'task':'create-task',id:task?.id,values}))onClose()
  }
  return <div className="fixed inset-0 bg-black/50 z-50 p-4 flex items-center justify-center"><form role="dialog" aria-modal="true" aria-label="编辑任务" onSubmit={e=>{e.preventDefault();void save()}} className="bg-white rounded-xl p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto space-y-4">
    <div className="flex justify-between items-center"><h2 className="font-bold text-xl">{task?'编辑任务':'新增规划任务'}</h2><button type="button" onClick={onClose}>关闭</button></div>
    <p className="text-sm text-gray-600">保存到本地草稿，确认变更后再写入正式展示数据。原始编号和来源记录保留。</p>
    <label className="block">任务名称<input aria-label="编辑任务名称" required value={name} onChange={e=>setName(e.target.value)} className={inputClass}/></label>
    <label className="block">关联英文数据名（每行一个，不带采集模式前缀）<textarea aria-label="编辑英文数据名" rows={3} value={english} onChange={e=>setEnglish(e.target.value)} placeholder="arrange-desk-items" className={inputClass}/></label>
    <p className="text-sm text-gray-600">现有存量由千觉机器人采集。其他公司的任务需使用独立英文名，不能通过同名认领千觉机器人的数据。</p>
    <p className="text-sm text-gray-600">需求来源未填写时默认使用采集方：{sources.map(getSourceName).join(' / ')}。填写需求方名称后优先采用填写值。</p>
    <label className="flex items-center gap-2"><input aria-label="允许本任务多来源" type="checkbox" checked={multiple} onChange={e=>{setMultiple(e.target.checked);if(!e.target.checked)setSources(sources.slice(0,1))}}/>允许本任务多来源（需明确确认）</label>
    <p className="text-sm text-gray-600">默认只允许一个采集方、一个需求来源；历史文件保留溯源。多来源许可保存后会进入变更预览。</p>
    <fieldset className="border rounded-lg p-3 space-y-3">
      <legend>需求来源（需求方与凭据文件）</legend>
      <p className="text-sm text-gray-600">绑定文件用于说明任务需求从哪里来。仅保存文件名，原路径与文件内容留在本机。</p>
      {demands.map((d,i)=><div key={i} className="border rounded p-3 space-y-2">
        <input aria-label={`需求方${i+1}`} placeholder="需求方名称，留空使用采集方" value={d.name} onChange={e=>setDemands(demands.map((v,n)=>n===i?{...v,name:e.target.value}:v))} className={inputClass}/>
        <label className="block text-sm">绑定已导入文件<select aria-label={`需求来源文件${i+1}`} value={d.file} onChange={e=>bindFile(i,e.target.value)} className={inputClass}><option value="">未绑定文件</option>{fileOptions.map(file=><option key={file} value={file}>{file}</option>)}</select></label>
        <label className="block text-sm">或选择本机文件<input aria-label={`选择本机需求文件${i+1}`} type="file" onChange={e=>{const file=e.target.files?.[0];if(file)bindFile(i,file.name);e.target.value=''}} className="block mt-1 max-w-full"/></label>
        {d.file&&<p className="text-sm text-blue-700 break-words" data-testid="bound-demand-file">已绑定：{d.file}</p>}
        <input aria-label={`需求文件位置说明${i+1}`} placeholder="工作表、任务编号或页码（可选）" value={d.reference} onChange={e=>setDemands(demands.map((v,n)=>n===i?{...v,reference:e.target.value}:v))} className={inputClass}/>
        <input aria-label={`需求来源说明${i+1}`} placeholder="来源说明或需求背景（可选）" value={d.description} onChange={e=>setDemands(demands.map((v,n)=>n===i?{...v,description:e.target.value}:v))} className={inputClass}/>
        <button type="button" className="text-red-700 text-sm" onClick={()=>setDemands(demands.filter((_,n)=>n!==i))}>移除这条需求来源</button>
      </div>)}
      <button type="button" disabled={!multiple&&demands.length>=1} onClick={()=>setDemands([...demands,{name:'',file:'',reference:'',description:'',url:''}])} className="border rounded px-3 py-2 disabled:opacity-40">添加需求来源</button>
    </fieldset>
    <div className="grid sm:grid-cols-2 gap-4"><label>任务状态<select aria-label="编辑任务状态" value={status} onChange={e=>setStatus(e.target.value as TaskStatus)} className={inputClass}>{(['planned','in_progress','completed','failed','merged'] as TaskStatus[]).map(s=><option key={s} value={s}>{getTaskStatusText(s)}</option>)}</select></label><label>市场等级<select aria-label="编辑优先级" value={priority} onChange={e=>setPriority(e.target.value)} className={inputClass}><option value="">未标注</option>{['S','A','B','C'].map(p=><option key={p}>{p}</option>)}</select></label></div>
    <fieldset><legend className="mb-2">数据采集方（{multiple?'已允许多选':'单选'}）</legend><div className="flex flex-wrap gap-4">{TASK_COLLECTORS.map(s=><label key={s} className="flex gap-2 items-center"><input type={multiple?'checkbox':'radio'} name="task-collector" checked={sources.includes(s)} onChange={e=>changeCollector(s,e.target.checked)}/>{getSourceName(s)}</label>)}</div></fieldset>
    <div className="grid sm:grid-cols-2 gap-4"><label>业务主场景<input aria-label="编辑主场景" value={primary} onChange={e=>setPrimary(e.target.value)} className={inputClass}/></label><label>业务次场景<input aria-label="编辑次场景" value={secondary} onChange={e=>setSecondary(e.target.value)} className={inputClass}/></label></div>
    <label className="block">采集配置说明<input aria-label="编辑配置" value={config} onChange={e=>setConfig(e.target.value)} className={inputClass}/></label>
    <label className="block">本体场景域（可多选）<select multiple aria-label="编辑场景域" value={sceneDomains} onChange={e=>{const values=Array.from(e.target.selectedOptions,option=>option.value);setSceneDomains(values);setScene(values[0]||'')}} className={`${inputClass} h-32`}>{data.taxonomy.dimensions.scenes.domains.map(s=><option key={s.id}>{s.name}</option>)}</select></label>
    <label className="block">任务等级<select aria-label="编辑任务等级" value={taskTier} onChange={e=>setTaskTier(e.target.value)} className={inputClass}><option value="">未评估</option>{PHASE1_PLAN.task_tiers.map(tier=><option key={tier}>{tier}</option>)}</select></label>
    <p className="text-xs text-gray-500">市场等级 S/A/B/C 与任务等级分开记录。规划组合等级为三轴市场等级取最低值，仅供规划参考。</p>
    <div className="grid sm:grid-cols-2 gap-4"><label>任务族（可多选）<select multiple aria-label="编辑任务族" value={capabilities} onChange={e=>setCapabilities(Array.from(e.target.selectedOptions,o=>o.value))} className={`${inputClass} h-36`}>{data.taxonomy.dimensions.capabilities.families.map(c=><option key={c.id}>{c.name}</option>)}</select></label><label>操作物体（可多选）<select multiple aria-label="编辑操作物体" value={objects} onChange={e=>setObjects(Array.from(e.target.selectedOptions,o=>o.value))} className={`${inputClass} h-36`}>{data.taxonomy.dimensions.objects.categories.map(o=><option key={o.id}>{o.name}</option>)}</select></label></div>
    <label className="block">补充标签（每行一个）<textarea aria-label="编辑补充标签" value={custom} onChange={e=>setCustom(e.target.value)} className={inputClass} rows={3}/></label>
    <div className="grid sm:grid-cols-2 gap-4"><label>核心难点<select multiple aria-label="编辑核心难点" value={difficulties} onChange={e=>setDifficulties(Array.from(e.target.selectedOptions,option=>option.value))} className={`${inputClass} h-36`}>{PHASE1_PLAN.difficulties.map(value=><option key={value}>{value}</option>)}</select></label><label>信息闭环<select multiple aria-label="编辑信息闭环" value={closure} onChange={e=>setClosure(Array.from(e.target.selectedOptions,option=>option.value))} className={`${inputClass} h-36`}>{PHASE1_PLAN.information_closures.map(value=><option key={value}>{value}</option>)}</select></label></div>
    <label className="block">任务备注<textarea aria-label="编辑任务备注" value={notes} onChange={e=>setNotes(e.target.value)} className={inputClass} rows={4}/></label>
    <details className="border rounded p-3"><summary className="cursor-pointer">闭环采集与验收协议</summary><p className="text-xs text-gray-500 my-3">信息闭环标签是索引；以下内容记录具体判定与恢复要求。留空表示待补，不自动以任务完成代替验收。</p><div className="grid sm:grid-cols-2 gap-3">{([{key:'signal',label:'判定信号（看什么、摸什么）'},{key:'criterion',label:'成功判据（阈值或状态）'},{key:'recovery',label:'失败恢复动作'},{key:'state_change',label:'操作后状态变化'},{key:'diversion',label:'结果分流规则'},{key:'writeback',label:'系统回写要求'}] as const).map(({key,label})=><label key={key} className="text-sm">{label}<textarea aria-label={`编辑闭环${key}`} rows={2} value={closedLoop[key]} onChange={event=>setClosedLoop({...closedLoop,[key]:event.target.value})} className={inputClass}/></label>)}</div></details>
    {editError&&<p role="alert" className="text-red-700">{editError}</p>}
    {!multiple&&demands.length>1&&<p role="alert" className="text-red-700">未允许多来源，请只保留一个需求来源。</p>}
    <div className="flex justify-end gap-3"><button type="button" onClick={onClose} className="border rounded px-4 py-2">取消</button><button disabled={saving||!name.trim()||!sources.length||(!multiple&&demands.length>1)} className="bg-blue-700 text-white rounded px-4 py-2 disabled:opacity-40">{saving?'保存中…':'保存任务草稿'}</button></div>
  </form></div>
}
