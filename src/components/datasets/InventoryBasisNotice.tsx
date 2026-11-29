import type {WorkbenchSnapshot} from '@/lib/snapshot'
import {inventoryStatistics} from '@/lib/data-domain.mjs'

export function InventoryBasisNotice({data}:{data:WorkbenchSnapshot}){
  const collection=inventoryStatistics(data.datasets),publication=inventoryStatistics(data.datasets,'publication')
  return <section className="surface p-4 space-y-3" aria-label="存量统计口径">
    <p className="text-sm font-medium">现有存量全部由千觉机器人采集。星依智能、博登智能的规划任务单独管理。</p>
    <details className="text-sm text-gray-600"><summary className="cursor-pointer">采集批次与发布参考有什么区别？</summary>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="py-2">口径</th><th className="py-2 text-right">数据规模</th><th className="py-2 text-right">已知时长（小时）</th></tr></thead><tbody>
        <tr><td className="py-2">采集批次存量（带日期）</td><td className="py-2 text-right tabular-nums">{collection.items} 项 / {collection.records} 批次</td><td className="py-2 text-right tabular-nums">{collection.hours.toFixed(2)}</td></tr>
        <tr><td className="py-2">发布汇总参考（无日期）</td><td className="py-2 text-right tabular-nums">{publication.items} 项</td><td className="py-2 text-right tabular-nums">{publication.hours.toFixed(2)}</td></tr>
      </tbody></table></div>
      <p className="mt-3">默认按带日期后缀仓库统计采集存量；不带日期后缀的发布主库和分库仅供参考，两个口径不相加。同模式、原始英文名及日期相同的 HF / MS 副本优先采用有效 HuggingFace 测量值；a/b 批次分别保留。忽略原表数据量，仅参考分类、命名和格式。</p>
      <p className="mt-2">时长由平台 meta/info.json 的帧数 ÷ 帧率计算。当前覆盖平台目录全量，不限于原表；无法获取的测量值标记未统计，失败刷新保留旧值及时间。</p>
      {!!collection.unknown&&<p className="mt-2 text-amber-800">{collection.unknown} 项数据存在未统计批次；已知合计保留其他已测量批次，仅排除缺失测量的部分。</p>}
      {!!collection.issues.length&&<p className="mt-2 text-amber-800">{collection.issues.length} 处同批次平台统计不同，按有效测量值及 HuggingFace 优先选取一份，详见导出仓库记录。</p>}
    </details>
  </section>
}
