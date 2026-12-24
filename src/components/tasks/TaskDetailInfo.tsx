import {Clock,FileText,type LucideIcon} from 'lucide-react'
import type {Task} from '@/lib/types'
import {cn} from '@/lib/utils'
import {taskTagValues} from '@/lib/phase1-planning.mjs'
export function TaskDetailInfo({task}:{task:Task}) {
  return <>
    <section><h3 className="text-lg font-semibold mb-3">基本信息</h3><div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {task.requirement_code&&<InfoItem icon={FileText} label="需求任务编号" value={task.requirement_code}/>}
      {!!task.subtask_english_names?.length&&<InfoItem icon={FileText} label="细分子任务英文名" value={task.subtask_english_names?.join('\n')||''}/>}
      <InfoItem icon={FileText} label="场景" value={[task.scene_primary,task.scene_secondary].filter(Boolean).join(' / ')}/>
      <InfoItem icon={FileText} label="配置" value={task.config}/>
      {task.duration.value!==null&&<InfoItem icon={Clock} label="时长" value={`${task.duration.value} ${task.duration.unit}`}/>}
      {task.quantity.value!==null&&<InfoItem icon={FileText} label="数量" value={`${task.quantity.value} ${task.quantity.unit}`}/>}
      {task.workflow_bucket&&<InfoItem icon={FileText} label="工作流" value={task.workflow_bucket}/>}
    </div></section>
    <section aria-label="闭环验收协议"><h3 className="text-lg font-semibold mb-3">闭环采集与验收</h3><p className="text-sm text-gray-600 mb-3">信息闭环标签不等于验收记录；采集完成状态与信号、判据、恢复要求分别核对。</p><div className="grid sm:grid-cols-2 gap-3 text-sm">{([{key:'signal',label:'判定信号'},{key:'criterion',label:'成功判据'},{key:'recovery',label:'失败恢复'},{key:'state_change',label:'操作后状态'},{key:'diversion',label:'结果分流'},{key:'writeback',label:'系统回写'}] as const).map(({key,label})=><div key={key}><p className="text-xs text-gray-500">{label}</p><p className="mt-1 whitespace-pre-wrap">{task.closed_loop?.[key]||'待补充／待明确适用'}</p></div>)}</div></section>
    {task.completion_review&&<CompletionReview review={task.completion_review}/>}
    {task.completion_evidence&&<section aria-label="每日任务映射">
      <h3 className="text-lg font-semibold mb-3">每日任务映射 · {task.completion_evidence.code}</h3>
      <p className="text-sm text-gray-600">{task.completion_evidence.file} / {task.completion_evidence.sheet}{task.status==='completed'?' · 采集数据量待补充':''}</p>
      <details className="mt-2 text-sm"><summary className="cursor-pointer">查看每日映射依据（{task.completion_evidence.records.length} 条）</summary><ul className="mt-2 space-y-2">{task.completion_evidence.records.map(record=><li key={record.row} className="border-l-2 pl-3"><p>{record.date} · 第 {record.row} 行 · {record.mapping_name}</p>{record.note&&<p className="text-xs text-gray-500">{record.note}</p>}</li>)}</ul></details>
    </section>}
    <section><h3 className="text-lg font-semibold mb-3">本体标签</h3><div className="space-y-3">
      <TagGroup label="场景域" tags={taskTagValues(task,'scene')} color="bg-gray-100 text-gray-700"/>
      <TagGroup label="任务族" tags={task.tags.capability} color="bg-gray-100 text-gray-700"/>
      <TagGroup label="操作物体" tags={task.tags.object} color="bg-gray-100 text-gray-700"/>
      <TagGroup label="核心难点" tags={task.tags.core_difficulties||[]} color="bg-gray-100 text-gray-700"/>
      <TagGroup label="信息闭环" tags={task.tags.information_closure||[]} color="bg-gray-100 text-gray-700"/>
      {!task.tags.information_closure?.length&&<p className="text-xs text-gray-500">信息闭环：未标注／未明确适用，采集完成不等于已满足闭环要求。</p>}
      <div className="grid sm:grid-cols-3 gap-3 text-sm"><div><p className="text-xs text-gray-500">市场等级（人工）</p><p>{task.market_grade||'未评估'}</p></div><div><p className="text-xs text-gray-500">任务等级</p><p>{task.task_tier||'未评估'}</p></div><div><p className="text-xs text-gray-500">规划组合等级（推算）</p><p>{task.planning_market_grade||'标签不完整'}</p></div></div>
      <TagGroup label="自定义" tags={task.tags.custom} color="bg-gray-100 text-gray-700"/>
    </div></section>
  </>
}
function CompletionReview({review}:{review:NonNullable<Task['completion_review']>}) {
  const verifiedDates=[...new Set(review.records.flatMap(record=>record.verified_dates))].sort()
  return <section aria-label="采集状态校对" className="space-y-2 text-sm">
    <h3 className="text-lg font-semibold">采集状态校对 · {review.code}</h3>
    {review.note&&<p>{review.note}</p>}
    {!!verifiedDates.length&&<p>已核实采集日 {verifiedDates.join('、')}</p>}
    <details>
      <summary className="cursor-pointer">查看逐条核验（{review.records.length} 条）</summary>
      <ul className="mt-2 space-y-2">{review.records.map(record=><li key={record.row} className="border-l-2 pl-3">
        <p>第 {record.row} 行 · {record.finding} · {record.level}</p>
        <p className="text-gray-600">{record.assessment}</p>
        {record.registered_date&&<p className="text-gray-600">登记日 {record.registered_date}{record.task_name&&` · ${record.task_name}`}</p>}
        {!!record.actual_codes.length&&<p className="text-gray-600">校对表列出的任务 {record.actual_codes.join('、')}{record.actual_dates.length>0&&` · ${record.actual_dates.join('、')}`}</p>}
      </li>)}</ul>
    </details>
  </section>
}
function InfoItem({icon:Icon,label,value}:{icon:LucideIcon;label:string;value:string}) {
  return <div className="flex items-start gap-3"><Icon aria-hidden="true" className="w-5 h-5 text-gray-400 mt-0.5 shrink-0"/><div className="min-w-0"><p className="text-xs text-gray-500 mb-0.5">{label}</p><p className="text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{value||'未标注'}</p></div></div>
}
function TagGroup({label,tags,color}:{label:string;tags:string[];color:string}) {
  if(!tags.length)return null
  return <div><p className="text-xs text-gray-500 mb-2">{label}</p><div className="flex flex-wrap gap-2">{tags.map(tag=><span key={tag} className={cn('px-2 py-1 text-xs rounded',color)}>{tag}</span>)}</div></div>
}
