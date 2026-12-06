'use client'
import {useState} from 'react'
import {useWorkbench} from '@/lib/workbench'
import {prepareInventoryWorkbook,type InventoryBasis} from '@/lib/inventory-export-data.mjs'
import {downloadInventoryExcel} from '@/lib/excel-export'

export function InventoryExportButton() {
  const {data}=useWorkbench()
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[error,setError]=useState('')
  const count=data?.datasets.filter(dataset=>['huggingface','modelscope'].includes(dataset.platform)).length||0
  const download=async(basis:InventoryBasis)=>{
    if(!data||busy)return
    setOpen(false);setBusy(true);setProgress(0);setError('')
    try{
      const date=new Date().toISOString().slice(0,10)
      const label={current:'采集批次存量',publication:'发布汇总参考'}[basis]
      await downloadInventoryExcel(prepareInventoryWorkbook(data,basis),`TacVerse存量数据汇总表-${label}-${date}.xlsx`,setProgress)
    }catch(error){setError(error instanceof Error?error.message:'存量汇总表导出失败')}
    finally{setBusy(false)}
  }
  return <div className="relative">
    <button onClick={()=>setOpen(!open)} disabled={busy||!count} aria-expanded={open} className="btn-primary">{busy?`生成存量表 ${progress}%`:'导出存量汇总表'}</button>
    {open&&<><div onClick={()=>setOpen(false)} className="fixed inset-0 z-10"/><div className="popover absolute left-0 sm:left-auto sm:right-0 z-20 mt-2 w-64"><p className="px-3 py-2 text-xs text-gray-500">千觉机器人存量 · 4张原表＋明细、对账与仓库记录</p><button onClick={()=>download('current')} className="w-full rounded-lg px-3 py-3 text-left text-sm hover:bg-gray-100"><span className="block font-medium">导出采集批次存量表</span><span className="block mt-1 text-xs text-gray-500">Hugging Face 采集仓库及 ModelScope Raw／XHE</span></button><button onClick={()=>download('publication')} className="w-full rounded-lg px-3 py-3 text-left text-sm hover:bg-gray-100"><span className="block font-medium">导出发布汇总参考表</span><span className="block mt-1 text-xs text-gray-500">TacVerse 正式发布集合</span></button><p className="px-3 pb-2 text-xs text-gray-500">数据量仅来自 HF / MS；原表只参考分类和格式</p></div></>}
    {busy&&<p role="status" className="sr-only">正在生成存量汇总表，进度 {progress}%</p>}
    {error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </div>
}
