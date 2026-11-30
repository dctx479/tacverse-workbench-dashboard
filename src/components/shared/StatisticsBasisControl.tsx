'use client'
import {SegmentedControl} from './SegmentedControl'
import type {StatisticsBasis} from '@/lib/data-domain.mjs'

export function StatisticsBasisControl({value,onChange}:{value:StatisticsBasis;onChange:(basis:StatisticsBasis)=>void}) {
  return <div className="space-y-2" data-testid="statistics-basis">
    <SegmentedControl label="统计口径" value={value} onChange={onChange} items={[{value:'collection',label:'采集批次存量'},{value:'publication',label:'发布汇总参考'}]}/>
    <p className="text-xs leading-5 text-gray-600">{value==='collection'?'仅统计带日期后缀的采集仓库，同一采集模式、原始英文名及日期的平台副本只计一次。':'统一发布目录优先，其它发布库提供对应参考，a/b 分库单独保留；仅供参考。'} 两种口径分别计算，互不相加；缺失平台测量值不回退原表。</p>
  </div>
}
