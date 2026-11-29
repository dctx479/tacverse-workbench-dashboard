import {test,expect} from '@playwright/test'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import {taskDataRows,taskDataMetrics,taskCollectionSummary} from '../../src/lib/data-domain.mjs'
const snapshot=rawSnapshot as unknown as WorkbenchSnapshot
const prefix=process.env.TEST_BASE_PATH||''
const task=snapshot.tasks.find(task=>task.english_names?.includes('add-cucumber-slices-to-petri-dish'))!
const path=`${prefix}/tasks/?query=add-cucumber-slices-to-petri-dish`

test('task identity combines the name, English name and three ontology dimensions without a required ID',async({page})=>{
  await page.goto(path)
  const row=page.locator('tbody tr')
  await expect(row).toHaveCount(1)
  await expect(row).not.toContainText(task.code)
  const identity=row.getByTestId('task-identity')
  await expect(identity).toContainText(task.name)
  await expect(identity).toContainText('add-cucumber-slices-to-petri-dish')
  await expect(identity).toContainText(task.tags.scene_domain)
  await expect(identity).toContainText(task.tags.capability[0])
  await expect(identity).toContainText(task.tags.object[0])
  for(const label of ['场景域','任务族','操作物体'])await expect(identity).toContainText(label)
  const metric=taskDataMetrics(taskDataRows(task,snapshot.datasets))
  await expect(row).toContainText(metric.hours!.toFixed(2))
  if(metric.episodes!==null)await expect(row).toContainText(metric.episodes.toLocaleString())
  await identity.getByRole('button',{name:task.name,exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'任务详情'})
  await expect(dialog.getByRole('heading',{name:'本体标签',exact:true})).toBeVisible()
  const internal=dialog.locator('details').filter({has:page.locator('summary').filter({hasText:'内部标识（可选）'})})
  await expect(internal.locator('p')).not.toBeVisible()
  await internal.locator('summary').click();await expect(internal).toContainText(task.code)
})
test('ontology and actual collection statistics remain present across board and statistics views',async({page})=>{
  await page.goto(path)
  await page.getByRole('button',{name:'看板',exact:true}).click()
  const board=page.locator('article').filter({has:page.getByTestId('task-identity')})
  await expect(board).toHaveCount(1)
  await expect(board).toContainText(task.tags.object[0])
  await expect(board).not.toContainText(task.code)
  await expect(board).toContainText('数据时长')
  await page.getByRole('button',{name:'数据统计',exact:true}).click()
  await expect(page.locator('tbody').getByTestId('task-ontology-tags').first()).toContainText(task.tags.scene_domain)
  await expect(page.locator('tbody')).not.toContainText(task.code)
  await expect(page.locator('tbody')).toContainText('日期批次去重')
})
test('summary follows mode/source filters and stays deduplicated when platform rows are split',async({page})=>{
  await page.goto(`${prefix}/tasks/?query=arrange-desk-items`)
  const selected=snapshot.tasks.filter(task=>task.english_names?.includes('arrange-desk-items'))
  await page.getByLabel('采集模式',{exact:true}).selectOption('xtac-umi-g1')
  const summary=taskCollectionSummary(selected,snapshot.datasets,{mode:'xtac-umi-g1'})
  await expect(page.getByTestId('task-summary-count')).toHaveText(String(selected.length))
  await expect(page.getByTestId('task-summary-hours')).toHaveText(`${summary.hours!.toFixed(2)} h`)
  await page.getByLabel('拆分平台分别统计').check()
  await expect(page.getByTestId('task-summary-hours')).toHaveText(`${summary.hours!.toFixed(2)} h`)
  await page.getByLabel('统计来源',{exact:true}).selectOption('modelscope')
  const source=taskCollectionSummary(selected,snapshot.datasets,{mode:'xtac-umi-g1',platform:'modelscope'})
  await expect(page.getByTestId('task-summary-hours')).toHaveText(source.hours===null?'未统计':`${source.hours.toFixed(2)} h`)
})
test('mobile cards show ontology and metrics and permit expanding long task tags',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  const tagged=snapshot.tasks.find(task=>task.tags.capability.length>2||task.tags.object.length>2)!
  await page.goto(`${prefix}/tasks/?query=${encodeURIComponent(tagged.name)}`)
  const card=page.getByTestId('task-mobile-list').locator('article').filter({hasText:tagged.name}).first()
  await expect(card.getByTestId('task-ontology-tags')).toBeVisible()
  await expect(card).not.toContainText(tagged.code)
  const expand=card.getByRole('button',{name:/展开其余 .* 个本体标签/})
  await expand.click()
  for(const tag of [...tagged.tags.capability,...tagged.tags.object])await expect(card.getByTestId('task-ontology-tags')).toContainText(tag)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(392)
  await page.screenshot({path:'.cache/optimization-qa/task-information-mobile.png',fullPage:true})
})
