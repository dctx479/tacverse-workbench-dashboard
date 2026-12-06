'use client'

import {useState, type ReactNode} from 'react'

interface Props {
  label:string
  rowLabel:string
  rows:string[]
  columns:string[]
  cell:(row:string,column:string,showLabel:boolean)=>ReactNode
}

export function OntologyMatrixGrid({label,rowLabel,rows,columns,cell}:Props){
  const [selected,setSelected]=useState('')
  const activeRow=rows.includes(selected)?selected:rows[0]
  if(!activeRow||!columns.length)return <p className="py-4 text-sm text-gray-500">没有匹配的矩阵行</p>

  return <>
    <table aria-label={label} className="hidden w-full table-fixed border-collapse border text-sm lg:table">
      <colgroup><col className="w-[15%]"/>{columns.map(column=><col key={column}/>)}</colgroup>
      <thead className="bg-gray-50"><tr>
        <th scope="col" className="border p-2 text-left text-xs font-medium">{rowLabel}</th>
        {columns.map(column=><th key={column} scope="col" className="border p-1 text-center text-xs font-medium [overflow-wrap:anywhere]">{column}</th>)}
      </tr></thead>
      <tbody>{rows.map(row=><tr key={row}>
        <th scope="row" className="border bg-gray-50 p-2 text-left text-xs font-medium [overflow-wrap:anywhere]">{row}</th>
        {columns.map(column=><td key={column} className="border p-0 align-middle">{cell(row,column,false)}</td>)}
      </tr>)}</tbody>
    </table>
    <div className="space-y-3 lg:hidden">
      <label className="block text-sm">{rowLabel}<select aria-label={`查看矩阵行 · ${rowLabel}`} value={activeRow} onChange={event=>setSelected(event.target.value)} className="control mt-1 block w-full">
        {rows.map(row=><option key={row} value={row}>{row}</option>)}
      </select></label>
      <ul aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {columns.map(column=><li key={column} className="min-w-0 rounded border">{cell(activeRow,column,true)}</li>)}
      </ul>
    </div>
  </>
}
