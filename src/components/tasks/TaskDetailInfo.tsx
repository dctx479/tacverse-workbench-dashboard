import {Clock,FileText,type LucideIcon} from 'lucide-react'
import type {Task} from '@/lib/types'
import {cn} from '@/lib/utils'
export function TaskDetailInfo({task}:{task:Task}) {
  return <>
    <section><h3 className="text-lg font-semibold mb-3">基本信息</h3><div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <InfoItem icon={FileText} label="场景" value={`${task.scene_primary} / ${task.scene_secondary}`}/>
      <InfoItem icon={FileText} label="配置" value={task.config}/>
      {task.duration.value!==null&&<InfoItem icon={Clock} label="时长" value={`${task.duration.value} ${task.duration.unit}`}/>}
      {task.quantity.value!==null&&<InfoItem icon={FileText} label="数量" value={`${task.quantity.value} ${task.quantity.unit}`}/>}
      {task.workflow_bucket&&<InfoItem icon={FileText} label="工作流" value={task.workflow_bucket}/>}
    </div></section>
    <section><h3 className="text-lg font-semibold mb-3">本体标签</h3><div className="space-y-3">
      {task.tags.scene_domain&&<TagGroup label="场景域" tags={[task.tags.scene_domain]} color="bg-gray-100 text-gray-700"/>}
      <TagGroup label="任务族" tags={task.tags.capability} color="bg-gray-100 text-gray-700"/>
      <TagGroup label="操作物体" tags={task.tags.object} color="bg-gray-100 text-gray-700"/>
      <TagGroup label="自定义" tags={task.tags.custom} color="bg-gray-100 text-gray-700"/>
    </div></section>
  </>
}
function InfoItem({icon:Icon,label,value}:{icon:LucideIcon;label:string;value:string}) {
  return <div className="flex items-start gap-3"><Icon aria-hidden="true" className="w-5 h-5 text-gray-400 mt-0.5 shrink-0"/><div className="min-w-0"><p className="text-xs text-gray-500 mb-0.5">{label}</p><p className="text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{value||'未标注'}</p></div></div>
}
function TagGroup({label,tags,color}:{label:string;tags:string[];color:string}) {
  if(!tags.length)return null
  return <div><p className="text-xs text-gray-500 mb-2">{label}</p><div className="flex flex-wrap gap-2">{tags.map(tag=><span key={tag} className={cn('px-2 py-1 text-xs rounded',color)}>{tag}</span>)}</div></div>
}
