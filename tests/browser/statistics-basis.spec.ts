import {test,expect} from '@playwright/test'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import {groupDatasets,inventoryStatistics,taskCollectionSummary,taskDatasetSelections} from '../../src/lib/data-domain.mjs'
const snapshot=rawSnapshot as unknown as WorkbenchSnapshot,prefix=process.env.TEST_BASE_PATH||''

test('overview displays separate Raw, publication and Samples totals',async({page})=>{
  await page.goto(`${prefix}/`)
  await expect(page.getByTestId('metric-存量时长')).toHaveText(`${inventoryStatistics(snapshot.datasets).hours.toFixed(2)} h`)
  await expect(page.getByTestId('metric-发布时长')).toHaveText(`${inventoryStatistics(snapshot.datasets,'publication').hours.toFixed(2)} h`)
  const seconds=snapshot.metadata.sample_collection?.items.flatMap(item=>typeof item.seconds==='number'?[item.seconds]:[])??[]
  await expect(page.getByTestId('metric-样本时长')).toHaveText(seconds.length?`${(seconds.reduce((sum,value)=>sum+value,0)/60).toFixed(2)} 分钟`:'未统计')
  await page.getByRole('link',{name:/TacVerse · 正式发布/}).click()
  await expect(page.getByRole('button',{name:'发布汇总参考',exact:true})).toHaveAttribute('aria-pressed','true')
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
test('a dated repository outside the Raw collection is traceable across datasets, tasks, mappings and gaps',async({page})=>{
  const scope=snapshot.metadata.tacverse_collections
  test.skip(!scope,'This snapshot predates collection membership')
  const raw=taskDatasetSelections(snapshot.tasks,snapshot.datasets)
  const published=taskDatasetSelections(snapshot.tasks,snapshot.datasets,{basis:'publication'})
  const members=new Set(scope?.raw.repo_ids)
  const match=snapshot.tasks.flatMap(task=>{
    if(published.get(task.id)?.size)return []
    const dataset=snapshot.datasets.find(record=>record.platform==='huggingface'&&!members.has(record.repo_id)&&raw.get(task.id)?.has(record.id))
    return dataset?[{task,dataset}]:[]
  })[0]
  test.skip(!match,'Current snapshot has no raw-only task with a dated repository outside the collection')
  const {task,dataset}=match!
  await page.goto(`${prefix}/mappings/?query=${encodeURIComponent(dataset.repo_id)}`)
  await page.getByRole('button',{name:'矩阵视图'}).click()
  await expect(page.locator('thead th').filter({hasText:'采集批次'}).first()).toBeVisible()
  await page.getByRole('button',{name:'列表视图'}).click()
  await page.getByRole('link',{name:dataset.repo_id,exact:true}).first().click()
  await expect(page.getByLabel('搜索数据集')).toHaveValue(dataset.repo_id)
  await page.getByRole('button',{name:'查看数据与来源 →'}).first().click()
  const group=page.getByRole('dialog',{name:'数据聚合详情'})
  await group.locator('summary').filter({hasText:'展开记录明细'}).first().click()
  const binding=group.getByTestId('association-binding').filter({has:page.getByRole('button',{name:`查看来源记录 ${dataset.repo_id}`,exact:true})})
  await expect(binding).toContainText('计入统计')
  await binding.getByRole('button').click()
  const detail=page.getByRole('dialog',{name:'数据集详情'})
  await expect(detail).toContainText('Raw 集合外日期批次')
  await detail.getByRole('link',{name:task.name,exact:true}).click()
  await expect(page.getByRole('dialog',{name:'任务详情'})).toContainText('Raw 原始采集')
  await page.goto(`${prefix}/tasks/?coverage=linked&query=${encodeURIComponent(dataset.repo_id)}`)
  await expect(page.locator('tbody')).toContainText(task.name)
  await page.goto(`${prefix}/gaps/`)
  await page.getByLabel('搜索未关联任务').fill(task.name)
  await expect(page.getByRole('heading',{name:task.name,exact:true})).toHaveCount(0)
  await page.getByRole('button',{name:'发布汇总参考',exact:true}).click()
  await expect(page.getByRole('link').filter({has:page.getByRole('heading',{name:task.name,exact:true})})).toHaveAttribute('href',/basis=publication/)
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
