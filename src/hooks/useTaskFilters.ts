'use client'
import {useDeferredValue,useMemo} from 'react'
import type {Task} from '@/lib/types'
import {filterTasks,taskFilterDefaults,taskSearchText} from '@/lib/filters.mjs'
import {useUrlState} from './useUrlState'

export function useTaskFilters(tasks:Task[]) {
  const {state:filters,update,reset}=useUrlState(taskFilterDefaults)
  const query=useDeferredValue(filters.query)
  const index=useMemo(()=>new Map(tasks.map(task=>[task.id,taskSearchText(task)])),[tasks])
  const filtered=useMemo(()=>filterTasks(tasks,{...filters,query},index),[tasks,filters,query,index])
  const options=useMemo(()=>({
    sources:[...new Set(tasks.flatMap(task=>task.sources))],
    statuses:[...new Set(tasks.map(task=>task.status))],
    scenes:[...new Set(tasks.flatMap(task=>task.scenes_primary?.length?task.scenes_primary:[task.scene_primary]).filter(Boolean))].sort(),
    tags:[...new Set(tasks.flatMap(task=>[task.tags.scene_domain,...task.tags.capability,...task.tags.object,...task.tags.custom].filter(Boolean)))].sort(),
  }),[tasks])
  return {filters,filtered,options,update,reset,pending:query!==filters.query}
}
