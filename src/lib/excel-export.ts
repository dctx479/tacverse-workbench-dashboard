import {createExcel,type ExcelSheet} from './excel-core'
import {createInventoryWorkbook} from './inventory-workbook'
import type {InventoryWorkbookData} from './inventory-export-data.mjs'
export {createExcel,type ExcelSheet} from './excel-core'
export async function downloadExcel(sheets:ExcelSheet[],filename:string,onProgress?:(progress:number)=>void){
  return downloadWorkbook(sheets,filename,onProgress)
}
export async function downloadInventoryExcel(data:InventoryWorkbookData,filename:string,onProgress?:(progress:number)=>void){
  return downloadWorkbook(data,filename,onProgress)
}
async function downloadWorkbook(job:ExcelSheet[]|InventoryWorkbookData,filename:string,onProgress?:(progress:number)=>void){
  const bytes=typeof Worker==='undefined'?(Array.isArray(job)?await createExcel(job,onProgress):await createInventoryWorkbook(job,onProgress)):await new Promise<Uint8Array>((resolve,reject)=>{
    const worker=new Worker(new URL('../workers/excel-export.worker.ts',import.meta.url))
    const timer=setTimeout(()=>{worker.terminate();reject(new Error('导出超时，请缩小筛选范围后重试'))},120000)
    const finish=()=>{clearTimeout(timer);worker.terminate()}
    worker.onmessage=(event:MessageEvent)=>{
      if(event.data.type==='progress')onProgress?.(event.data.progress)
      else if(event.data.type==='complete'){finish();resolve(new Uint8Array(event.data.buffer))}
      else if(event.data.type==='error'){finish();reject(new Error(event.data.message))}
    }
    worker.onerror=()=>{finish();reject(new Error('后台导出失败，请重新加载页面后重试'))}
    worker.postMessage(job)
  })
  const url=URL.createObjectURL(new Blob([bytes as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  const link=document.createElement('a');link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
