import {cn,getTaskStatusText} from '@/lib/utils'
import type {TaskStatus} from '@/lib/types'
const colors:Record<TaskStatus,string>={planned:'bg-gray-100 text-gray-700',in_progress:'bg-blue-50 text-blue-800',completed:'bg-green-50 text-green-800',merged:'bg-purple-50 text-purple-800',failed:'bg-red-50 text-red-800'}
export function StatusBadge({status}:{status:TaskStatus}) {
  return <span className={cn('inline-flex whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium',colors[status])}>{getTaskStatusText(status)}</span>
}
