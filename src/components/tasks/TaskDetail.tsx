'use client'

import { Clock, Tag, Calendar, FileText, X } from 'lucide-react'
import { cn, formatDate, getTaskStatusText } from '@/lib/utils'
import type { Task } from '@/lib/types'
import {SourceBadge} from '@/components/shared/SourceBadge'
import {useEffect,useState} from 'react'
import {useWorkbench} from '@/lib/workbench'
import {TaskForm} from '@/components/editor/TaskForm'
import {taskDataRows,COLLECTION_MODES,resolveDemandSources} from '@/lib/data-domain.mjs'
import type {Dataset} from '@/lib/types'
import {DatasetDetail} from '@/components/datasets/DatasetDetail'
import {RelatedDatasetList} from '@/components/datasets/RelatedDatasetList'

interface TaskDetailProps {
  task: Task | null
  isOpen: boolean
  onClose: () => void
}

/**
 * 任务详情模态框组件
 */
export function TaskDetail({ task: sourceTask, isOpen, onClose }: TaskDetailProps) {
  const {data,editable}=useWorkbench()
  const [editing,setEditing]=useState(false)
  const [selectedDataset,setSelectedDataset]=useState<Dataset|null>(null)
  useEffect(()=>{
    if(!isOpen){setEditing(false);setSelectedDataset(null);return}
    const listener=(event:KeyboardEvent)=>{if(event.key==='Escape'){if(selectedDataset)setSelectedDataset(null);else onClose()}}
    document.addEventListener('keydown',listener)
    return ()=>document.removeEventListener('keydown',listener)
  },[isOpen,onClose,selectedDataset])
  if (!isOpen || !sourceTask) return null
  const task=data?.tasks.find(t=>t.id===sourceTask.id)||sourceTask
  if(selectedDataset)return <DatasetDetail dataset={selectedDataset} onClose={()=>setSelectedDataset(null)}/>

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
      <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true" aria-label="任务详情" onClick={onClose}>
        <div className="flex min-h-full items-center justify-center p-4">
          <div onClick={e=>e.stopPropagation()} className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* 头部 */}
            <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-6 flex items-start justify-between">
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
                  {task.name}
                </h2>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    {task.code}
                  </span>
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
              <section><h3 className="font-semibold mb-2">英文数据名与采集模式</h3><p className="text-blue-700 font-mono text-sm break-all">{task.english_names?.join(' / ')||'未关联'}</p>{task.collection_modes?.map(m=><p key={m} className="text-sm">{COLLECTION_MODES[m]} · {m}</p>)}{taskDataRows(task,data?.datasets||[]).map((r,i)=><p key={i} className="text-sm mt-1">{r.english_name} · {r.mode_label} · {r.hours===null?'时长未统计':`${r.hours.toFixed(2)} 小时`}</p>)}</section>
              <section><h3 className="font-semibold mb-2">需求来源（数据需求方）</h3>{resolveDemandSources(task).map((s,i)=><div key={i} className="border rounded p-3 text-sm mb-2"><p>{s.name}{s.defaulted&&<span className="text-gray-500 ml-2">默认采集方</span>}</p>{/^https?:\/\//.test(s.file)?<a href={s.file} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline break-all">{s.file}</a>:<p className="break-all">{s.file}</p>}<p>{s.reference}</p><p className="whitespace-pre-wrap">{s.description}</p></div>)}</section>
              {/* 基本信息 */}
              <section>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                  基本信息
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <InfoItem
                    icon={FileText}
                    label="场景"
                    value={`${task.scene_primary} / ${task.scene_secondary}`}
                  />
                  <InfoItem
                    icon={FileText}
                    label="配置"
                    value={task.config}
                  />
                  {task.duration.value && (
                    <InfoItem
                      icon={Clock}
                      label="时长"
                      value={`${task.duration.value} ${task.duration.unit}`}
                    />
                  )}
                  {task.quantity.value && (
                    <InfoItem
                      icon={FileText}
                      label="数量"
                      value={`${task.quantity.value} ${task.quantity.unit}`}
                    />
                  )}
                  {task.workflow_bucket && (
                    <InfoItem
                      icon={FileText}
                      label="工作流"
                      value={task.workflow_bucket}
                    />
                  )}
                </div>
              </section>

              {/* 标签 */}
              <section>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                  标签
                </h3>
                <div className="space-y-3">
                  {task.tags.scene_domain && (
                    <TagGroup
                      label="场景域"
                      tags={[task.tags.scene_domain]}
                      color="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                    />
                  )}
                  {task.tags.capability.length > 0 && (
                    <TagGroup
                      label="能力"
                      tags={task.tags.capability}
                      color="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300"
                    />
                  )}
                  {task.tags.object.length > 0 && (
                    <TagGroup
                      label="对象"
                      tags={task.tags.object}
                      color="bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300"
                    />
                  )}
                  {task.tags.custom.length > 0 && (
                    <TagGroup
                      label="自定义"
                      tags={task.tags.custom}
                      color="bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300"
                    />
                  )}
                </div>
              </section>

              {/* 数据源信息 */}
              <section>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                  数据源信息
                </h3>
                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-lg p-4 space-y-2">
                  <div className="text-sm">
                    <span className="text-gray-600 dark:text-gray-400">文件：</span>
                    <span className="text-gray-900 dark:text-gray-100 ml-2">
                      {task.source_location.file}
                    </span>
                  </div>
                  <div className="text-sm">
                    <span className="text-gray-600 dark:text-gray-400">工作表：</span>
                    <span className="text-gray-900 dark:text-gray-100 ml-2">
                      {task.source_location.sheet}
                    </span>
                  </div>
                  <div className="text-sm">
                    <span className="text-gray-600 dark:text-gray-400">行号：</span>
                    <span className="text-gray-900 dark:text-gray-100 ml-2">
                      {task.source_location.row}
                    </span>
                  </div>
                </div>
              </section>

              {/* 关联数据集 */}
              <section><h3 className="font-semibold mb-2">原始任务与来源</h3><div className="space-y-3">{task.provenance.map((p,i)=><div key={i} className="p-3 border rounded text-sm"><p className="font-semibold">{p.original_name} · {p.original_code}</p><p className="text-gray-600 break-all">{p.file} / {p.sheet} / 第 {p.row} 行</p>{Object.entries(p.details).filter(([,v])=>v).map(([k,v])=><p key={k} className="whitespace-pre-wrap mt-1"><span className="text-gray-500">{k}：</span>{v}</p>)}</div>)}</div></section>
              {task.related_datasets && task.related_datasets.length > 0 && (
                <section>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                    关联数据集
                  </h3>
                  <p className="text-sm text-gray-600 mb-3">关联表示任务与数据的对应关系，包括汇总来源、发布库和原始批次。标记“用于统计”的记录参与当前去重统计，其余记录保留追溯；有关联不代表采集目标已达标。</p>
                  <RelatedDatasetList datasets={(data?.datasets||[]).filter(dataset=>task.related_datasets?.includes(dataset.id))} usedIds={taskDataRows(task,data?.datasets||[]).flatMap(row=>row.dataset_ids)} onSelect={setSelectedDataset}/>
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

function InfoItem({ icon: Icon, label, value }: { icon: any, label: string, value: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="w-5 h-5 text-gray-400 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-0.5">{label}</p>
        <p className="text-sm text-gray-900 dark:text-gray-100 truncate">{value}</p>
      </div>
    </div>
  )
}

function TagGroup({ label, tags, color }: { label: string, tags: string[], color: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag, index) => (
          <span
            key={index}
            className={cn("px-2 py-1 text-xs rounded", color)}
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  )
}
