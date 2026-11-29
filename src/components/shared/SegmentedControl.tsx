'use client'
import type {ReactNode} from 'react'

export function SegmentedControl<T extends string>({label,items,value,onChange}:{label:string;items:readonly {value:T;label:ReactNode}[];value:T;onChange:(value:T)=>void}) {
  return <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-gray-100 p-1">
    {items.map(item=><button key={item.value} onClick={()=>onChange(item.value)} aria-pressed={value===item.value} className={`min-h-10 rounded-lg border px-3 py-2 text-sm ${value===item.value?'border-gray-200 bg-white font-medium text-blue-800':'border-transparent text-gray-600 hover:bg-gray-200'}`}>{item.label}</button>)}
  </div>
}
