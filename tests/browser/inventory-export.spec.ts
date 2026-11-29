import {test,expect} from '@playwright/test'
import ExcelJS from 'exceljs'
import fs from 'node:fs/promises'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import {prepareInventoryWorkbook} from '../../src/lib/inventory-export-data.mjs'
const snapshot=rawSnapshot as unknown as WorkbenchSnapshot
const prefix=process.env.TEST_BASE_PATH||''
const sheetNames=['场景分类','场景域 × 任务族','任务族 × 操作物体','场景域 × 操作物体','统计明细','口径对账','仓库记录']

test('inventory-format export is accessible on mobile without a clipped menu',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto(`${prefix}/datasets/`)
  await page.getByRole('button',{name:'导出存量汇总表',exact:true}).click()
  await expect(page.getByRole('button',{name:'导出原表历史存量表',exact:true})).toHaveCount(0)
  const menu=page.getByText('千觉机器人存量 · 4张原表＋明细、对账与仓库记录').locator('..')
  const bounds=await menu.boundingBox()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(390)
  await page.screenshot({path:'.cache/inventory-export-qa/mobile-menu.png'})
})

for(const basis of ['current','publication'] as const)test(`inventory-format Excel export preserves the four original sheets (${basis})`,async({page})=>{
  const expected=prepareInventoryWorkbook(snapshot,basis)
  await page.goto(`${prefix}/datasets/?query=整理桌面`)
  await page.getByRole('button',{name:'导出存量汇总表',exact:true}).click()
  await expect(page.getByText('千觉机器人存量 · 4张原表＋明细、对账与仓库记录')).toBeVisible()
  const pending=page.waitForEvent('download')
  await page.getByRole('button',{name:basis==='publication'?/导出发布汇总参考表/:/导出采集批次存量表/}).click()
  const download=await pending,workbook=new ExcelJS.Workbook()
  await fs.mkdir('.cache/inventory-export-qa',{recursive:true})
  await fs.copyFile((await download.path())!,`.cache/inventory-export-qa/${basis}.xlsx`)
  await workbook.xlsx.readFile((await download.path())!)
  expect(download.suggestedFilename()).toContain('TacVerse存量数据汇总表')
  expect(workbook.worksheets.map(sheet=>sheet.name)).toEqual([...sheetNames,...(expected.mcap_files.length?['MCAP文件']:[])])
  const sheet=workbook.getWorksheet('场景分类')!
  expect((sheet.getRow(1).values as unknown[]).slice(1)).toEqual(['采集类型','一级场景','二级场景','任务名称','数据集名称','时长(小时)'])
  let count=0
  const dataRows:number[]=[]
  sheet.eachRow(row=>{
    const label=String(row.getCell(1).value||'')
    if(row.number>1&&row.getCell(5).type!==ExcelJS.ValueType.Merge&&!String(row.getCell(3).value||'').includes('小计')&&typeof row.getCell(5).value==='string'&&!label.includes('合计')&&!label.includes('总计')){
      count++;dataRows.push(row.number);expect(row.getCell(6).value===null||typeof row.getCell(6).value==='number').toBe(true)
    }
  })
  expect(count).toBe(expected.rows.length)
  const total=sheet.getRow(sheet.rowCount).getCell(6)
  expect(Number(total.result)).toBeCloseTo(expected.rows.reduce((total,row)=>total+(row.hours||0),0),6)
  if(expected.metadata.unknown_items)expect(sheet.getRow(sheet.rowCount).getCell(1).value).toBe('已知总计')
  expect(sheet.views[0]).toMatchObject({state:'frozen',ySplit:1})
  expect(sheet.getRow(dataRows[0]).getCell(6).numFmt).toBe('0.00')
  expect(sheet.model.merges?.length).toBeGreaterThan(10)
  const details=workbook.getWorksheet('统计明细')!,audit=workbook.getWorksheet('口径对账')!
  expect(details.rowCount).toBe(expected.details.length+1)
  expect(details.getCell('A2').value).toBe('千觉机器人')
  const average=details.getCell('J2').value as ExcelJS.CellFormulaValue
  expect(average.formula).toContain('*3600/H2')
  expect(Number(average.result)).toBeCloseTo(Number(details.getCell('G2').value)*3600/Number(details.getCell('H2').value),6)
  expect(details.getRow(1).values).toEqual(expect.arrayContaining(['轨迹数','帧数','平均轨迹时长(秒)','采用仓库','数据格式']))
  expect(details.getRow(1).values).not.toEqual(expect.arrayContaining(['原表历史时长(小时)']))
  expect(String(audit.getCell('A5').value)).toContain('忽略其数据量')
  const auditTotal=audit.getRow(audit.rowCount)
  const auditValue=(column:number)=>auditTotal.getCell(column).result
  expect(Number(auditValue(4))-Number(auditValue(5))).toBe(Number(auditValue(6)))
  expect(Number(auditValue(7))).toBeCloseTo(expected.metadata.current_hours!,6)
  expect(Number(auditValue(8))).toBe(expected.reconciliation.reduce((sum,row)=>sum+Number(row['未统计批次数']),0))
  const sources=workbook.getWorksheet('仓库记录')!
  expect(sources.rowCount).toBeGreaterThan(details.rowCount)
  for(const row of details.getRows(2,details.rowCount-1)||[])expect(row.height).toBeLessThanOrEqual(409)
  expect(sources.getRow(1).values).toEqual(expect.arrayContaining(['当前统计采用','原始仓库或英文名','平台链接']))
  sources.eachRow((row,index)=>{if(index>1)expect(['HuggingFace','ModelScope']).toContain(row.getCell(4).value)})
  if(expected.mcap_files.length){
    const mcap=workbook.getWorksheet('MCAP文件')!
    expect(mcap.rowCount).toBe(expected.mcap_files.length+1)
    expect(mcap.getRow(1).values).toEqual(expect.arrayContaining(['消息数','录制时长(秒)','时长依据','版本']))
    const keys=(sources.getRow(1).values as string[])
    sources.eachRow((row,index)=>{if(index>1&&row.getCell(keys.indexOf('数据格式')).value==='MCAP / XHE')expect(row.getCell(keys.indexOf('帧数')).value).toBeNull()})
  }
  for(const [index,key] of (['scene_capability','capability_object','scene_object'] as const).entries()){
    const exported=workbook.getWorksheet(sheetNames[index+1])!,matrix=snapshot.taxonomy.matrices[key]
    expect(exported.rowCount).toBe(matrix.rows.length+1)
    expect((exported.getRow(1).values as unknown[]).slice(2)).toEqual(matrix.columns)
    for(let row=0;row<matrix.rows.length;row++)for(let column=0;column<matrix.columns.length;column++)expect(exported.getCell(row+2,column+2).value).toEqual(matrix.values[row][column])
  }
})
