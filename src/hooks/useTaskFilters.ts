'use client'
import {useDeferredValue,useMemo} from 'react'
import type {Task} from '@/lib/types'
import {filterTasks,taskFilterDefaults,taskSearchText} from '@/lib/filters.mjs'
import {resolveDemandSources,taskDatasetSelections,type TaskDataIndex} from '@/lib/data-domain.mjs'
import type {Dataset} from '@/lib/types'
import {useUrlState} from './useUrlState'

export function useTaskFilters(tasks:Task[],datasets:Dataset[],dataIndex:TaskDataIndex) {
  const {state:filters,update,reset}=useUrlState(taskFilterDefaults)
  const query=useDeferredValue(filters.query)
  const index=useMemo(()=>new Map(tasks.map(task=>[
    task.id,[taskSearchText(task),...(task.related_datasets??[]).map(id=>dataIndex.byId.get(id)?.repo_id)].join(' ').toLowerCase(),
  ])),[tasks,dataIndex])
  const {mode,platform,basis}=filters
  const selections=useMemo(()=>taskDatasetSelections(tasks,datasets,{mode,platform,basis,index:dataIndex}),[tasks,datasets,mode,platform,basis,dataIndex])
  const filtered=useMemo(()=>filterTasks(tasks,{...filters,query},index,selections),[tasks,filters,query,index,selections])
  const options=useMemo(()=>({
    sources:[...new Set(tasks.flatMap(task=>task.sources))],
    requesters:[...new Set(tasks.flatMap(task=>resolveDemandSources(task).map(source=>source.name)))].filter(Boolean).sort((a,b)=>a.localeCompare(b,'zh-CN')),
    statuses:[...new Set(tasks.map(task=>task.status))],
    scenes:[...new Set(tasks.flatMap(task=>[...(task.scenes_primary||[]),...(task.scenes_secondary||[]),task.scene_primary,task.scene_secondary]).filter(Boolean))].sort(),
    tags:[...new Set(tasks.flatMap(task=>[task.tags.scene_domain,...(task.tags.scene_domains||[]),...(task.tags.core_difficulties||[]),...(task.tags.information_closure||[]),...task.tags.custom].filter(Boolean)))].sort(),
    requirementCodes:[...new Set(tasks.map(task=>task.requirement_code||task.completion_evidence?.code||'').filter(Boolean))].sort(),
    configurations:[...new Set(tasks.map(task=>task.config).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN')),
    capabilities:[...new Set(tasks.flatMap(task=>task.tags.capability))].sort((a,b)=>a.localeCompare(b,'zh-CN')),
    objects:[...new Set(tasks.flatMap(task=>task.tags.object))].sort((a,b)=>a.localeCompare(b,'zh-CN')),
  }),[tasks])
  return {filters,filtered,options,selections,update,reset,pending:query!==filters.query}
}
