import type {WorkbenchSnapshot} from '@/lib/snapshot'
import {getPlatformText} from '@/lib/utils'

function beijingTime(value?:string) {
  if(!value)return '未记录'
  const date=new Date(value)
  return Number.isFinite(date.getTime())?date.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'未记录'
}

export function PlatformSourceStatus({data}:{data:WorkbenchSnapshot}) {
  return <section className="surface p-5 md:p-6 space-y-4" aria-label="平台数据来源">
    <h2 className="font-medium mb-3">平台数据来源</h2>
    {data.metadata.catalog_sources?.map(source=>{
      const records=data.datasets.filter(d=>d.platform===source.platform)
      const current=records.filter(d=>d.metadata.catalog_listing_status!=='absent')
      const refreshed=current.map(d=>d.metadata.catalog_refreshed_at).filter((time):time is string=>!!time&&Number.isFinite(Date.parse(time)))
      const latest=refreshed.toSorted((a,b)=>Date.parse(b)-Date.parse(a))[0]
      const result=data.metadata.platform_refresh?.platforms[source.platform]
      const historical=records.length-current.length
      return <div key={source.platform+'|'+source.file} data-testid={`platform-source-${source.platform}`} className="space-y-1 text-sm leading-6">
        <p><span className="font-medium">{getPlatformText(source.platform)}</span> · {current.length} 条当前目录{historical>0&&<span className="text-gray-500"> · 另保留 {historical} 条历史目录，未计入统计</span>}</p>
        <p>最近元数据更新：{beijingTime(latest)}（北京时间）{result&&<span> · {result.status==='success'?'刷新成功':result.status==='partial'?'部分更新':'刷新失败'}：{result.succeeded||0} 成功 / {result.failed||0} 失败</span>}</p>
        <p className="text-xs text-gray-500">最近刷新检查：{beijingTime(result?.attempted_at||data.metadata.platform_refresh?.attempted_at)}（北京时间）</p>
        {result?.error&&<p className="text-xs text-amber-800">{result.error}</p>}
        {(!latest||result?.status!=='success')&&<p className="text-xs text-gray-500">缓存基准时间：{beijingTime(source.refreshed_at)}（北京时间）；部分更新或失败不会将缓存基准标记为全量成功。</p>}
      </div>
    })}
  </section>
}
