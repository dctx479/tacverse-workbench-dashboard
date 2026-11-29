'use client'
export interface FilterChip {key:string;label:string;onRemove:()=>void}
export function ActiveFilters({chips,onReset}:{chips:FilterChip[];onReset:()=>void}) {
  if(!chips.length)return null
  return <div aria-label="已选筛选条件" className="flex flex-wrap items-center gap-2 pt-3">
    {chips.map(chip=><button key={chip.key} aria-label={`移除筛选：${chip.label}`} onClick={chip.onRemove} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-xs text-gray-700"><span className="break-words">{chip.label}</span><span aria-hidden="true">×</span></button>)}
    <button onClick={onReset} className="text-sm text-blue-700 px-2 py-1.5 hover:underline">清除所有筛选</button>
  </div>
}
