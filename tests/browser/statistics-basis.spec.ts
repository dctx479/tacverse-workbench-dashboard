import {test,expect} from '@playwright/test'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import {groupDatasets,inventoryStatistics,taskCollectionSummary} from '../../src/lib/data-domain.mjs'
const snapshot=rawSnapshot as unknown as WorkbenchSnapshot,prefix=process.env.TEST_BASE_PATH||''

test('overview switches disjoint batch stock and publication reference totals',async({page})=>{
  await page.goto(`${prefix}/`)
  await expect(page.getByTestId('metric-存量时长')).toHaveText(`${inventoryStatistics(snapshot.datasets).hours.toFixed(2)} h`)
  await page.getByRole('button',{name:'发布汇总参考',exact:true}).click()
  await expect(page.getByTestId('metric-存量时长')).toHaveText(`${inventoryStatistics(snapshot.datasets,'publication').hours.toFixed(2)} h`)
  await expect(page.getByText('无日期发布参考',{exact:true})).toBeVisible()
})
test('dataset basis is restored from URL and all displayed rows use the selected basis',async({page})=>{
  await page.goto(`${prefix}/datasets/`)
  const collection=groupDatasets(snapshot.datasets,snapshot.tasks)
  await expect(page.getByTestId('dataset-count')).toContainText(`${collection.reduce((sum,g)=>sum+(g.known_hours??0),0).toFixed(2)} 小时`)
  await page.getByRole('button',{name:'发布汇总参考',exact:true}).click()
  await expect(page).toHaveURL(/basis=publication/)
  await page.reload()
  await expect(page.getByRole('button',{name:'发布汇总参考',exact:true})).toHaveAttribute('aria-pressed','true')
  const published=groupDatasets(snapshot.datasets,snapshot.tasks,{basis:'publication'})
  await expect(page.getByTestId('dataset-count')).toContainText(`${published.reduce((sum,g)=>sum+(g.known_hours??0),0).toFixed(2)} 小时`)
})
test('task summaries and table metrics follow the same basis switch',async({page})=>{
  await page.goto(`${prefix}/tasks/?sources=qianjue`)
  const tasks=snapshot.tasks.filter(t=>t.sources.includes('qianjue'))
  const check=async(basis:'collection'|'publication')=>{
    const expected=taskCollectionSummary(tasks,snapshot.datasets,{basis})
    await expect(page.getByTestId('task-summary-hours')).toHaveText(`${expected.hours!.toFixed(2)} h`)
  }
  await check('collection')
  await page.getByRole('button',{name:'发布汇总参考',exact:true}).click()
  await check('publication')
  await page.getByRole('button',{name:'数据统计',exact:true}).click()
  await expect(page.locator('tbody')).toContainText('发布汇总参考')
  await expect(page.locator('tbody')).not.toContainText('日期批次去重')
})
