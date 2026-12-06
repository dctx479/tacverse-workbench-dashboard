'use client'
import {SegmentedControl} from './SegmentedControl'
import type {StatisticsBasis} from '@/lib/data-domain.mjs'

export function StatisticsBasisControl({value,onChange}:{value:StatisticsBasis;onChange:(basis:StatisticsBasis)=>void}) {
  return <div className="space-y-2" data-testid="statistics-basis">
    <SegmentedControl label="统计口径" value={value} onChange={onChange} items={[{value:'collection',label:'采集批次存量'},{value:'publication',label:'发布汇总参考'}]}/>
    <p className="text-xs leading-5 text-gray-600">{value==='collection'?'统计 Hugging Face Raw 集合及其他带日期的采集仓库，并合并 ModelScope Raw／XHE。平台副本按批次去重。':'统计 TacVerse 正式发布集合中的数据目录。'}</p>
  </div>
}
