import type {InventoryWorkbookData,InventoryRow} from './inventory-export-data.mjs'
import type {Worksheet,Row} from 'exceljs'

const headers=['采集类型','一级场景','二级场景','任务名称','数据集名称','时长(小时)']
const widths=[14,14,14,28,34,14]
const font={name:'Calibri',size:11}
const fill=(argb:string)=>({type:'pattern' as const,pattern:'solid' as const,fgColor:{argb}})

function styleRow(row:Row,color?:string) {
  row.height=24
  row.eachCell({includeEmpty:true},cell=>{
    cell.font={...font,bold:!!color}
    cell.alignment={vertical:'middle',horizontal:'center',wrapText:true}
    if(color)cell.fill=fill(color)
  })
  row.getCell(6).numFmt='0.00'
}
function groups<T>(items:T[],key:(item:T)=>string):Map<string,T[]> {
  const result=new Map<string,T[]>()
  for(const item of items){const value=key(item);if(!result.has(value))result.set(value,[]);result.get(value)!.push(item)}
  return result
}
function sumHours(rows:InventoryRow[]):number|null {
  return rows.some(row=>row.hours!==null)?rows.reduce((sum,row)=>sum+(row.hours??0),0):null
}
function detailSheet(workbook:import('exceljs').Workbook,records:InventoryWorkbookData['details'],name='统计明细'){
  const sheet=workbook.addWorksheet(name,{views:[{state:'frozen',xSplit:name==='统计明细'?6:3,ySplit:1,showGridLines:false}]})
  const keys=Object.keys(records[0]||{})
  sheet.columns=keys.map(key=>({header:key,key,width:/仓库|位置|链接|更新时间/.test(key)?44:/名称|英文|场景|依据/.test(key)?28:19}))
  for(const record of records){
    const row=sheet.addRow(record)
    row.height=Math.max(26,...keys.map((key,index)=>String(record[key]??'').split('\n').reduce((lines,line)=>lines+Math.max(1,Math.ceil(line.replace(/[^\x00-\x7F]/g,'aa').length/(sheet.columns[index].width||19))),0)*15+4))
    row.eachCell({includeEmpty:true},cell=>{cell.font=font;cell.alignment={vertical:'top',horizontal:typeof cell.value==='number'?'right':'left',wrapText:true}})
    if(name==='统计明细'){
      row.getCell(10).value={formula:`IF(COUNT(G${row.number}:H${row.number})=2,IF(H${row.number}>0,G${row.number}*3600/H${row.number},"未统计"),"未统计")`,result:record['平均轨迹时长(秒)']??'未统计'}
      row.getCell(10).alignment={vertical:'top',horizontal:'right',wrapText:true}
    }
  }
  styleRow(sheet.getRow(1),'FF1F4E78');sheet.getRow(1).height=36
  sheet.getRow(1).eachCell(cell=>{cell.font={...font,bold:true,color:{argb:'FFFFFFFF'}}})
  keys.forEach((key,index)=>{if(/小时|秒/.test(key))sheet.getColumn(index+1).numFmt='0.00';else if(/数$/.test(key))sheet.getColumn(index+1).numFmt='#,##0'})
  if(keys.length)sheet.autoFilter={from:{row:1,column:1},to:{row:Math.max(1,sheet.rowCount),column:keys.length}}
  return sheet
}
function reconciliationSheet(workbook:import('exceljs').Workbook,data:InventoryWorkbookData){
  const sheet=workbook.addWorksheet('口径对账',{views:[{state:'frozen',xSplit:3,ySplit:9,showGridLines:false}]})
  const metadata=data.metadata,keys=Object.keys(data.reconciliation[0]||{})
  sheet.columns=[{width:15},{width:28},{width:34},{width:16},{width:21},{width:21},{width:23},{width:30},{width:36}]
  const notes=[
    'TacVerse 存量统计口径对账',
    `本次场景分类：${metadata.basis_label}。数据采集方：${metadata.collector}。`,
    `当前 ${metadata.current_items} 个数据项，按采集模式与英文名归并；只采用平台数据量。`,
    `统计来源为${data.basis==='publication'?' TacVerse 正式发布集合':' Hugging Face Raw 集合、其他带日期的采集仓库及 ModelScope Raw／XHE'}。${metadata.unknown_items} 项平台时长未统计。`,
    metadata.scope,
    `分类与格式参考：${metadata.source_file}。快照生成时间：${metadata.generated_at||'未标注'}。`,
    metadata.matrix_basis,
    `场景分类为已知时长合计 ${metadata.current_hours?.toFixed(2)??'未统计'} 小时，${metadata.unknown_items} 项存在未统计批次并在任务名标注。下表核对同口径平台记录的去重选择；真实零值保留数字。`,
  ]
  notes.forEach((note,index)=>{const row=sheet.addRow([note]);sheet.mergeCells(row.number,1,row.number,9);row.height=index===0?28:34;row.getCell(1).font={...font,bold:index===0,size:index===0?14:11};row.getCell(1).alignment={wrapText:true,vertical:'middle'}})
  const heading=sheet.addRow(keys);styleRow(heading,'FF1F4E78');heading.height=38
  heading.eachCell(cell=>{cell.font={...font,bold:true,color:{argb:'FFFFFFFF'}}})
  for(const record of data.reconciliation){
    const row=sheet.addRow(keys.map(key=>record[key]))
    row.getCell(6).value={formula:`D${row.number}-E${row.number}`,result:Number(record['去重排除记录数'])}
    row.height=Math.max(40,...keys.map((key,index)=>String(record[key]??'').split('\n').reduce((lines,line)=>lines+Math.max(1,Math.ceil(line.replace(/[^\x00-\x7F]/g,'aa').length/(sheet.columns[index].width||20))),0)*16+8))
    row.eachCell({includeEmpty:true},(cell,column)=>{cell.font=font;cell.alignment={vertical:'middle',horizontal:column>=4&&column<=8?'right':'left',wrapText:true};if(column>=4&&column<=8)cell.numFmt=column===7?'0.00':'#,##0'})
  }
  if(data.reconciliation.length){
    const last=sheet.rowCount,row=sheet.addRow(['合计'])
    sheet.mergeCells(row.number,1,row.number,3)
    for(let column=4;column<=8;column++){
      const letter=sheet.getColumn(column).letter
      const values=data.reconciliation.map(record=>record[keys[column-1]])
      row.getCell(column).value={formula:`SUM(${letter}10:${letter}${last})`,result:values.reduce<number>((total,value)=>total+(typeof value==='number'?value:0),0)}
    }
    styleRow(row,'FFDDEBF7');[4,5,6,8].forEach(column=>{row.getCell(column).numFmt='#,##0'});row.getCell(7).numFmt='0.00'
    sheet.autoFilter={from:{row:9,column:1},to:{row:last,column:9}}
  }
  return sheet
}
function subtotal(sheet:Worksheet,label:string,startColumn:number,references:string[],hours:number|null,color:string) {
  const row=sheet.addRow([null,null,null,null,null,null])
  row.getCell(startColumn).value=label
  sheet.mergeCells(row.number,startColumn,row.number,5)
  const args=references.join(',')
  row.getCell(6).value={formula:`IF(COUNT(${args})>0,SUM(${args}),"未统计")`,result:hours===null?'未统计':hours}
  styleRow(row)
  for(let column=startColumn;column<=6;column++){row.getCell(column).fill=fill(color);row.getCell(column).font={...font,bold:true}}
  return row.number
}

