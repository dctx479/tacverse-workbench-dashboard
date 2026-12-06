import type {WorkbenchSnapshot} from '@/lib/snapshot'
import {inventoryStatistics} from '@/lib/data-domain.mjs'
import Link from '@/components/shared/StaticLink'

export function InventoryBasisNotice({data}:{data:WorkbenchSnapshot}){
  const collection=inventoryStatistics(data.datasets),publication=inventoryStatistics(data.datasets,'publication')
  return <section className="surface p-4 space-y-3" aria-label="存量统计口径">
    <p className="text-sm font-medium">现有存量全部由千觉机器人采集。星依智能、博登智能的规划任务单独管理。</p>
    <details className="text-sm text-gray-600"><summary className="cursor-pointer">采集批次与发布参考有什么区别？</summary>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="py-2">口径</th><th className="py-2 text-right">数据规模</th><th className="py-2 text-right">已知时长（小时）</th></tr></thead><tbody>
        <tr><td className="py-2">采集批次存量（带日期）</td><td className="py-2 text-right tabular-nums">{collection.items} 项 / {collection.records} 批次</td><td className="py-2 text-right tabular-nums">{collection.hours.toFixed(2)}</td></tr>
        <tr><td className="py-2">发布汇总参考</td><td className="py-2 text-right tabular-nums">{publication.items} 项</td><td className="py-2 text-right tabular-nums">{publication.hours.toFixed(2)}</td></tr>
      </tbody></table></div>
      <p className="mt-3">采集批次覆盖 Hugging Face Raw 集合、集合外带有效日期后缀的采集仓库，以及 ModelScope Raw／XHE。同模式、原始英文名及日期相同的副本只计一次。发布参考来自 TacVerse 正式发布集合。两个口径不相加。忽略原表数据量，仅参考分类、命名和格式。</p>
      <p className="mt-2">LeRobot 时长按帧数 ÷ 帧率计算，MCAP 使用录制时长。<Link href="/samples/" className="text-blue-800 underline">TacVerse Samples</Link> 单独展示样本及采集配置。</p>
      <div className="mt-2 flex flex-wrap gap-x-3">
        <a className="text-blue-800 underline" href="https://huggingface.co/collections/TacVerse/tacverse">TacVerse 发布集合</a>
        <a className="text-blue-800 underline" href="https://huggingface.co/collections/TacVerse/raw">Raw 原始集合</a>
      </div>
      {!!collection.unknown&&<p className="mt-2 text-amber-800">{collection.unknown} 项数据存在未统计批次；已知合计保留其他已测量批次，仅排除缺失测量的部分。</p>}
      {!!collection.issues.length&&<p className="mt-2 text-amber-800">{collection.issues.length} 处同批次平台统计不同，按有效测量值及 HuggingFace 优先选取一份，详见导出仓库记录。</p>}
    </details>
  </section>
}
