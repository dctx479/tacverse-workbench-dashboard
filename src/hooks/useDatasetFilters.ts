'use client'
import {useDeferredValue,useMemo} from 'react'
import {datasetFilterDefaults} from '@/lib/filters.mjs'
import {groupDatasets} from '@/lib/data-domain.mjs'
import type {Dataset,Task} from '@/lib/types'
import {useUrlState} from './useUrlState'
export function useDatasetFilters(datasets:Dataset[],tasks:Task[]) {
  const {state:filters,update,reset}=useUrlState(datasetFilterDefaults)
  const query=useDeferredValue(filters.query)
  const groups=useMemo(()=>groupDatasets(datasets,tasks,{...filters,query}),[datasets,tasks,filters,query])
  return {filters,groups,update,reset,pending:query!==filters.query}
}
