'use client'
import Link from '@/components/shared/StaticLink'
import {usePathname} from 'next/navigation'
import {WorkbenchProvider} from '@/lib/workbench'
import {AuthGuard} from '@/components/auth/AuthGuard'
import {EditorBanner} from '@/components/editor/EditorBanner'
const nav=[['/','总览'],['/tasks','任务管理'],['/datasets','数据集'],['/mappings','关联矩阵'],['/ontology','本体标签'],['/gaps','缺口分析']]
export default function DashboardLayout({children}:{children:React.ReactNode}) {
  const pathname=usePathname()
  return <AuthGuard><WorkbenchProvider><div className="min-h-screen bg-gray-50 text-gray-900">
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-30">
      <div className="max-w-[1920px] mx-auto px-4 py-3 flex flex-wrap gap-4 items-center justify-between">
        <Link href="/" className="text-xl font-bold text-blue-800">TacVerse Workbench</Link>
        <div className="flex flex-wrap gap-1">{nav.map(([href,label])=><Link key={href} href={href} aria-current={pathname.replace(/\/$/,'')===href.replace(/\/$/,'')?'page':undefined} className={`px-3 py-2 rounded-lg text-sm ${pathname.replace(/\/$/,'')===href.replace(/\/$/,'')?'bg-blue-50 text-blue-800 font-semibold':'text-gray-600 hover:bg-gray-100'}`}>{label}</Link>)}</div>
      </div>
    </nav><EditorBanner/><main className="max-w-[1920px] mx-auto">{children}</main>
  </div></WorkbenchProvider></AuthGuard>
}
