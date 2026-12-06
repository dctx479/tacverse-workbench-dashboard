'use client'

import {ExternalLink} from 'lucide-react'
import {MetricCard} from '@/components/shared/MetricCard'
import {PageHeader} from '@/components/shared/PageHeader'
import Link from '@/components/shared/StaticLink'
import {countedSamples, sampleCollectionUrl, type SampleItem, type SampleVideoStream} from '@/lib/samples'
import {DataState, useWorkbench} from '@/lib/workbench'

const number = new Intl.NumberFormat('zh-CN')
const minutes = new Intl.NumberFormat('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2})
const beijingTime = new Intl.DateTimeFormat('zh-CN', {timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'medium'})

const measurements = [
  {field: 'episodes', label: '轨迹数', format: (value: number) => number.format(value)},
  {field: 'frames', label: '帧数', format: (value: number) => number.format(value)},
  {field: 'seconds', label: '时长', format: (value: number) => minutes.format(value / 60) + ' 分钟'},
  {field: 'fps', label: '帧率', format: (value: number) => number.format(value) + ' FPS'},
] as const

const cameraGroups = [
  {label: '头部', match: /^observation\.images\.head(?:_|\.|$)/},
  {label: '腕部', match: /^observation\.images\.(?:left_wrist|right_wrist|wrist)(?:_|\.|$)/},
  {label: '触觉相机', match: /^observation\.images\..*tactile/},
]

function resolution({width, height}: SampleVideoStream) {
  return width && height ? `${width}×${height}` : ''
}

function SampleCapture({item}: {item: SampleItem}) {
  const capture = item.capture
  if (!capture) return <p className="text-xs text-gray-500">采集配置未标注</p>

  const streams = capture.streams ?? []
  const cameras = cameraGroups.flatMap(({label, match}) => {
    const sizes = [...new Set(streams.filter(stream => match.test(stream.name)).map(resolution).filter(Boolean))]
    return sizes.length ? [{label, value: sizes.join(' / ')}] : []
  })
  const fields = [
    ...cameras,
    ...(capture.capture_date ? [{label: '采集日期', value: capture.capture_date}] : []),
  ]
  const hardware = [capture.robot_type && `设备 ${capture.robot_type}`, capture.tracker_mount_revision && `追踪器安装版本 ${capture.tracker_mount_revision}`].filter(Boolean)
  return <div className="space-y-2">
    {fields.length > 0 && <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {fields.map(({label, value}) => <div key={label} className="flex gap-1.5">
        <dt className="text-gray-500">{label}</dt><dd className="tabular-nums text-gray-800">{value}</dd>
      </div>)}
    </dl>}
    {(streams.length > 0 || hardware.length > 0) && <details className="text-xs">
      <summary className="w-fit cursor-pointer text-blue-800">采集配置详情</summary>
      {hardware.length > 0 && <p className="mt-2 text-gray-600">{hardware.join(' · ')}</p>}
      {streams.length > 0 && <dl className="mt-2 grid gap-x-5 gap-y-2 sm:grid-cols-2">
        {streams.map(stream => <div key={stream.name} className="min-w-0 border-t border-gray-100 pt-2">
          <dt className="break-all text-gray-600">{stream.name.replace(/^observation\./, '')}</dt>
          <dd className="mt-0.5 tabular-nums">{[resolution(stream), stream.fps && `${stream.fps} FPS`, stream.codec].filter(Boolean).join(' · ') || '未标注'}</dd>
        </div>)}
      </dl>}
    </details>}
  </div>
}

function SampleMetrics({items}: {items: SampleItem[]}) {
  return <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
    <MetricCard label="样本仓库" value={number.format(items.length)} testId="sample-repositories"/>
    {measurements.slice(0, 3).map(({field, label, format}) => {
      const values = items.map(item => item[field]).filter((value): value is number => typeof value === 'number')
      const missing = items.length - values.length
      return <MetricCard key={field} label={label}
        value={values.length ? format(values.reduce((total, value) => total + value, 0)) : '未统计'}
        detail={missing > 0 ? (values.length ? `已知合计 · ${missing} 个仓库未统计` : `${missing} 个仓库未统计`) : undefined}
        testId={`sample-total-${field}`}/>
    })}
  </div>
}

export default function SamplesPage() {
  const {data, error, loading} = useWorkbench()
  if (!data || error || loading) return <div className="p-6"><DataState/></div>

  const collection = data.metadata.sample_collection
  const items = countedSamples(collection)
  return <div className="page-content">
    <PageHeader title="Sample 样本统计" description="Hugging Face TacVerse Samples 集合的样本数据">
      <a href={sampleCollectionUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary inline-flex items-center gap-2">
        查看原集合 <ExternalLink size={14} aria-hidden="true"/>
      </a>
    </PageHeader>
    <nav aria-label="其他统计口径" className="flex flex-wrap gap-3">
      <Link href="/datasets/" className="btn-secondary">查看 Raw 原始采集</Link>
      <Link href="/datasets/?basis=publication" className="btn-secondary">查看 TacVerse 正式发布</Link>
    </nav>
    {collection?.listing_error && <p className="surface p-4 text-sm text-amber-800">
      {collection.listed_at ? '本次集合检查失败，显示上次成功读取的清单。' : '集合暂时无法读取。'}（{collection.listing_error}）
    </p>}
    {collection?.listed_at ? <>
      <SampleMetrics items={items}/>
      <section className="surface overflow-hidden" aria-labelledby="sample-datasets">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gray-200 p-4 md:px-5">
          <h2 id="sample-datasets" className="text-lg font-medium">样本仓库明细</h2>
          <p className="text-xs text-gray-600">清单更新 {beijingTime.format(new Date(collection.listed_at))}（北京时间）</p>
        </div>
        {items.length ? <ul className="divide-y divide-gray-200">
          {items.map(item => <li key={item.repo_id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-start md:px-5">
            <div className="min-w-0 space-y-2">
              <a href={`https://huggingface.co/datasets/${item.repo_id.split('/').map(encodeURIComponent).join('/')}`} target="_blank" rel="noopener noreferrer"
                className="break-words text-sm font-medium text-blue-800 hover:underline">{item.repo_id}</a>
              {item.error && <p className="mt-1 text-xs text-amber-800">
                {item.measured_at ? '读取失败，保留上次统计' : '元数据未统计'}（{item.error}）
              </p>}
              <SampleCapture item={item}/>
            </div>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {measurements.map(({field, label, format}) => <div key={field} className="md:text-right">
                <dt className="text-xs text-gray-500">{label}</dt>
                <dd className="mt-1 text-sm tabular-nums">{typeof item[field] === 'number' ? format(item[field]) : '未统计'}</dd>
              </div>)}
            </dl>
          </li>)}
        </ul> : <p className="p-4 text-sm text-gray-600">当前集合没有样本数据集。</p>}
      </section>
    </> : !collection?.listing_error && <p className="surface p-4 text-sm text-gray-600">等待首次同步样本集合。</p>}
  </div>
}
