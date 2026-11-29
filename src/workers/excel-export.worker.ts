import {createExcel,type ExcelSheet} from '../lib/excel-core'
import {createInventoryWorkbook} from '../lib/inventory-workbook'
import type {InventoryWorkbookData} from '../lib/inventory-export-data.mjs'
self.onmessage=async(event:MessageEvent<ExcelSheet[]|InventoryWorkbookData>)=>{
  try{
    const progress=(progress:number)=>self.postMessage({type:'progress',progress})
    const bytes=Array.isArray(event.data)?await createExcel(event.data,progress):await createInventoryWorkbook(event.data,progress)
    self.postMessage({type:'complete',buffer:bytes.buffer}, {transfer:[bytes.buffer]})
  }catch(error){self.postMessage({type:'error',message:error instanceof Error?error.message:'Excel导出失败'})}
}
