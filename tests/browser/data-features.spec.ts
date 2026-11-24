import {test,expect} from '@playwright/test'
import fs from 'node:fs/promises'
import ExcelJS from 'exceljs'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import {taskDataRows,taskDataHours} from '../../src/lib/data-domain.mjs'
const prefix=process.env.TEST_BASE_PATH||''
const snapshot=rawSnapshot as unknown as WorkbenchSnapshot
test('reviewed locating-pin B is searchable under its canonical task and produces one statistics row',async({page})=>{
  await page.goto(`${prefix}/tasks/`)
  await page.getByPlaceholder('搜索任务名称、代码、场景...').fill('xtac-umi-g1-insert-locating-pin-b')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody')).toContainText('插入定位销到孔位')
  await page.getByRole('button',{name:'数据统计',exact:true}).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody')).toContainText('insert-locating-pin')
  await expect(page.locator('tbody')).not.toContainText('insert-locating-pin-b')
  await expect(page.locator('tbody')).toContainText('发布库优先')
  const variant=snapshot.datasets.find(d=>d.repo_id==='TacVerse/xtac-umi-g1-insert-locating-pin-b')!
  await expect(page.locator('tbody')).toContainText(variant.duration!.total_hours.toFixed(2))
})
test('XR identifiers, English names and collection mode/source breakdowns are visible',async({page})=>{
  await page.goto(`${prefix}/tasks/`)
  await expect(page.locator('tbody')).toContainText('XR-')
  await page.getByPlaceholder('搜索任务名称、代码、场景...').fill('arrange-desk-items')
  await expect(page.locator('tbody')).toContainText('arrange-desk-items')
  const task=snapshot.tasks.find(t=>t.english_names?.includes('arrange-desk-items'))!
  await page.getByLabel('采集模式',{exact:true}).selectOption('xtac-umi-g1')
  await page.getByLabel('统计来源',{exact:true}).selectOption('modelscope')
  const hours=taskDataHours(taskDataRows(task,snapshot.datasets,{mode:'xtac-umi-g1',platform:'modelscope'}))!
  await expect(page.locator('tbody tr').first()).toContainText(hours.toFixed(2))
  await page.getByLabel('采集模式',{exact:true}).selectOption('all')
  await page.getByLabel('统计来源',{exact:true}).selectOption('all')
  await page.getByRole('button',{name:'数据统计',exact:true}).click()
  await expect(page.locator('tbody')).toContainText('xtac-umi-g1')
  await expect(page.locator('tbody')).toContainText('taccap-g1')
  await page.getByLabel('采集模式',{exact:true}).selectOption('xtac-umi-g1')
  await expect(page.locator('tbody')).not.toContainText('taccap-g1')
  await page.getByLabel('拆分平台分别统计').check()
  await expect(page.locator('tbody')).toContainText('HuggingFace')
})
test('Excel export opens as a real workbook with typed hours and demand/mode fields',async({page})=>{
  await page.goto(`${prefix}/tasks/`)
  await page.getByPlaceholder('搜索任务名称、代码、场景...').fill('arrange-desk-items')
  await page.getByRole('button',{name:'导出',exact:true}).click()
  const promise=page.waitForEvent('download')
  await page.getByRole('button',{name:'导出为 Excel (.xlsx)',exact:true}).click()
  const downloaded=await promise
  const workbook=new ExcelJS.Workbook()
  await workbook.xlsx.readFile((await downloaded.path())!)
  expect(workbook.worksheets.map(s=>s.name)).toEqual(['任务汇总','按来源统计'])
  const sheet=workbook.getWorksheet('任务汇总')!
  expect(sheet.rowCount).toBeGreaterThan(1)
  const headers=sheet.getRow(1).values as string[]
  expect(headers).toContain('需求来源文件');expect(headers).toContain('采集模式');expect(headers).toContain('英文数据名')
  expect(sheet.getRow(2).getCell(headers.indexOf('内部标识')).value).toMatch(/^XR-/)
  expect(typeof sheet.getRow(2).getCell(headers.indexOf('数据时长(小时)')).value).toBe('number')
  await fs.mkdir('.cache/excel-qa',{recursive:true})
  await fs.copyFile((await downloaded.path())!,'.cache/excel-qa/tasks.xlsx')
})
