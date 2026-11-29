'use client'
import type {Column} from '@tanstack/react-table'
export function ColumnVisibilityMenu<T>({columns,onReset,onSave}:{columns:Column<T,unknown>[];onReset:()=>void;onSave:()=>void}) {
  return <details className="relative"><summary className="cursor-pointer btn-secondary text-sm">显示列</summary><div className="absolute right-0 z-20 mt-2 w-56 surface p-3 space-y-2 shadow-lg">{columns.map(column=><label key={column.id} className="flex items-center gap-2 text-sm"><input aria-label={`显示列：${String(column.columnDef.header)}`} type="checkbox" checked={column.getIsVisible()} disabled={!column.getCanHide()} onChange={event=>column.toggleVisibility(event.target.checked)}/>{String(column.columnDef.header)}</label>)}<div className="flex gap-3 border-t pt-2"><button onClick={onReset} className="text-xs text-blue-700">恢复默认列</button><button onClick={onSave} className="text-xs text-blue-700">保存列设置</button></div></div></details>
}
