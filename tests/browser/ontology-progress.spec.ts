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

test('Memories MC tasks export as completed with blank hours, episodes and frames',async({page})=>{
  await page.goto(`${prefix}/tasks/?query=Memories&sources=xinyi`)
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

test('highlighted Memories requirements are visible and export under Suzhou',async({page})=>{
  await page.goto(`${prefix}/tasks/?sources=suzhou&requesters=Memories`)
  const rows=page.locator('tbody tr')
  await expect(rows).toHaveCount(15)
  await expect(page.getByRole('button',{name:'移除筛选：采集方：苏州人才发展'})).toBeVisible()
  await rows.filter({hasText:'T01'}).getByRole('button',{name:/FPC 排线插入 ZIF 座/}).click()
  const dialog=page.getByRole('dialog',{name:'任务详情'})
  for(const label of ['计划中','Memories','苏州人才发展','PDF 第 3 页 · T01','双夹爪分工','0.5 mm 级对位'])await expect(dialog).toContainText(label)
  await dialog.getByRole('button',{name:'关闭任务详情'}).click()
  await page.getByRole('button',{name:'导出',exact:true}).click()
  const downloadEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'导出为 Excel (.xlsx)',exact:true}).click()
  const workbook=new ExcelJS.Workbook()
  await workbook.xlsx.readFile((await (await downloadEvent).path())!)
  const sheet=workbook.getWorksheet('任务汇总')!,headers=sheet.getRow(1).values as string[]
  expect(sheet.rowCount).toBe(16)
  const ids=[]
  for(let i=2;i<=sheet.rowCount;i++){
    const row=sheet.getRow(i)
    ids.push(row.getCell(headers.indexOf('需求任务编号')).text)
    expect(row.getCell(headers.indexOf('采集方')).text).toBe('苏州人才发展')
    expect(row.getCell(headers.indexOf('需求方')).text).toBe('Memories')
    expect(row.getCell(headers.indexOf('数据时长(小时)')).value).toBeNull()
  }
  expect(ids.sort()).toEqual(['T01','T02','T03','T04','T06','T07','T08','T09','T10','T11','T12','T16','T17','T18','T26'])
})

test('requester and collector filters combine and persist after reload',async({page})=>{
  await page.goto(`${prefix}/tasks/`)
  const requester=page.getByRole('group',{name:'需求方',exact:true}).getByRole('button',{name:'Memories',exact:true})
  const collectors=page.getByRole('group',{name:'采集方',exact:true})
  const assigned=collectors.getByRole('button',{name:'苏州人才发展',exact:true})
  const pending=collectors.getByRole('button',{name:'待分配',exact:true})
  const rows=page.locator('tbody tr')
  await requester.click()
  await expect(page.getByText(/当前 34 项/)).toBeVisible()
  await pending.click()
  await expect(rows).toHaveCount(10)
  await expect(page).toHaveURL(/sources=unassigned/)
  await page.reload()
  await expect(requester).toHaveAttribute('aria-pressed','true')
  await expect(pending).toHaveAttribute('aria-pressed','true')
  await expect(rows).toHaveCount(10)
  await expect(rows.filter({hasText:'T05'})).toContainText('布线板上走线并压进卡扣')
  await expect(rows.filter({hasText:'L04'})).toContainText('更换火花塞')
  await pending.click()
  await assigned.click()
  await expect(rows).toHaveCount(15)
  await expect(rows.filter({hasText:'T05'})).toHaveCount(0)
  await expect(rows.filter({hasText:'T01'})).toHaveCount(1)
  await assigned.click()
  await collectors.getByRole('button',{name:'星依智能',exact:true}).click()
  await expect(rows).toHaveCount(9)
  await expect(rows.filter({hasText:'MC001'})).toHaveCount(1)
  const xinyiTaskCount=tasks.filter(task=>task.source==='xinyi').length
  await page.getByRole('button',{name:'移除筛选：需求方：Memories',exact:true}).click()
  await expect(page.getByText(`当前 ${xinyiTaskCount} 项`)).toBeVisible()
})

test('advanced task fields filter demand codes, configuration and ontology axes',async({page})=>{
  await page.goto(`${prefix}/tasks/?requesters=Memories&sources=suzhou`)
  await page.getByRole('button',{name:'筛选',exact:true}).click()
  const configuration=page.getByRole('group',{name:'采集配置',exact:true})
  await configuration.getByLabel('搜索采集配置选项').fill('UMI + 触觉')
  await configuration.getByRole('button',{name:/^UMI \+ 触觉/}).click()
  const code=page.getByRole('group',{name:'需求任务编号',exact:true})
  await code.getByLabel('搜索需求任务编号选项').fill('T01')
  await code.getByRole('button',{name:'T01',exact:true}).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody')).toContainText('FPC 排线插入 ZIF 座')
  await page.getByRole('button',{name:'移除筛选：需求编号：T01',exact:true}).click()
  await page.getByRole('button',{name:'清除所有筛选'}).click()
  await page.getByRole('group',{name:'任务族',exact:true}).getByRole('button',{name:'柔性连接/理线',exact:true}).click()
  await page.getByRole('group',{name:'操作物体',exact:true}).getByRole('button',{name:'连接器/端子/线束',exact:true}).click()
  await expect(page.locator('tbody')).toContainText('塑料扎带穿过固定环')
  await expect(page.locator('tbody')).not.toContainText('FPC 排线插入 ZIF 座')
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
