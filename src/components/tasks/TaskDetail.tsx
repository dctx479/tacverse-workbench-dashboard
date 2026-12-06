'use client'

import { Clock, Calendar, X } from 'lucide-react'
import { cn, formatDate, getTaskStatusText } from '@/lib/utils'
import type { Task } from '@/lib/types'
import {SourceBadge} from '@/components/shared/SourceBadge'
import {useEffect,useState} from 'react'
import {useWorkbench} from '@/lib/workbench'
import {TaskForm} from '@/components/editor/TaskForm'
import {taskDataRows,resolveDemandSources,type TaskStatisticsOptions} from '@/lib/data-domain.mjs'
import Link from '@/components/shared/StaticLink'
import type {Dataset} from '@/lib/types'
import {DatasetDetail} from '@/components/datasets/DatasetDetail'
import {RelatedDatasetList} from '@/components/datasets/RelatedDatasetList'
import {sourceFileName} from '@/lib/source-files.mjs'
import {useDialogFocus} from '@/hooks/useDialogFocus'
import {TaskDetailInfo} from './TaskDetailInfo'

interface TaskDetailProps {
  task: Task | null
  statistics?:TaskStatisticsOptions
  isOpen: boolean
  onClose: () => void
}

/**
 * 任务详情模态框组件
 */
export function TaskDetail({ task: sourceTask, isOpen, onClose, statistics }: TaskDetailProps) {
  const {data,editable}=useWorkbench()
  const [editing,setEditing]=useState(false)
  const [selectedDataset,setSelectedDataset]=useState<Dataset|null>(null)
  const dialogRef=useDialogFocus(isOpen&&!selectedDataset&&!editing)
  useEffect(()=>{
    if(!isOpen){setEditing(false);setSelectedDataset(null);return}
    const listener=(event:KeyboardEvent)=>{if(event.key==='Escape'){if(selectedDataset)setSelectedDataset(null);else onClose()}}
    document.addEventListener('keydown',listener)
    return ()=>document.removeEventListener('keydown',listener)
  },[isOpen,onClose,selectedDataset])
  if (!isOpen || !sourceTask) return null
  const task=data?.tasks.find(t=>t.id===sourceTask.id)||sourceTask
  const basis=statistics?.basis??'collection'
  if(selectedDataset)return <DatasetDetail dataset={selectedDataset} basis={basis} onClose={()=>setSelectedDataset(null)}/>
  const related=(data?.datasets||[]).filter(dataset=>task.related_datasets?.includes(dataset.id))
  const pendingNames=(task.english_names||[]).filter(name=>!related.some(dataset=>dataset.english_name===name))
  const usedIds=taskDataRows(task,data?.datasets||[],statistics).flatMap(row=>row.dataset_ids)

  const getStatusColor = () => {
    switch (task.status) {
      case 'completed':
      case 'merged':
        return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-700'
      case 'failed':
        return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-700'
      case 'in_progress':
        return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700'
      case 'planned':
        return 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
      default:
        return 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
    }
  }

  return (
    <>
      {/* 背景遮罩 */}
      <div
        className="fixed inset-0 bg-black/50 z-40 transition-opacity"
        onClick={onClose}
      />

      {/* 模态框 */}
      <div ref={node=>{dialogRef.current=node}} tabIndex={-1} className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true" aria-label="任务详情" onClick={onClose}>
        <div className="flex min-h-full items-center justify-center p-4">
          <div onClick={e=>e.stopPropagation()} className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* 头部 */}
            <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-6 flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
                  {task.name}
                </h2>
                <div className="flex items-center gap-3">
                  <span className={cn(
                    "px-2 py-1 text-xs font-medium rounded-full border",
                    getStatusColor()
                  )}>
                    {getTaskStatusText(task.status)}
                  </span>
                </div>
              </div>
              <button
                aria-label="关闭任务详情"
                onClick={onClose}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {/* 内容 */}
            <div className="p-6 space-y-6">
              {editable&&<button onClick={()=>setEditing(true)} className="border border-blue-300 text-blue-800 rounded px-4 py-2">编辑这项任务</button>}
              <div className="flex flex-wrap gap-2">{task.sources.map(s=><SourceBadge key={s} source={s}/>)}</div>
              {pendingNames.length>0&&<section><h3 className="font-semibold mb-2">待匹配英文数据名</h3><p className="text-blue-700 font-mono text-sm break-all">{pendingNames.join(' / ')}</p></section>}
              <section><h3 className="font-semibold mb-2">需求来源（数据需求方）</h3>{resolveDemandSources(task).map((s,i)=><div key={i} className="border rounded p-3 text-sm mb-2"><p>{s.name}{s.defaulted&&<span className="text-gray-500 ml-2">默认采集方</span>}</p><p className="break-words mt-2">需求文件：{s.file||'未绑定'}</p>{s.reference&&<p className="text-gray-500">文件内位置：{s.reference}</p>}{s.description&&<p className="whitespace-pre-wrap">{s.description}</p>}</div>)}</section>
              <TaskDetailInfo task={task}/>
              <details className="text-xs text-gray-500"><summary className="cursor-pointer">内部标识（可选）</summary><p className="font-mono mt-2 break-all">{task.code}</p></details>
              {/* 关联数据集 */}
              <details><summary className="cursor-pointer font-semibold">历史来源与原始任务记录（{task.provenance.length} 条）</summary><div className="space-y-3 mt-3">{task.provenance.map((p,i)=><div key={i} className="p-3 border rounded text-sm"><p className="font-semibold">{p.original_name} · {p.original_code}</p><p className="my-1 text-xs text-blue-700">{p.role==='reference'?'补充参考，不作为来源依据':'任务来源原始记录'}</p><p className="text-gray-600 break-words">{sourceFileName(p.file)} / {p.sheet} / 第 {p.row} 行</p>{Object.entries(p.details).filter(([,v])=>v).map(([k,v])=><p key={k} className="whitespace-pre-wrap mt-1"><span className="text-gray-500">{k}：</span>{k==='来源文件'?sourceFileName(v):v}</p>)}</div>)}</div></details>
              {task.related_datasets && task.related_datasets.length > 0 && (
                <section>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                    关联数据集
                  </h3>
                  <p className="text-sm text-gray-600 mb-3">{basis==='collection'?'Raw 原始采集':'TacVerse 正式发布'} · 当前采用 {usedIds.length} 条记录。
                    <Link href={`/mappings/?basis=${basis}&query=${encodeURIComponent(task.name)}`} className="ml-2 text-blue-800 underline">查看关联矩阵</Link>
                  </p>
                  <RelatedDatasetList datasets={related} usedIds={usedIds} onSelect={setSelectedDataset}/>
                </section>
              )}

              {/* 备注 */}
              {task.notes && (
                <section>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                    备注
                  </h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {task.notes}
                  </p>
                </section>
              )}

              {/* 时间戳 */}
              <section className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                  {task.created_at && (
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      <span>创建于 {formatDate(task.created_at)}</span>
                    </div>
                  )}
                  {task.updated_at && (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      <span>更新于 {formatDate(task.updated_at)}</span>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
      {editable&&editing&&<TaskForm key={task.id} task={task} onClose={()=>setEditing(false)}/>}
    </>
  )
}
