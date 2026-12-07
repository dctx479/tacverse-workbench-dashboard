'use client'
import {useState,useEffect,type ReactNode} from 'react'
import {Search,Filter} from 'lucide-react'
import {ActiveFilters,type FilterChip} from '@/components/shared/ActiveFilters'
import {useMediaQuery} from '@/hooks/useMediaQuery'
import {useDialogFocus} from '@/hooks/useDialogFocus'
import {FilterChoiceGroup} from './FilterChoiceGroup'
import type {TaskSource,TaskStatus} from '@/lib/types'
import {COMPANY_NAMES} from '@/lib/companies.mjs'
const sourceLabels={...COMPANY_NAMES,inventory:'库存'}
const statusLabels:Record<TaskStatus,string>={planned:'计划中',in_progress:'进行中',completed:'已完成',merged:'已合并',failed:'失败'}
interface TaskFiltersProps {
  filters:{sources:TaskSource[];requesters:string[];statuses:TaskStatus[];scenes:string[];tags:string[];requirementCodes:string[];configurations:string[];capabilities:string[];objects:string[]}
  selectedSources:TaskSource[];selectedRequesters:string[];selectedStatuses:TaskStatus[];selectedScenes:string[];selectedTags:string[];searchQuery:string
  selectedRequirementCodes:string[];selectedConfigurations:string[];selectedCapabilities:string[];selectedObjects:string[]
  onSourcesChange:(values:TaskSource[])=>void;onStatusesChange:(values:TaskStatus[])=>void
  onRequestersChange:(values:string[])=>void
  onRequirementCodesChange:(values:string[])=>void;onConfigurationsChange:(values:string[])=>void;onCapabilitiesChange:(values:string[])=>void;onObjectsChange:(values:string[])=>void
  onScenesChange:(values:string[])=>void;onTagsChange:(values:string[])=>void
  onSearchChange:(value:string)=>void;onReset:()=>void;children?:ReactNode;extraChips?:FilterChip[]
}
export function TaskFilters({filters,selectedSources,selectedRequesters,selectedStatuses,selectedScenes,selectedTags,selectedRequirementCodes,selectedConfigurations,selectedCapabilities,selectedObjects,searchQuery,onSourcesChange,onRequestersChange,onStatusesChange,onScenesChange,onTagsChange,onRequirementCodesChange,onConfigurationsChange,onCapabilitiesChange,onObjectsChange,onSearchChange,onReset,children,extraChips=[]}:TaskFiltersProps) {
  const [showFilters,setShowFilters]=useState(false)
  const mobile=useMediaQuery('(max-width: 767px)')
  const dialogRef=useDialogFocus(mobile&&showFilters)
  useEffect(()=>{if(!showFilters)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setShowFilters(false)};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close)},[showFilters])
  const chips:FilterChip[]=[
    ...selectedSources.map(value=>({key:'source-'+value,label:'采集方：'+sourceLabels[value],onRemove:()=>onSourcesChange(selectedSources.filter(item=>item!==value))})),
    ...selectedRequesters.map(value=>({key:'requester-'+value,label:'需求方：'+value,onRemove:()=>onRequestersChange(selectedRequesters.filter(item=>item!==value))})),
    ...selectedStatuses.map(value=>({key:'status-'+value,label:'状态：'+statusLabels[value],onRemove:()=>onStatusesChange(selectedStatuses.filter(item=>item!==value))})),
    ...selectedScenes.map(value=>({key:'scene-'+value,label:'场景：'+value,onRemove:()=>onScenesChange(selectedScenes.filter(item=>item!==value))})),
    ...selectedTags.map(value=>({key:'tag-'+value,label:'标签：'+value,onRemove:()=>onTagsChange(selectedTags.filter(item=>item!==value))})),
    ...selectedRequirementCodes.map(value=>({key:'requirement-'+value,label:'需求编号：'+value,onRemove:()=>onRequirementCodesChange(selectedRequirementCodes.filter(item=>item!==value))})),
    ...selectedConfigurations.map(value=>({key:'configuration-'+value,label:'采集配置：'+value,onRemove:()=>onConfigurationsChange(selectedConfigurations.filter(item=>item!==value))})),
    ...selectedCapabilities.map(value=>({key:'capability-'+value,label:'任务族：'+value,onRemove:()=>onCapabilitiesChange(selectedCapabilities.filter(item=>item!==value))})),
    ...selectedObjects.map(value=>({key:'object-'+value,label:'操作物体：'+value,onRemove:()=>onObjectsChange(selectedObjects.filter(item=>item!==value))})),
    ...(searchQuery?[{key:'query',label:'搜索：'+searchQuery,onRemove:()=>onSearchChange('')}]:[]),...extraChips,
  ]
  const partyFilters=<div className="grid gap-3 xl:grid-cols-2">
    <FilterChoiceGroup label="采集方" options={filters.sources} selected={selectedSources} onChange={onSourcesChange} labels={sourceLabels}/>
    <FilterChoiceGroup label="需求方" options={filters.requesters} selected={selectedRequesters} onChange={onRequestersChange}/>
  </div>
  const additionalFields=<div className="rounded-lg border border-gray-200 p-3 md:col-span-2">
    <h3 className="mb-3 text-sm font-medium">任务编号、配置与本体字段</h3>
    <div className="grid gap-5 md:grid-cols-2">
      <FilterChoiceGroup label="需求任务编号" options={filters.requirementCodes} selected={selectedRequirementCodes} onChange={onRequirementCodesChange} searchable/>
      <FilterChoiceGroup label="采集配置" options={filters.configurations} selected={selectedConfigurations} onChange={onConfigurationsChange} searchable/>
      <FilterChoiceGroup label="任务族" options={filters.capabilities} selected={selectedCapabilities} onChange={onCapabilitiesChange} searchable/>
      <FilterChoiceGroup label="操作物体" options={filters.objects} selected={selectedObjects} onChange={onObjectsChange} searchable/>
    </div>
  </div>
  return <div className="surface p-4">
    <div className="flex gap-3"><div className="flex-1 min-w-0 relative"><Search strokeWidth={1.5} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500"/><input type="search" aria-label="搜索任务" placeholder="搜索任务、英文名或标签" value={searchQuery} onChange={event=>onSearchChange(event.target.value)} className="control w-full pl-10"/></div><button aria-label="筛选" aria-expanded={showFilters} aria-controls="task-advanced-filters" onClick={()=>setShowFilters(!showFilters)} className="btn-secondary flex gap-2 items-center"><Filter strokeWidth={1.5} aria-hidden="true" className="w-4 h-4"/>筛选{chips.length>0&&<span className="text-xs text-gray-500 tabular-nums">{chips.length}</span>}</button></div>
    {!mobile&&<div className="mt-3 space-y-3">{partyFilters}{children}</div>}
    <ActiveFilters chips={chips} onReset={onReset}/>
    {showFilters&&<>
      {mobile&&<div onClick={()=>setShowFilters(false)} className="fixed inset-0 z-40 bg-black/40"/>}
      <section id="task-advanced-filters" ref={dialogRef} tabIndex={-1} role={mobile?'dialog':undefined} aria-modal={mobile||undefined} aria-label="任务筛选" className={mobile?'fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white p-5 space-y-4':'mt-4 border-t pt-4 grid md:grid-cols-2 gap-5'}>
        {mobile&&<div className="sticky top-0 z-10 -mx-5 -mt-5 flex justify-between items-center border-b bg-white px-5 py-3"><h2 className="font-semibold">任务筛选</h2><button onClick={()=>setShowFilters(false)} aria-label="关闭筛选" className="btn-secondary">完成</button></div>}
        {mobile&&<>{partyFilters}{children}</>}
        <FilterChoiceGroup label="状态" options={filters.statuses} selected={selectedStatuses} onChange={onStatusesChange} labels={statusLabels}/>
        <FilterChoiceGroup label="场景" options={filters.scenes} selected={selectedScenes} onChange={onScenesChange} searchable/>
        <FilterChoiceGroup label="标签" options={filters.tags} selected={selectedTags} onChange={onTagsChange} searchable/>
        {!mobile&&additionalFields}
      </section>
    </>}
  </div>
}
