/**
 * ExportButton 组件
 * 数据导出按钮
 */

'use client'

import { useState } from 'react'
import { downloadJSON, downloadCSV } from '@/lib/utils'
import {downloadExcel,type ExcelSheet} from '@/lib/excel-export'

type ExportFormat = 'json' | 'csv' | 'xlsx'

interface ExportButtonProps {
  data: any[]
  filename: string
  formats?: ExportFormat[]
  className?: string
  excelSheets?:ExcelSheet[]
}

export function ExportButton({
  data,
  filename,
  formats = ['json', 'csv','xlsx'],
  excelSheets,
  className = ''
}: ExportButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [exporting,setExporting]=useState(false),[error,setError]=useState('')

  const handleExport = async(format: ExportFormat) => {
    const timestamp = new Date().toISOString().split('T')[0]
    const fullFilename = `${filename}-${timestamp}.${format}`

    setError('')
    if(format==='xlsx'){
      setExporting(true)
      try{await downloadExcel(excelSheets||[{name:'数据清单',rows:data}],fullFilename)}catch(e){setError(e instanceof Error?e.message:'Excel导出失败')}finally{setExporting(false)}
    }else if (format === 'json') {
      downloadJSON(data, fullFilename)
    } else if (format === 'csv') {
      downloadCSV(data, fullFilename)
    }

    setIsOpen(false)
  }

  return (
    <div className="relative">
      <button
        disabled={exporting}
        onClick={() => setIsOpen(!isOpen)}
        className={`px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center gap-2 ${className}`}
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        {exporting?'生成Excel…':'导出'}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-48 bg-gray-800 border border-gray-700 rounded-lg shadow-lg z-20 overflow-hidden">
            {formats.map((format) => (
              <button
                key={format}
                onClick={() => handleExport(format)}
                className="w-full px-4 py-3 text-left text-sm text-gray-300 hover:bg-gray-700 hover:text-white transition-colors"
              >
                导出为 {format==='xlsx'?'Excel (.xlsx)':format.toUpperCase()}
              </button>
            ))}
          </div>
        </>
      )}
      {error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}
    </div>
  )
}
