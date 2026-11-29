'use client'
import {useState} from 'react'
export function FilterChoiceGroup<T extends string>({label,options,selected,onChange,labels,searchable=false}:{label:string;options:T[];selected:T[];onChange:(values:T[])=>void;labels?:Record<T,string>;searchable?:boolean}) {
  const [query,setQuery]=useState('')
  if(!options.length)return null
  const filtered=options.filter(value=>(labels?.[value]||value).toLowerCase().includes(query.toLowerCase()))
  return <fieldset className="space-y-2"><legend className="text-sm font-medium text-gray-700">{label}</legend>
    {searchable&&<input type="search" aria-label={`搜索${label}选项`} value={query} onChange={event=>setQuery(event.target.value)} placeholder={`查找${label}…`} className="w-full border rounded-lg px-3 py-2 text-sm"/>}
    <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">{filtered.map(value=><button key={value} aria-pressed={selected.includes(value)} onClick={()=>onChange(selected.includes(value)?selected.filter(item=>item!==value):[...selected,value])} className={`rounded-lg border px-3 py-2 text-sm ${selected.includes(value)?'bg-blue-50 border-blue-200 text-blue-800':'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{labels?.[value]||value}</button>)}</div>
    {!filtered.length&&<p className="text-xs text-gray-500">没有匹配的选项</p>}
  </fieldset>
}
