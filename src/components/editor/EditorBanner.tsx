'use client'
import Link from '@/components/shared/StaticLink'
import {useWorkbench} from '@/lib/workbench'
export function EditorBanner(){
  const {editable,editorState,editError,retry}=useWorkbench()
  if(!editable)return null
  return <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-sm flex flex-wrap items-center gap-3">
    <span className="font-semibold text-amber-900">本地编辑版</span>
    <span>{editorState?.stale?'源数据已更新，旧草稿待处理':`${editorState?.draft_count||0} 项待确认变更`}</span>
    <Link href="/manage" className="text-blue-700 underline">打开管理面板</Link>
    <button onClick={retry} className="underline text-gray-600">刷新本地数据</button>
    {editError&&<span role="alert" className="text-red-800">{editError}</span>}
  </div>
}
