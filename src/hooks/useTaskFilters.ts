'use client'
import {useDeferredValue,useMemo} from 'react'
import type {Task} from '@/lib/types'
import {filterTasks,taskFilterDefaults,taskSearchText} from '@/lib/filters.mjs'
import {taskDatasetSelections,type TaskDataIndex} from '@/lib/data-domain.mjs'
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
    statuses:[...new Set(tasks.map(task=>task.status))],
    scenes:[...new Set(tasks.flatMap(task=>task.scenes_primary?.length?task.scenes_primary:[task.scene_primary]).filter(Boolean))].sort(),
    tags:[...new Set(tasks.flatMap(task=>[task.tags.scene_domain,...(task.tags.scene_domains||[]),...task.tags.capability,...task.tags.object,...(task.tags.core_difficulties||[]),...(task.tags.information_closure||[]),...task.tags.custom].filter(Boolean)))].sort(),
  }),[tasks])
  return {filters,filtered,options,selections,update,reset,pending:query!==filters.query}
}