export async function createInventoryWorkbook(data:InventoryWorkbookData,onProgress?:(progress:number)=>void):Promise<Uint8Array> {
  const ExcelJS=await import('exceljs')
  const workbook=new ExcelJS.Workbook()
  workbook.creator='TacVerse Workbench';workbook.created=new Date()
  workbook.subject='千觉机器人存量'+data.metadata.basis_label
  workbook.calcProperties.fullCalcOnLoad=true
  const sheet=workbook.addWorksheet('场景分类',{views:[{state:'frozen',ySplit:1}],pageSetup:{orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:1'}})
  sheet.columns=widths.map(width=>({width}))
  const header=sheet.addRow(headers);styleRow(header,'FF1F4E78')
  header.eachCell(cell=>{cell.font={...font,bold:true,color:{argb:'FFFFFFFF'}}})
  const collectionTotals:number[]=[]
  let completed=0
  for(const [collection,collectionRows] of groups(data.rows,row=>row.collection)){
    const collectionStart=sheet.rowCount+1,sceneTotals:number[]=[]
    for(const [scene,sceneRows] of groups(collectionRows,row=>row.scene)){
      const sceneStart=sheet.rowCount+1,secondaryTotals:number[]=[]
      for(const [secondary,secondaryRows] of groups(sceneRows,row=>row.secondary)){
        const first=sheet.rowCount+1
        for(const record of secondaryRows){
          const row=sheet.addRow([collection,scene,secondary,record.name,record.english_name,record.hours])
          styleRow(row)
          row.height=Math.max(24,...[record.name,record.english_name].map((value,index)=>Math.ceil(value.replace(/[^\x00-\x7F]/g,'aa').length/widths[index+3])*16+4))
          completed++;if(completed%25===0)onProgress?.(Math.round(completed/Math.max(1,data.rows.length)*65))
        }
        const last=sheet.rowCount
        if(last>first)sheet.mergeCells(first,3,last,3)
        secondaryTotals.push(subtotal(sheet,secondary+(secondaryRows.some(row=>row.partial)?'已知小计':'小计'),3,[`F${first}:F${last}`],sumHours(secondaryRows),'FFDDEBF7'))
      }
      const sceneEnd=sheet.rowCount
      if(sceneEnd>sceneStart)sheet.mergeCells(sceneStart,2,sceneEnd,2)
      sceneTotals.push(subtotal(sheet,scene+(sceneRows.some(row=>row.partial)?'已知小计':'小计'),2,secondaryTotals.map(row=>'F'+row),sumHours(sceneRows),'FFC6E0B4'))
    }
    const collectionEnd=sheet.rowCount
    if(collectionEnd>collectionStart)sheet.mergeCells(collectionStart,1,collectionEnd,1)
    collectionTotals.push(subtotal(sheet,collection+(collectionRows.some(row=>row.partial)?'已知合计':'合计'),1,sceneTotals.map(row=>'F'+row),sumHours(collectionRows),'FFFFE699'))
  }
  if(collectionTotals.length)subtotal(sheet,data.rows.some(row=>row.partial)?'已知总计':'总计',1,collectionTotals.map(row=>'F'+row),sumHours(data.rows),'FFFFD966')
  sheet.pageSetup.printArea=`A1:F${sheet.rowCount}`
  onProgress?.(70)
  for(const matrix of data.matrices){
    const target=workbook.addWorksheet(matrix.name,{views:[{state:'frozen',xSplit:1,ySplit:1}],pageSetup:{orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:1'}})
    target.columns=[{width:27.55},...matrix.columns.map(()=>({width:18.08}))]
    const heading=target.addRow([matrix.heading,...matrix.columns]);heading.height=52
    heading.eachCell(cell=>{cell.font={...font,bold:true,color:{argb:'FFFFFFFF'}};cell.fill=fill('FF223F70');cell.alignment={horizontal:'center',vertical:'middle',wrapText:true}})
    for(let index=0;index<matrix.rows.length;index++){
      const row=target.addRow([matrix.rows[index],...matrix.values[index]]);row.height=26
      row.eachCell({includeEmpty:true},(cell,column)=>{
        cell.font={...font};cell.alignment={horizontal:column===1?'left':'center',vertical:'middle',wrapText:true}
        if(column===1)return
        const value=matrix.values[index][column-2]
        cell.fill=fill(value==='○'?'FFFFF1E5':value===null?'FFF3F3F5':typeof value==='number'&&value>=4?'FF448ACA':typeof value==='number'&&value>=2?'FFADD0E8':'FFD8E8F8')
        if(typeof value==='number')cell.numFmt='0'
      })
    }
    target.pageSetup.printArea=`A1:${target.getColumn(target.columnCount).letter}${target.rowCount}`
  }
  detailSheet(workbook,data.details)
  reconciliationSheet(workbook,data)
  detailSheet(workbook,data.source_records,'仓库记录')
  if(data.mcap_files.length)detailSheet(workbook,data.mcap_files,'MCAP文件')
  onProgress?.(85)
  const bytes=new Uint8Array(await workbook.xlsx.writeBuffer())
  onProgress?.(100)
  return bytes
}
