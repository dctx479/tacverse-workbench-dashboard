'use client'
import {useState} from 'react'
import type {Task} from '@/lib/types'
import {taskTagValues} from '@/lib/phase1-planning.mjs'

export function TaskOntologyTags({task,limit=2}:{task:Task;limit?:number}) {
  const [expanded,setExpanded]=useState(false)
  const groups=[
    {label:'场景域',values:taskTagValues(task,'scene')},
    {label:'任务族',values:task.tags.capability},
    {label:'操作物体',values:task.tags.object},
  ]
  const remaining=groups.reduce((sum,group)=>sum+Math.max(0,group.values.length-limit),0)
  return <div aria-label="本体标签" className="space-y-1" data-testid="task-ontology-tags">
    {groups.map(group=><div key={group.label} className="flex items-start gap-2 text-xs leading-5"><span className="w-12 shrink-0 py-1 text-gray-500">{group.label}</span><div className="flex min-w-0 flex-wrap gap-1">{group.values.length?(expanded?group.values:group.values.slice(0,limit)).map(value=><span key={value} className="data-tag">{value}</span>):<span className="py-1 text-gray-500">未标注</span>}</div></div>)}
    {remaining>0&&<button onClick={event=>{event.stopPropagation();setExpanded(!expanded)}} aria-expanded={expanded} className="text-xs text-blue-700 hover:underline">{expanded?'收起本体标签':`展开其余 ${remaining} 个本体标签`}</button>}
  </div>
}
