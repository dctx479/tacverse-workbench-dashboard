'use client'
import Link from '@/components/shared/StaticLink'
import {useWorkbench,DataState,RefreshStatus} from '@/lib/workbench'
import {getSourceName} from '@/lib/utils'
import {MetricCard} from '@/components/shared/MetricCard'
import {inventoryStatistics,taskDatasetSelections} from '@/lib/data-domain.mjs'
import {PageHeader} from '@/components/shared/PageHeader'
import {PlatformSourceStatus} from '@/components/shared/PlatformSourceStatus'
import {countedSamples} from '@/lib/samples'
import {TASK_COLLECTORS} from '@/lib/companies.mjs'
export default function OverviewPage() {
  const {data,error,loading}=useWorkbench()
  if (!data || error || loading) return <div className="p-6"><DataState/></div>
  const s=data.metadata.statistics
  const raw=inventoryStatistics(data.datasets),publication=inventoryStatistics(data.datasets,'publication')
  const selections=taskDatasetSelections(data.tasks,data.datasets)
  const linkedTasks=[...selections.values()].filter(ids=>ids.size).length
  const samples=data.metadata.sample_collection
  const sampleItems=countedSamples(samples)
  const measuredSamples=sampleItems.filter(item=>typeof item.seconds==='number')
  const sampleMinutes=measuredSamples.reduce((total,item)=>total+(item.seconds??0)/60,0)
  const hours=(stats:typeof raw)=>stats.records?`${stats.hours.toFixed(2)} h`:'未统计'
  const companies=TASK_COLLECTORS.map(source=>{
    const tasks=data.tasks.filter(task=>task.sources.includes(source))
    return {source,total:tasks.length,linked:tasks.filter(task=>selections.get(task.id)?.size).length}
  }).filter(company=>company.total>0)
  const maximum=Math.max(1,...companies.map(company=>company.total))
  const collectorCount=companies.filter(company=>company.source!=='unassigned').length
  return <div className="page-content">
    <PageHeader title="仪表盘总览" description="任务规划、数据关联与存量统计"><RefreshStatus/></PageHeader>
    <section aria-label="TacVerse 集合统计" className="grid gap-4 sm:grid-cols-3">
      <Link href="/datasets/?basis=publication" className="min-w-0 hover:text-blue-800">
        <MetricCard label="TacVerse · 正式发布" value={hours(publication)} testId="metric-发布时长"
          detail={`${publication.records} 个发布目录或仓库${publication.unknown?` · ${publication.unknown} 项未统计`:''}`}/>
      </Link>
      <Link href="/samples/" className="min-w-0 hover:text-blue-800">
        <MetricCard label="TacVerse Samples · 样本" value={measuredSamples.length?`${sampleMinutes.toFixed(2)} 分钟`:'未统计'} testId="metric-样本时长"
          detail={samples?.listed_at?`${sampleItems.length} 个样本仓库${sampleItems.length>measuredSamples.length?` · ${sampleItems.length-measuredSamples.length} 个未统计`:''}`:'等待集合同步'}/>
      </Link>
      <Link href="/datasets/" className="min-w-0 hover:text-blue-800">
        <MetricCard label="Raw · 原始采集" value={hours(raw)} testId="metric-存量时长"
          detail={<><span data-testid="metric-存量记录">{raw.records}</span> 个去重批次{raw.unknown?` · ${raw.unknown} 项未统计`:''}</>}/>
      </Link>
    </section>
    {Object.entries(data.metadata.tacverse_collections??{}).some(([,state])=>state.listing_error)&&
      <p className="text-sm text-amber-800">部分集合清单检查失败，沿用上次成功读取的成员。</p>}
    <div className="grid grid-cols-2 gap-4">
      <MetricCard label="规划任务" value={s.total_tasks} detail={`覆盖 ${collectorCount} 个采集方${s.source_counts.unassigned?` · ${s.source_counts.unassigned} 项待分配`:''}`} testId="metric-规划任务"/>
      <Link href="/mappings/" className="min-w-0 hover:text-blue-800"><MetricCard label="原始采集已关联" value={`${linkedTasks} / ${s.total_tasks}`} detail="查看关联矩阵" testId="metric-已有关联"/></Link>
    </div>
    <div className="grid xl:grid-cols-5 gap-6">
      <section className="surface p-5 md:p-6 xl:col-span-3" aria-label="采集方任务对比"><h2 className="font-medium text-lg mb-3">任务规划与原始采集关联</h2><p className="text-sm text-gray-600 mb-4 leading-6">按当前采集方统计 Raw 原始采集关联。</p>
        <div className="flex flex-wrap gap-4 text-xs text-gray-600 mb-6"><span className="flex items-center gap-2"><span aria-hidden="true" className="h-2 w-2 rounded-sm bg-blue-700"/>已有关联</span><span className="flex items-center gap-2"><span aria-hidden="true" className="h-2 w-2 rounded-sm bg-gray-300"/>暂无关联</span></div>
        <div className="space-y-6">{companies.map(({source,total,linked})=><div key={source} data-testid={`source-comparison-${source}`}>
          <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><Link href={`/tasks/?sources=${source}`} className="font-medium hover:text-blue-700">{getSourceName(source)}</Link><span className="text-gray-600 tabular-nums"><span className="font-medium text-gray-900">{total}</span> 项规划 · <span className="font-medium text-blue-800">{linked}</span> 项有数据关联</span></div>
          <div aria-hidden="true" className="h-3 rounded bg-gray-100"><div className="flex h-full overflow-hidden rounded" style={{width:`${total/maximum*100}%`}}><div className="h-full bg-blue-700" style={{width:`${total?linked/total*100:0}%`}}/><div className="h-full flex-1 bg-gray-300"/></div></div>
        </div>)}</div>
      </section>
      <section className="surface p-5 md:p-6 xl:col-span-2"><h2 className="font-medium text-lg mb-3">数据口径与待确认事项</h2><ul className="list-disc pl-5 space-y-3 text-sm leading-6 text-gray-600">{data.metadata.warnings.slice(0,4).map(w=><li key={w}>{w}</li>)}</ul>{data.metadata.warnings.length>4&&<details className="mt-4 text-sm"><summary className="cursor-pointer text-blue-700">查看其余 {data.metadata.warnings.length-4} 条说明</summary><ul className="list-disc pl-5 mt-3 space-y-3 leading-6 text-gray-600">{data.metadata.warnings.slice(4).map(w=><li key={w}>{w}</li>)}</ul></details>}</section>
    </div>
    <section className="surface p-5 md:p-6"><h2 className="font-medium mb-3">任务来源依据</h2>{data.metadata.inputs.filter(i=>i.role!=='reference').map(i=><div key={i.file+'|'+i.sha256} className="text-sm py-2 break-words"><p>{i.company&&<span className="font-medium mr-2">{getSourceName(i.company)}</span>}{i.file}</p><p className="text-xs text-gray-500 mt-1 tabular-nums">{i.company&&data.metadata.source_record_counts?`来源 ${data.metadata.source_record_counts[i.company]} 条记录 · 当前 ${s.source_counts[i.company]||0} 项任务 · `:''}SHA-256 {i.sha256.slice(0,12)}</p></div>)}</section>
    <section className="surface p-5 md:p-6"><h2 className="font-medium mb-3">补充参考</h2><p className="text-sm text-gray-500 mb-3">用于补充本体标签、别名与操作细节，不作为任务归属或来源依据。</p>{data.metadata.inputs.filter(i=>i.role==='reference').map(i=><p key={i.file} className="text-sm py-1 break-words">{i.file}</p>)}{!!data.metadata.unmatched_references?.length&&<details className="mt-3 text-sm"><summary className="cursor-pointer text-blue-700">尚未匹配到来源任务的参考内容（{data.metadata.unmatched_references.length} 条）</summary><div className="mt-3 space-y-3 max-h-96 overflow-y-auto">{data.metadata.unmatched_references.map(reference=><details key={reference.file+'|'+reference.row} className="border rounded p-3"><summary className="cursor-pointer">{reference.name}</summary><p className="text-xs text-gray-500 my-2">{reference.file} / {reference.sheet} / 第 {reference.row} 行</p>{Object.entries(reference.details).map(([label,value])=><p key={label} className="text-xs whitespace-pre-wrap break-words">{label}：{value}</p>)}</details>)}</div></details>}</section>
    <PlatformSourceStatus data={data}/>
    {data.metadata.platform_refresh&&<details className="surface p-4 text-sm"><summary className="cursor-pointer text-gray-600">平台刷新记录</summary><div className="mt-3 space-y-2 text-gray-600">最近平台数据检查：{new Date(data.metadata.platform_refresh.attempted_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}（北京时间）{Object.entries(data.metadata.platform_refresh.platforms).map(([p,r])=><div key={p}><p>{p} · {r.status==='success'?'刷新成功':r.status==='partial'?`部分更新：${r.succeeded||0} 成功 / ${r.failed||0} 失败，缺失测量标记未统计，有旧值时保留`:`保留上次数据：${r.error||'本次刷新失败'}`}</p>{!!r.failures?.length&&<details className="mt-1 text-xs"><summary className="cursor-pointer">查看失败仓库（{r.failures.length}）</summary>{r.failures.map(failure=><p key={failure.repo_id} className="mt-1 break-all">{failure.repo_id} · {failure.error} · {failure.retained_previous?'保留旧值':'未统计'}</p>)}</details>}</div>)}</div></details>}
    <div className="grid sm:grid-cols-3 gap-4">{[['/tasks','查看任务规划'],['/datasets','浏览已有数据'],['/mappings','检查任务与数据关系']].map(([href,label])=><Link key={href} href={href} className="bg-white border rounded-xl p-5 text-blue-700 font-medium hover:bg-blue-50">{label} →</Link>)}</div>
  </div>
}
