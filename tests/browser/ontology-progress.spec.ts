import {test,expect} from '@playwright/test'
import snapshot from '../../public/data/workbench.json'
import {matchesOntologySelection,ontologyPairCounts} from '../../src/lib/ontology.mjs'
import type {Task} from '../../src/lib/types'
import ExcelJS from 'exceljs'
const prefix=process.env.TEST_BASE_PATH||''
const tasks=snapshot.tasks as unknown as Task[]

test('matrix cells show exact current counts and open task lists for all three views',async({page})=>{
  await page.setViewportSize({width:1100,height:900})
  await page.goto(`${prefix}/ontology/`)
  for(const [key,label,row,column] of [
    ['scene_capability','场景×任务族','scene','capability'],
    ['capability_object','任务族×物体','capability','object'],
    ['scene_object','场景×物体','scene','object'],
  ] as const){
    await page.getByRole('button',{name:label,exact:true}).click()
    const matrix=snapshot.taxonomy.matrices[key],counts=ontologyPairCounts(tasks,row,column)
    const table=page.getByRole('table',{name:label,exact:true})
    await expect(table.getByRole('columnheader')).toHaveCount(matrix.columns.length+1)
    expect(await table.evaluate(element=>element.scrollWidth<=element.clientWidth+1&&element.getBoundingClientRect().right<=window.innerWidth)).toBe(true)
    const pair=matrix.rows.flatMap(r=>matrix.columns.map(c=>({r,c,count:counts.get(JSON.stringify([r,c]))||0}))).find(pair=>pair.count>1&&pair.count<=25)!
    const expected=tasks.filter(task=>matchesOntologySelection(task,{[row]:pair.r,[column]:pair.c}))
    const button=page.getByRole('button',{name:new RegExp(`^${pair.r.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')} × ${pair.c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}：${pair.count} 个任务`)})
    await button.click()
    const dialog=page.getByRole('dialog',{name:'本体标签关联任务'})
    await expect(dialog.getByRole('heading',{name:`对应任务（${pair.count}）`})).toBeVisible()
    await expect(dialog.getByTestId('ontology-matched-task')).toHaveCount(pair.count)
    for(const task of expected)await expect(dialog.getByRole('link',{name:task.name,exact:true})).toHaveAttribute('href',`${prefix}/tasks/?task=${encodeURIComponent(task.id)}`)
    await dialog.getByLabel('搜索弹窗关联任务').fill(expected[0].code)
    await expect(dialog.getByTestId('ontology-matched-task')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(button).toBeFocused()
  }
})

test('zero-match references open an explicit empty list, also on mobile',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto(`${prefix}/ontology/`)
  const counts=ontologyPairCounts(tasks,'scene','capability'),matrix=snapshot.taxonomy.matrices.scene_capability
  const pair=matrix.rows.slice(1).flatMap(r=>matrix.columns.map(c=>({r,c}))).find(pair=>!counts.get(JSON.stringify([pair.r,pair.c])))!
  const rowSelector=page.getByLabel('查看矩阵行 · 场景域',{exact:true})
  await expect(rowSelector.locator('option')).toHaveCount(matrix.rows.length)
  await rowSelector.selectOption(pair.r)
  const cells=page.getByRole('list',{name:'场景×任务族',exact:true})
  await expect(cells.getByRole('button')).toHaveCount(matrix.columns.length)
  expect(await cells.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true)
  await page.getByRole('button',{name:`${pair.r} × ${pair.c}：0 个任务`,exact:false}).click()
  const dialog=page.getByRole('dialog',{name:'本体标签关联任务'})
  await expect(dialog).toContainText('当前清单中没有同时满足这些标签的任务')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await dialog.getByRole('button',{name:'关闭关联任务'}).click()
})

test('new Memories tasks show completion evidence, collector, labels and blank measurements',async({page})=>{
  const task=tasks.find(task=>task.source_key==='xinyi|MC006')!
  await page.goto(`${prefix}/tasks/?task=${task.id}`)
  const dialog=page.getByRole('dialog',{name:'任务详情'})
  for(const text of ['已完成','星依智能','Memories','MC006','采集数据量待补充','家庭台面/洗护'])await expect(dialog).toContainText(text)
  await dialog.getByText('查看每日映射依据（1 条）',{exact:true}).click()
  await expect(dialog).toContainText('场景清单更新')
})

test('all Memories tasks export as completed with blank hours, episodes and frames',async({page})=>{
  await page.goto(`${prefix}/tasks/?query=Memories`)
  await expect(page.locator('tbody tr')).toHaveCount(9)
  await expect(page.locator('tbody')).toContainText('MC001')
  await page.getByRole('button',{name:'导出',exact:true}).click()
  const downloadEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'导出为 Excel (.xlsx)',exact:true}).click()
  const download=await downloadEvent,workbook=new ExcelJS.Workbook()
  await workbook.xlsx.readFile((await download.path())!)
  const sheet=workbook.getWorksheet('任务汇总')!
  const header=sheet.getRow(1).values as string[]
  expect(sheet.rowCount).toBe(10)
  for(let i=2;i<=sheet.rowCount;i++){
    const row=sheet.getRow(i)
    expect(row.getCell(header.indexOf('状态')).value).toBe('已完成')
    expect(row.getCell(header.indexOf('采集方')).value).toBe('星依智能')
    expect(row.getCell(header.indexOf('需求方')).value).toBe('Memories')
    for(const key of ['数据时长(小时)','轨迹数','帧数'])expect(row.getCell(header.indexOf(key)).value).toBeNull()
  }
})

test('Xinyi status review shows verified dates and withdrawn completion in task details',async({page})=>{
  const lookup=(key:string)=>tasks.find(task=>task.source_key===`xinyi|${key}`)!
  const dialog=page.getByRole('dialog',{name:'任务详情'})
  await page.goto(`${prefix}/tasks/?task=${lookup('VT059').id}`)
  await expect(dialog.getByText('已完成',{exact:true})).toBeVisible()
  await expect(dialog.getByRole('region',{name:'采集状态校对'})).toContainText('已核实采集日 2026-10-30')
  await page.goto(`${prefix}/tasks/?task=${lookup('VT032').id}`)
  await expect(dialog.getByText('计划中',{exact:true})).toBeVisible()
  const review=dialog.getByRole('region',{name:'采集状态校对'})
  await expect(review).toContainText('撤回 11 月 27 日的完成登记')
  await review.getByText('查看逐条核验（1 条）',{exact:true}).click()
  await expect(review).toContainText('亮灯通电试验')
  await expect(review).toContainText('L3')
  await page.goto(`${prefix}/tasks/?task=${lookup('VT065').id}`)
  await expect(dialog.getByText('已合并',{exact:true})).toBeVisible()
  await expect(dialog.getByRole('region',{name:'采集状态校对'})).toContainText('已并入 VT027')
})
