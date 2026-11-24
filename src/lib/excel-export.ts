export interface ExcelSheet {name:string;rows:Record<string,unknown>[]}
export async function createExcel(sheets:ExcelSheet[]):Promise<Uint8Array>{
  const ExcelJS=await import('exceljs')
  const workbook=new ExcelJS.Workbook()
  workbook.creator='TacVerse Workbench';workbook.created=new Date()
  for(const item of sheets){
    const sheet=workbook.addWorksheet(item.name.slice(0,31),{views:[{state:'frozen',ySplit:1}]})
    const headers=[...new Set(item.rows.flatMap(row=>Object.keys(row)))]
    sheet.columns=headers.map(key=>({header:key,key,width:/名称|来源|文件|备注|英文/.test(key)?34:20}))
    for(const row of item.rows){
      const values=Object.fromEntries(headers.map(key=>{
        const value=row[key]
        return [key,value===undefined||value===''?null:value!==null&&typeof value==='object'?JSON.stringify(value):value]
      }))
      const added=sheet.addRow(values)
      const lineCount=Math.max(1,...headers.map((key,index)=>{
        const value=values[key]
        if(typeof value!=='string')return 1
        const width=Number(sheet.columns[index].width)||20
        return value.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.replace(/[^\x00-\x7F]/g,'aa').length/width)),0)
      }))
      added.height=Math.min(180,Math.max(22,lineCount*16))
    }
    sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}}
    sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1D4ED8'}}
    sheet.getRow(1).height=26
    if(headers.length)sheet.autoFilter={from:{row:1,column:1},to:{row:Math.max(1,sheet.rowCount),column:headers.length}}
    for(let n=2;n<=sheet.rowCount;n++)sheet.getRow(n).alignment={vertical:'top',wrapText:true}
    for(const column of sheet.columns)if(/小时|时长/.test(String(column.header)))column.numFmt='0.00'
  }
  return new Uint8Array(await workbook.xlsx.writeBuffer())
}
export async function downloadExcel(sheets:ExcelSheet[],filename:string){
  const bytes=await createExcel(sheets)
  const url=URL.createObjectURL(new Blob([bytes as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  const link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
