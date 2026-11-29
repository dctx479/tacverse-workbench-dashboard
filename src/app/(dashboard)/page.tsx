'use client'
import Link from '@/components/shared/StaticLink'
import {useWorkbench,DataState,RefreshStatus} from '@/lib/workbench'
import {getSourceName} from '@/lib/utils'
import {MetricCard} from '@/components/shared/MetricCard'
import {useState} from 'react'
import {StatisticsBasisControl} from '@/components/shared/StatisticsBasisControl'
import {inventoryStatistics,type StatisticsBasis} from '@/lib/data-domain.mjs'
import {PageHeader} from '@/components/shared/PageHeader'
import {PlatformSourceStatus} from '@/components/shared/PlatformSourceStatus'
export default function OverviewPage() {
  const {data,error,loading}=useWorkbench()
  const [basis,setBasis]=useState<StatisticsBasis>('collection')
  if (!data || error || loading) return <div className="p-6"><DataState/></div>
  const s=data.metadata.statistics,stats=inventoryStatistics(data.datasets,basis)
  const metrics=[['规划任务',s.total_tasks,'千觉机器人、星依智能、博登智能各自来源表的任务'],['存量记录',stats.records,`${stats.items} 项数据 · 千觉机器人采集`],['存量时长',`${stats.hours.toFixed(2)} h`,`${basis==='collection'?'带日期采集批次':'无日期发布参考'}${stats.unknown?` · ${stats.unknown} 项未统计`:''}`],['已有关联',`${s.total_mappings} / ${s.total_tasks}`,`${s.coverage_rate}% 有数据关联，不代表采集达标`]]
  const companies=(['qianjue','xinyi','boden'] as const).map(source=>{
    const tasks=data.tasks.filter(task=>task.sources.includes(source))
    return {source,total:tasks.length,linked:tasks.filter(task=>task.related_datasets!.length).length}
  })
  const maximum=Math.max(1,...companies.map(company=>company.total))
  return <div className="page-content">
    <PageHeader title="仪表盘总览" description="三方任务规划、数据关联与存量统计"><RefreshStatus/></PageHeader>
    <StatisticsBasisControl value={basis} onChange={setBasis}/>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">{metrics.map(([label,value,detail])=><MetricCard key={label} label={String(label)} value={value} detail={detail} testId={`metric-${label}`}/>)}</div>
    <div className="grid xl:grid-cols-5 gap-6">
      <section className="surface p-5 md:p-6 xl:col-span-3" aria-label="三方任务对比"><h2 className="font-medium text-lg mb-3">三方规划与数据关联</h2><p className="text-sm text-gray-600 mb-4 leading-6">按当前采集方统计；默认每项任务一个采集方，多方采集需明确许可</p>
        <div className="flex flex-wrap gap-4 text-xs text-gray-600 mb-6"><span className="flex items-center gap-2"><span aria-hidden="true" className="h-2 w-2 rounded-sm bg-blue-700"/>已有关联</span><span className="flex items-center gap-2"><span aria-hidden="true" className="h-2 w-2 rounded-sm bg-gray-300"/>暂无关联</span><span className="text-gray-500">三方使用相同数量尺度</span></div>
        <div className="space-y-6">{companies.map(({source,total,linked})=><div key={source} data-testid={`source-comparison-${source}`}>
          <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><Link href={`/tasks/?sources=${source}`} className="font-medium hover:text-blue-700">{getSourceName(source)}</Link><span className="text-gray-600 tabular-nums"><span className="font-medium text-gray-900">{total}</span> 项规划 · <span className="font-medium text-blue-800">{linked}</span> 项有数据关联</span></div>
          <div aria-hidden="true" className="h-3 rounded bg-gray-100"><div className="flex h-full overflow-hidden rounded" style={{width:`${total/maximum*100}%`}}><div className="h-full bg-blue-700" style={{width:`${total?linked/total*100:0}%`}}/><div className="h-full flex-1 bg-gray-300"/></div></div>
        </div>)}</div>
      </section>
      <section className="surface p-5 md:p-6 xl:col-span-2"><h2 className="font-medium text-lg mb-3">数据口径与待确认事项</h2><ul className="list-disc pl-5 space-y-3 text-sm leading-6 text-gray-600">{data.metadata.warnings.slice(0,4).map(w=><li key={w}>{w}</li>)}</ul>{data.metadata.warnings.length>4&&<details className="mt-4 text-sm"><summary className="cursor-pointer text-blue-700">查看其余 {data.metadata.warnings.length-4} 条说明</summary><ul className="list-disc pl-5 mt-3 space-y-3 leading-6 text-gray-600">{data.metadata.warnings.slice(4).map(w=><li key={w}>{w}</li>)}</ul></details>}</section>
    </div>
    <section className="surface p-5 md:p-6"><h2 className="font-medium mb-3">任务来源依据</h2>{data.metadata.inputs.filter(i=>i.role!=='reference').map(i=><div key={i.file+'|'+i.sha256} className="text-sm py-2 break-words"><p>{i.company&&<span className="font-medium mr-2">{getSourceName(i.company)}</span>}{i.file}</p><p className="text-xs text-gray-500 mt-1 tabular-nums">{i.company&&data.metadata.source_record_counts?`原表 ${data.metadata.source_record_counts[i.company]} 条记录 · 当前 ${s.source_counts[i.company]||0} 项任务 · `:''}SHA-256 {i.sha256.slice(0,12)}</p></div>)}</section>
    <section className="surface p-5 md:p-6"><h2 className="font-medium mb-3">补充参考</h2><p className="text-sm text-gray-500 mb-3">用于补充本体标签、别名与操作细节，不作为任务归属或来源依据。</p>{data.metadata.inputs.filter(i=>i.role==='reference').map(i=><p key={i.file} className="text-sm py-1 break-words">{i.file}</p>)}{!!data.metadata.unmatched_references?.length&&<details className="mt-3 text-sm"><summary className="cursor-pointer text-blue-700">尚未匹配到来源任务的参考内容（{data.metadata.unmatched_references.length} 条）</summary><div className="mt-3 space-y-3 max-h-96 overflow-y-auto">{data.metadata.unmatched_references.map(reference=><details key={reference.file+'|'+reference.row} className="border rounded p-3"><summary className="cursor-pointer">{reference.name}</summary><p className="text-xs text-gray-500 my-2">{reference.file} / {reference.sheet} / 第 {reference.row} 行</p>{Object.entries(reference.details).map(([label,value])=><p key={label} className="text-xs whitespace-pre-wrap break-words">{label}：{value}</p>)}</details>)}</div></details>}</section>
    <PlatformSourceStatus data={data}/>
    {data.metadata.platform_refresh&&<details className="surface p-4 text-sm"><summary className="cursor-pointer text-gray-600">平台刷新记录</summary><div className="mt-3 space-y-2 text-gray-600">最近平台数据检查：{new Date(data.metadata.platform_refresh.attempted_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}（北京时间）{Object.entries(data.metadata.platform_refresh.platforms).map(([p,r])=><div key={p}><p>{p} · {r.status==='success'?'刷新成功':r.status==='partial'?`部分更新：${r.succeeded||0} 成功 / ${r.failed||0} 失败，缺失测量标记未统计，有旧值时保留`:`保留上次数据：${r.error||'本次刷新失败'}`}</p>{!!r.failures?.length&&<details className="mt-1 text-xs"><summary className="cursor-pointer">查看失败仓库（{r.failures.length}）</summary>{r.failures.map(failure=><p key={failure.repo_id} className="mt-1 break-all">{failure.repo_id} · {failure.error} · {failure.retained_previous?'保留旧值':'未统计'}</p>)}</details>}</div>)}</div></details>}
    <div className="grid sm:grid-cols-3 gap-4">{[['/tasks','查看任务规划'],['/datasets','浏览已有数据'],['/mappings','检查任务与数据关系']].map(([href,label])=><Link key={href} href={href} className="bg-white border rounded-xl p-5 text-blue-700 font-medium hover:bg-blue-50">{label} →</Link>)}</div>
  </div>
}
