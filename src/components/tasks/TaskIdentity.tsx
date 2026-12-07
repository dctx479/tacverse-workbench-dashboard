'use client'
import type {Task} from '@/lib/types'
import {NameTags} from '@/components/shared/NameTags'
import {TaskOntologyTags} from './TaskOntologyTags'

export function TaskIdentity({task,onOpen,englishNames}:{task:Task;onOpen:()=>void;englishNames?:string[]}) {
  return <div className="min-w-0 space-y-2" data-testid="task-identity">
    <button onClick={event=>{event.stopPropagation();onOpen()}} className="text-left font-medium text-gray-900 hover:text-blue-700 [overflow-wrap:anywhere]">{task.name}</button>
    <NameTags names={englishNames||task.english_names||[]}/>
    {task.requirement_code&&<p className="text-xs text-gray-500">需求任务编号：{task.requirement_code}</p>}
    {task.completion_evidence&&<p className="text-xs text-gray-500">采集任务编号：{task.completion_evidence.code}</p>}
    {(task.scene_primary||task.scene_secondary)&&<p className="text-xs text-gray-500 [overflow-wrap:anywhere]">任务场景：{[task.scene_primary,task.scene_secondary].filter(Boolean).join(' / ')}</p>}
    <TaskOntologyTags task={task}/>
  </div>
}
