import {test,expect} from '@playwright/test'
import fs from 'node:fs/promises'
import ExcelJS from 'exceljs'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import {taskDataRows,taskDataHours,groupDatasets} from '../../src/lib/data-domain.mjs'
const prefix=process.env.TEST_BASE_PATH||''
const snapshot=rawSnapshot as unknown as WorkbenchSnapshot
test('reviewed locating-pin B is searchable under its canonical task and produces one statistics row',async({page})=>{
  await page.goto(`${prefix}/tasks/?basis=publication`)
  await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill('xtac-umi-g1-insert-locating-pin-b')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody')).toContainText('插入定位销到孔位')
  await page.getByRole('button',{name:'数据统计',exact:true}).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody')).toContainText('insert-locating-pin')
  await expect(page.locator('tbody')).not.toContainText('insert-locating-pin-b')
  await expect(page.locator('tbody')).toContainText('发布汇总参考')
  const task=snapshot.tasks.find(task=>task.english_names?.includes('insert-locating-pin'))!
  const rows=taskDataRows(task,snapshot.datasets,{basis:'publication'})
  await expect(page.locator('tbody')).toContainText(taskDataHours(rows)!.toFixed(2))
})
test('other letter variants share their main task while original names stay searchable',async({page})=>{
  await page.goto(`${prefix}/tasks/`)
  for(const slug of ['xtac-umi-g1-remove-oring-a','xtac-umi-g1-install-compression-spring-b','xtac-umi-g1-arrange-desk-items-a','taccap-g1-operate-shoe-box-b']){
    await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill(slug)
    await expect(page.locator('tbody tr')).toHaveCount(1)
    const name=slug.replace(/^(xtac-umi-g1-|taccap-g1-)/,'').replace(/-[ab]$/,'')
    await expect(page.locator('tbody')).toContainText(name==='remove-oring'?'remove-o-ring':name)
  }
  await page.goto(`${prefix}/datasets/`)
  await page.getByLabel('采集模式',{exact:true}).selectOption('xtac-umi-g1')
  await page.getByLabel('搜索数据集').fill('clean-test-tube-turn-upside-down')
  const summaries=snapshot.datasets.filter(d=>d.platform==='inventory'&&d.collection_type==='带头显'&&d.repo_id.startsWith('clean-test-tube-turn-upside-down'))
  expect(summaries).toHaveLength(2)
  const group=groupDatasets(snapshot.datasets,snapshot.tasks,{mode:'xtac-umi-g1',query:'clean-test-tube-t'})
  await expect(page.getByTestId('dataset-count')).toContainText(`${new Set(group.flatMap(g=>g.used_dataset_ids)).size} 条统计记录`)
  await expect(page.getByTestId('dataset-count')).toContainText(summaries[0].duration!.total_hours.toFixed(2))
})
test('task names, ontology and collection mode/source breakdowns identify tasks',async({page})=>{
  await page.goto(`${prefix}/tasks/`)
  await expect(page.locator('tbody')).not.toContainText('XR-')
  await expect(page.locator('tbody').getByTestId('task-ontology-tags').first()).toContainText('场景域')
  await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill('arrange-desk-items')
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
  const splitRows=taskDataRows(task,snapshot.datasets,{mode:'xtac-umi-g1',split:true})
  await expect(page.locator('tbody tr')).toHaveCount(splitRows.length)
  for(const row of splitRows)await expect(page.locator('tbody')).toContainText(row.platform==='huggingface'?'HuggingFace':'ModelScope')
})
test('Excel export opens as a real workbook with typed hours and demand/mode fields',async({page})=>{
  await page.goto(`${prefix}/tasks/`)
  await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill('arrange-desk-items')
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
  expect(headers).toContain('场景域');expect(headers).toContain('任务族');expect(headers).toContain('操作物体');expect(headers).toContain('轨迹数');expect(headers).toContain('帧数')
  expect(sheet.getRow(2).getCell(headers.indexOf('内部标识')).value).toMatch(/^XR-/)
  expect(typeof sheet.getRow(2).getCell(headers.indexOf('数据时长(小时)')).value).toBe('number')
  expect(sheet.getRow(2).getCell(headers.indexOf('需求方')).value).toBe('千觉机器人')
  const file=sheet.getRow(2).getCell(headers.indexOf('需求来源文件')).value as string
  expect(file).toBeTruthy();expect(file).not.toMatch(/[\\/]/)
  const exportedHours=sheet.getRow(2).getCell(headers.indexOf('数据时长(小时)')).value as number
  const selectedTask=snapshot.tasks.find(t=>t.english_names?.includes('arrange-desk-items'))!
  for(const field of ['核心难点','信息闭环','市场等级','任务等级','规划组合等级（推算）','判定信号','成功判据','失败恢复','系统回写'])expect(headers).toContain(field)
  expect(sheet.getRow(2).getCell(headers.indexOf('核心难点')).value).toBe(selectedTask.tags.core_difficulties?.join('\n')||null)
  expect(sheet.getRow(2).getCell(headers.indexOf('市场等级')).value).toBe(selectedTask.market_grade||null)
  expect(sheet.getRow(2).getCell(headers.indexOf('任务等级')).value).toBe(selectedTask.task_tier||null)
  expect(exportedHours).toBeCloseTo(taskDataHours(taskDataRows(selectedTask,snapshot.datasets))!,6)
  await fs.mkdir('.cache/excel-qa',{recursive:true})
  await fs.copyFile((await downloaded.path())!,'.cache/excel-qa/tasks.xlsx')
})
