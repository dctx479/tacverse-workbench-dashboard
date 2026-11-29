'use client'
import {useState} from 'react'
/** Wrapping text plus an explicit expansion works on touch screens and keyboards. */
export function NameTags({names,limit=3}:{names:string[];limit?:number}) {
  const [expanded,setExpanded]=useState(false)
  if(!names.length)return <span className="text-xs text-gray-500">英文数据名未关联</span>
  return <div className="flex min-w-0 flex-wrap gap-1">
    {(expanded?names:names.slice(0,limit)).map(name=><span key={name} className="data-tag font-mono">{name}</span>)}
    {names.length>limit&&<button onClick={event=>{event.stopPropagation();setExpanded(!expanded)}} aria-expanded={expanded} className="text-xs text-blue-700 px-1 py-1 hover:underline">{expanded?'收起':`展开其余 ${names.length-limit} 个名称`}</button>}
  </div>
}
