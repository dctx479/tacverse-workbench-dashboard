import Manager from '@/components/editor/Manager'
import Link from '@/components/shared/StaticLink'
export default function ManagePage(){
  if(process.env.NODE_ENV!=='development')return <div className="p-6 space-y-4"><h1 className="text-2xl font-bold">正式展示版</h1><p>数据维护在本地开发版完成，确认并合并后发布。</p><Link href="/" className="text-blue-700 underline">返回总览</Link></div>
  return <Manager/>
}
