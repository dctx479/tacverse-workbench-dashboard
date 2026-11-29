import type {TaskCollectionSummary} from '@/lib/data-domain.mjs'
import {MetricCard} from '@/components/shared/MetricCard'

export function TaskSummary({summary}:{summary:TaskCollectionSummary}) {
  return <div className="grid grid-cols-2 xl:grid-cols-4 gap-4" aria-label="当前任务统计">
    <MetricCard label="当前任务" value={summary.task_count} detail="按当前筛选的规划任务计数" testId="task-summary-count"/>
    <MetricCard label="已有关联" value={`${summary.linked_tasks} / ${summary.task_count}`} detail="有关联的任务数，不代表采集目标达标" testId="task-summary-linked"/>
    <MetricCard label="已知数据时长" value={summary.hours===null?'未统计':`${summary.hours.toFixed(2)} h`} detail={`${summary.data_items} 项数据按英文名与模式去重${summary.unknown_hours?`；${summary.unknown_hours} 项时长未统计`:''}`} testId="task-summary-hours"/>
    <MetricCard label="已知轨迹数" value={summary.episodes===null?'未统计':summary.episodes.toLocaleString()} detail={summary.unknown_episodes?`${summary.unknown_episodes} 项轨迹数未统计`:'多个任务共享数据只计一次'} testId="task-summary-episodes"/>
  </div>
}
