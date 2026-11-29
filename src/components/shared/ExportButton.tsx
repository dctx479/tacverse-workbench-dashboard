/**
 * ExportButton 组件
 * 数据导出按钮
 */

'use client'

import { useState,useRef } from 'react'
import {Download} from 'lucide-react'
import { downloadJSON, downloadCSV } from '@/lib/utils'
import {downloadExcel,type ExcelSheet} from '@/lib/excel-export'

type ExportFormat = 'json' | 'csv' | 'xlsx'

interface ExportButtonProps {
  data: Record<string,any>[]
  filename: string
  formats?: ExportFormat[]
  className?: string
  excelSheets?:ExcelSheet[]|(()=>ExcelSheet[])
}

export function ExportButton({
  data,
  filename,
  formats = ['json', 'csv','xlsx'],
  excelSheets,
  className = ''
}: ExportButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const anchor=useRef<HTMLDivElement>(null)
  const [alignRight,setAlignRight]=useState(false)
  const [exporting,setExporting]=useState(false),[error,setError]=useState('')
  const [progress,setProgress]=useState(0)

  const handleExport = async(format: ExportFormat) => {
    const timestamp = new Date().toISOString().split('T')[0]
    const fullFilename = `${filename}-${timestamp}.${format}`

    setError('')
    setIsOpen(false)
    setExporting(true);setProgress(0)
    try{
      if(format==='xlsx')await downloadExcel((typeof excelSheets==='function'?excelSheets():excelSheets)||[{name:'数据清单',rows:data}],fullFilename,setProgress)
      else if(format==='json')downloadJSON(data,fullFilename)
      else downloadCSV(data,fullFilename)
    }catch(e){setError(e instanceof Error?e.message:'数据导出失败')}
    finally{setExporting(false)}
  }

  return (
    <div ref={anchor} className="relative">
      <button
        disabled={exporting||!data.length}
        aria-expanded={isOpen}
        onClick={() => {
          const bounds=anchor.current?.getBoundingClientRect()
          setAlignRight(!!bounds&&bounds.right-192>=16)
          setIsOpen(!isOpen)
        }}
        className={`btn-secondary gap-2 ${className}`}
      >
        <Download aria-hidden="true" size={16} strokeWidth={1.5}/>
        {exporting?`生成文件 ${progress}%`:'导出'}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          <div className={`popover absolute ${alignRight?'right-0':'left-0'} mt-2 w-48 z-20 overflow-hidden`}>
            {formats.map((format) => (
              <button
                key={format}
                onClick={() => handleExport(format)}
                className="w-full rounded-lg px-3 py-3 text-left text-sm text-gray-700 hover:bg-gray-100"
              >
                导出为 {format==='xlsx'?'Excel (.xlsx)':format.toUpperCase()}
              </button>
            ))}
          </div>
        </>
      )}
      {error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}
      {exporting&&<p role="status" className="sr-only">正在导出 {data.length} 条数据，进度 {progress}%</p>}
    </div>
  )
}
