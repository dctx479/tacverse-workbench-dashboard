'use client'
import Link from '@/components/shared/StaticLink'
import {useWorkbench,DataState} from '@/lib/workbench'
import {getSourceName} from '@/lib/utils'
export default function OverviewPage() {
  const {data,error,loading}=useWorkbench()
  if (!data || error || loading) return <div className="p-6"><DataState/></div>
  const s=data.metadata.statistics
  const metrics=[['规划任务',s.total_tasks,'246项基线与星依主表合并去重'],['存量记录',s.stock_records,'HF / ModelScope 汇总，按采集配置区分'],['存量时长',`${s.inventory_hours.toFixed(2)} h`,`发布库优先，缺失时沿用原表；原表快照 ${s.stock_reported_hours?.toFixed(2)||'未统计'} h`],['已有关联',`${s.total_mappings} / ${s.total_tasks}`,`${s.coverage_rate}% 关联率，尚无达标目标`]]
  return <div className="p-4 md:p-6 space-y-6">
    <div><h1 className="text-3xl font-bold">仪表盘总览</h1><p className="mt-2 text-gray-600">真实源文件快照 · 更新于 {new Date(data.metadata.generated_at).toLocaleString('zh-CN')}</p></div>
    {data.metadata.platform_refresh&&<div className="border bg-white rounded p-3 text-sm">平台定时刷新：{new Date(data.metadata.platform_refresh.attempted_at).toLocaleString('zh-CN')}{Object.entries(data.metadata.platform_refresh.platforms).map(([p,r])=><p key={p}>{p} · {r.status==='success'?'刷新成功':r.status==='partial'?`部分更新：${r.succeeded||0} 成功 / ${r.failed||0} 失败，失败项保留原值`:`保留上次数据：${r.error||'本次刷新失败'}`}</p>)}</div>}
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">{metrics.map(([label,value,detail])=><section key={label} className="bg-white border rounded-xl p-5"><p className="text-gray-600">{label}</p><p className="text-3xl font-bold mt-2" data-testid={`metric-${label}`}>{value}</p><p className="text-sm text-gray-500 mt-2">{detail}</p></section>)}</div>
    <div className="grid md:grid-cols-2 gap-6">
      <section className="bg-white border rounded-xl p-5"><h2 className="font-semibold text-lg mb-4">三方规划与数据关联</h2><p className="text-sm text-gray-500 mb-3">按当前采集方统计；默认每项任务一个采集方，多方采集需明确许可。</p>{['qianjue','xinyi','boden'].map(source=>{
        const tasks=data.tasks.filter(t=>t.sources.includes(source as 'qianjue'|'xinyi'|'boden')),linked=tasks.filter(t=>t.related_datasets!.length).length
        return <div key={source} className="py-3 border-b"><div className="flex justify-between"><span>{getSourceName(source)}</span><span>{tasks.length} 项 · {linked} 项有数据关联</span></div><div className="h-2 bg-gray-100 rounded mt-2"><div className="h-2 bg-blue-500 rounded" style={{width:`${tasks.length?linked/tasks.length*100:0}%`}}/></div></div>
      })}</section>
      <section className="bg-white border rounded-xl p-5"><h2 className="font-semibold text-lg mb-3">数据口径与待确认事项</h2><ul className="list-disc pl-5 space-y-2 text-sm text-gray-600">{data.metadata.warnings.map(w=><li key={w}>{w}</li>)}</ul></section>
    </div>
    <section className="bg-white border rounded-xl p-5"><h2 className="font-semibold mb-3">来源文件</h2>{data.metadata.inputs.map(i=><p key={i.file+'|'+i.sha256} className="text-sm py-1 break-all">{i.file} <span className="text-gray-500">SHA-256 {i.sha256.slice(0,12)}</span></p>)}</section>
    <section className="bg-white border rounded-xl p-5"><h2 className="font-semibold mb-3">平台缓存与DSH来源</h2>{data.metadata.catalog_sources?.map(c=><p key={c.platform+'|'+c.file} className="text-sm py-1">{c.platform} · {c.included_repositories} 条目录 · 原缓存刷新于 {new Date(c.refreshed_at).toLocaleString('zh-CN')}</p>)}{data.metadata.dsh_source&&<p className="text-sm py-1">DSH只读来源：{data.metadata.dsh_source.file} · {data.metadata.dsh_source.records} 条记录 · {data.metadata.dsh_source.matched_records} 条匹配已有规划</p>}</section>
    <div className="grid sm:grid-cols-3 gap-4">{[['/tasks','查看任务规划'],['/datasets','浏览已有数据'],['/mappings','检查任务与数据关系']].map(([href,label])=><Link key={href} href={href} className="bg-white border rounded-xl p-5 text-blue-700 font-semibold hover:bg-blue-50">{label} →</Link>)}</div>
  </div>
}
