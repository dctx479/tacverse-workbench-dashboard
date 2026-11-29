import {formatLabel} from '@/lib/platform-statistics.mjs'
export function DataFormatBadges({formats}:{formats:string[]}) {
  return <>{formats.map(format=><span key={format} data-testid="data-format" className={format==='mcap'?'rounded border border-violet-200 bg-violet-50 px-2 py-1 text-xs text-violet-800':'rounded border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-600'}>{formatLabel(format)}</span>)}</>
}
