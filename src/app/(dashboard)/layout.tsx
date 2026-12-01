'use client'
import Link from '@/components/shared/StaticLink'
import {usePathname} from 'next/navigation'
import {useState,useEffect,useRef} from 'react'
import {Menu,X} from 'lucide-react'
import {WorkbenchProvider} from '@/lib/workbench'
import {AuthGuard} from '@/components/auth/AuthGuard'
import {EditorBanner} from '@/components/editor/EditorBanner'
const nav=[['/','总览'],['/tasks','任务管理'],['/datasets','数据集'],['/samples','Samples'],['/mappings','关联矩阵'],['/ontology','本体标签'],['/gaps','缺口分析']]
export default function DashboardLayout({children}:{children:React.ReactNode}) {
  const pathname=usePathname()
  const [menuOpen,setMenuOpen]=useState(false)
  const menuButton=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!menuOpen)return
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape'){setMenuOpen(false);menuButton.current?.focus()}}
    document.addEventListener('keydown',close)
    return()=>document.removeEventListener('keydown',close)
  },[menuOpen])
  return <AuthGuard><WorkbenchProvider><div className="min-h-screen bg-gray-50 text-gray-900">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">跳转到主要内容</a>
    <nav aria-label="主导航" className="bg-white border-b border-gray-200 sticky top-0 z-30">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 xl:px-8 py-3 flex flex-wrap gap-x-6 gap-y-3 items-center justify-between">
        <Link href="/" onClick={()=>setMenuOpen(false)} className="text-lg font-semibold text-gray-900"><span className="text-blue-800">TacVerse</span> Workbench</Link>
        <button ref={menuButton} aria-label={menuOpen?'关闭导航':'打开导航'} aria-expanded={menuOpen} aria-controls="dashboard-navigation" onClick={()=>setMenuOpen(!menuOpen)} className="btn-secondary md:hidden">{menuOpen?<X aria-hidden="true" size={16} strokeWidth={1.5}/>:<Menu aria-hidden="true" size={16} strokeWidth={1.5}/>}<span className="ml-2">导航</span></button>
        <div id="dashboard-navigation" className={`${menuOpen?'flex':'hidden'} w-full flex-wrap gap-1 md:flex md:w-auto`}>{nav.map(([href,label])=><Link key={href} href={href} onClick={()=>setMenuOpen(false)} aria-current={pathname.replace(/\/$/,'')===href.replace(/\/$/,'')?'page':undefined} className={`min-h-10 px-3 py-2 rounded-lg text-sm ${pathname.replace(/\/$/,'')===href.replace(/\/$/,'')?'bg-gray-100 text-blue-800 font-medium':'text-gray-600 hover:bg-gray-100'}`}>{label}</Link>)}</div>
      </div>
    </nav><EditorBanner/><main id="main-content" className="max-w-[1600px] mx-auto">{children}</main>
  </div></WorkbenchProvider></AuthGuard>
}
