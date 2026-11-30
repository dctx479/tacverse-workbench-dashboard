import {test,expect} from '@playwright/test'
import ExcelJS from 'exceljs'
import fs from 'node:fs/promises'
import rawSnapshot from '../../public/data/workbench.json'
import {taskDataRows,datasetRecordType} from '../../src/lib/data-domain.mjs'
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
  await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill('调整投影仪支架位置并拧紧旋钮')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody td').nth(2)).toContainText('千觉')
  await expect(page.locator('tbody td').nth(2)).toContainText('默认采集方')
  await page.locator('tbody tr').click()
  const dialog=page.getByRole('dialog',{name:'任务详情'})
  await expect(dialog).toContainText('计入统计')
  await expect(dialog).toContainText('仅供追溯')
  const planning=snapshot.tasks.find(task=>task.name==='调整投影仪支架位置并拧紧旋钮')!
  const dataset=snapshot.datasets.find(d=>taskDataRows(planning,snapshot.datasets).flatMap(row=>row.dataset_ids).includes(d.id))!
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
test('cucumber task shows one logical data item with expandable source bindings',async({page})=>{
  const task=snapshot.tasks.find(task=>task.name==='黄瓜片放入培养皿')!
  const related=snapshot.datasets.filter(dataset=>task.related_datasets?.includes(dataset.id))
  const used=new Set(taskDataRows(task,snapshot.datasets).flatMap(row=>row.dataset_ids))
  await page.goto(`${prefix}/tasks/?task=${task.id}`)
  const dialog=page.getByRole('dialog',{name:'任务详情'})
  await expect(dialog.getByTestId('association-group')).toHaveCount(1)
  await expect(dialog.getByTestId('association-name')).toHaveText('add-cucumber-slices-to-petri-dish')
  await expect(dialog.getByTestId('association-name')).toHaveCount(1)
  await expect(dialog.getByTestId('association-group')).toContainText('当前统计')
  await expect(dialog.getByTestId('association-group')).toContainText('带日期采集批次')
  await expect(dialog.getByTestId('association-group')).toContainText('平台副本不重复累计')
  const bindings=dialog.getByTestId('association-binding')
  await expect(bindings.first()).not.toBeVisible()
  await dialog.locator('summary').filter({hasText:'展开记录明细'}).click()
  await expect(bindings).toHaveCount(related.length)
  await expect(bindings.first()).toBeVisible()
  await expect(dialog.getByTestId('association-group')).toContainText(`${related.filter(dataset=>dataset.platform!=='inventory').length} 条平台记录 · ${related.filter(dataset=>dataset.platform==='inventory').length} 条历史表记录`)
  for(const dataset of related){
    const binding=bindings.filter({has:page.getByRole('button',{name:`查看来源记录 ${dataset.repo_id}`,exact:true})})
    await expect(binding).toContainText(dataset.platform==='inventory'?'历史汇总表':datasetRecordType(dataset))
    await expect(binding).toContainText(used.has(dataset.id)?'计入统计':'仅供追溯')
  }
  await expect(dialog).not.toContainText('来源与用途')
  await expect(dialog).toContainText('任务来源原始记录')
  await dialog.getByRole('button',{name:'查看来源记录 add-cucumber-slices-to-petri-dish',exact:true}).click()
  await expect(page.getByRole('dialog',{name:'数据集详情'})).toBeVisible()
})
test('Xinyi task has one current authoritative demand source and preserves previous references in history',async({page})=>{
  await page.goto(`${prefix}/tasks/?task=task-cee29c082f952f19`)
  const dialog=page.getByRole('dialog',{name:'任务详情'})
  const demand=dialog.locator('section').filter({has:page.getByRole('heading',{name:'需求来源（数据需求方）',exact:true})})
  await expect(demand).toContainText('千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx')
  await expect(demand).not.toContainText('蓝字挑选50任务')
  await expect(demand).not.toContainText('outputs/')
  await expect(demand).not.toContainText('wsl.localhost')
  await dialog.locator('summary').filter({hasText:'历史来源与原始任务记录'}).click()
  await expect(dialog).toContainText('蓝字挑选50任务')
  await expect(dialog).not.toContainText('outputs/')
})
test('default table fits a desktop and English names remain visible without truncation',async({page})=>{
  await page.setViewportSize({width:1920,height:1080})
  await page.goto(`${prefix}/tasks/`)
  await expect(page.locator('tbody tr')).toHaveCount(20)
  const measurements=await page.evaluate(()=>{
    const table=document.querySelector('table')!,scroll=document.querySelector('[data-testid="task-table-scroll"]')!,slug=document.querySelector('tbody tr td:first-child div span')!
    return {tableWidth:table.getBoundingClientRect().width,containerWidth:scroll.getBoundingClientRect().width,header:getComputedStyle(document.querySelector('thead th')!).whiteSpace,slug:getComputedStyle(slug).whiteSpace,text:slug.textContent}
  })
  expect(measurements.tableWidth).toBeLessThanOrEqual(measurements.containerWidth+1)
  expect(measurements.header).toBe('nowrap');expect(measurements.slug).toBe('normal')
  expect(measurements.text).toContain(snapshot.tasks[0].english_names![0])
})
