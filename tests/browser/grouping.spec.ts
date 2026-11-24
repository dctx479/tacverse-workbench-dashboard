import {test,expect} from '@playwright/test'
import ExcelJS from 'exceljs'
import fs from 'node:fs/promises'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
const snapshot=rawSnapshot as unknown as WorkbenchSnapshot
const prefix=process.env.TEST_BASE_PATH||''

test('same Chinese name shares one card with both English names and mode filtering',async({page})=>{
  await page.goto(`${prefix}/datasets/`)
  await page.getByLabel('搜索数据集').fill('整理打印纸堆')
  await expect(page.getByTestId('dataset-card')).toHaveCount(1)
  const card=page.getByTestId('dataset-card')
  await expect(card).toContainText('organize-printing-paper-stack')
  await expect(card).toContainText('organize-printing-papers-stack')
  const rows=snapshot.datasets.filter(d=>d.platform==='inventory'&&d.name==='整理打印纸堆')
  const hours=rows.reduce((sum,d)=>sum+d.duration!.total_hours,0)
  await expect(card).toContainText(hours.toFixed(2)+' h')
  await page.getByLabel('采集模式',{exact:true}).selectOption('xtac-umi-g1')
  await expect(page.getByTestId('dataset-card')).toHaveCount(0)
  await page.getByLabel('采集模式',{exact:true}).selectOption('taccap-g1')
  await expect(page.getByTestId('dataset-card')).toHaveCount(1)
  await page.getByLabel('搜索数据集').fill('整理桌面小物件')
  await page.getByLabel('采集模式',{exact:true}).selectOption('all')
  await expect(page.getByTestId('dataset-card')).toHaveCount(1)
  await expect(page.getByTestId('dataset-card')).toContainText('带头显')
  await expect(page.getByTestId('dataset-card')).toContainText('不带头显')
  await page.getByLabel('采集模式',{exact:true}).selectOption('xtac-umi-g1')
  await expect(page.getByTestId('dataset-card')).not.toContainText('不带头显')
})
test('association details show readable sources, selected statistics and collector demand defaults',async({page})=>{
  await page.goto(`${prefix}/tasks/`)
  await page.getByPlaceholder('搜索任务名称、代码、场景...').fill('调整投影仪支架位置并拧紧旋钮')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody td').nth(1)).toContainText('千觉')
  await expect(page.locator('tbody td').nth(1)).toContainText('默认采集方')
  await page.locator('tbody tr').click()
  const dialog=page.getByRole('dialog',{name:'任务详情'})
  await expect(dialog).toContainText('用于统计')
  await expect(dialog).toContainText('来源追溯')
  const dataset=snapshot.datasets.find(d=>d.repo_id==='TacVerse/taccap-g1-adjust-projector-stand')!
  await expect(dialog.getByText(dataset.id,{exact:true})).toHaveCount(0)
  await dialog.getByRole('button',{name:'查看数据集 '+dataset.repo_id,exact:true}).click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page.getByRole('dialog',{name:'数据集详情'})).toBeVisible()
  await expect(page.getByRole('link',{name:'访问数据平台'})).toHaveAttribute('href',dataset.urls.hub)
  await page.getByRole('button',{name:'关闭数据集详情'}).click()
  await expect(page.getByRole('dialog',{name:'任务详情'})).toBeVisible()
  await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0)
})
test('dataset Excel exports one grouped row and retains both original source names',async({page})=>{
  await page.goto(`${prefix}/datasets/`)
  await page.getByLabel('搜索数据集').fill('整理打印纸堆')
  await expect(page.getByTestId('dataset-card')).toHaveCount(1)
  await page.getByRole('button',{name:'导出',exact:true}).click()
  const promise=page.waitForEvent('download')
  await page.getByRole('button',{name:'导出为 Excel (.xlsx)',exact:true}).click()
  const downloaded=await promise,workbook=new ExcelJS.Workbook()
  await workbook.xlsx.readFile((await downloaded.path())!)
  expect(workbook.worksheets.map(s=>s.name)).toEqual(['同名任务汇总','来源明细'])
  const sheet=workbook.getWorksheet('同名任务汇总')!,headers=sheet.getRow(1).values as string[]
  expect(sheet.rowCount).toBe(2)
  const english=sheet.getRow(2).getCell(headers.indexOf('英文数据名')).value as string
  expect(english).toContain('organize-printing-paper-stack');expect(english).toContain('organize-printing-papers-stack')
  const expected=snapshot.datasets.filter(d=>d.platform==='inventory'&&d.name==='整理打印纸堆').reduce((sum,d)=>sum+d.duration!.total_hours,0)
  expect(sheet.getRow(2).getCell(headers.indexOf('数据时长(小时)')).value).toBeCloseTo(expected,6)
  expect(workbook.getWorksheet('来源明细')!.rowCount).toBeGreaterThan(3)
  await fs.mkdir('.cache/excel-qa',{recursive:true});await fs.copyFile((await downloaded.path())!,'.cache/excel-qa/datasets.xlsx')
})
