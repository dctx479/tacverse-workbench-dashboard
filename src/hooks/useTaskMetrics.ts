'use client'
import {useMemo} from 'react'
import type {Task} from '@/lib/types'
import {useWorkbench} from '@/lib/workbench'
import {createTaskDataIndex,taskDataRows,taskDataMetrics,type StatisticsBasis} from '@/lib/data-domain.mjs'

export function useTaskMetrics(tasks:Task[],mode='all',platform='all',basis:StatisticsBasis='collection') {
  const {data}=useWorkbench()
  const index=useMemo(()=>createTaskDataIndex(data?.datasets||[]),[data?.datasets])
  return useMemo(()=>new Map(tasks.map(task=>{
    const rows=taskDataRows(task,data?.datasets||[],{mode,platform,index,basis})
    const metrics={...taskDataMetrics(rows),data_formats:[...new Set(rows.flatMap(row=>row.data_formats))]}
    return [task.id,metrics] as const
  })),[tasks,data?.datasets,mode,platform,index,basis])
}
