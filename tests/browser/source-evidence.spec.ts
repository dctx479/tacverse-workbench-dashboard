import {test,expect} from '@playwright/test'
import snapshot from '../../public/data/workbench.json'
const prefix=process.env.TEST_BASE_PATH||''

test('overview separates authoritative task sources from reference workbooks',async({page})=>{
  await page.goto(`${prefix}/`)
  await expect(page.getByRole('heading',{name:'平台数据来源',exact:true})).toBeVisible()
  await expect(page.locator('body')).not.toContainText('DSH')
  const evidence=page.locator('section').filter({has:page.getByRole('heading',{name:'任务来源依据',exact:true})})
  const references=page.locator('section').filter({has:page.getByRole('heading',{name:'补充参考',exact:true})})
  for(const file of Object.values(snapshot.metadata.source_policy.authoritative))await expect(evidence).toContainText(file)
  for(const file of snapshot.metadata.source_policy.references){await expect(evidence).not.toContainText(file);await expect(references).toContainText(file)}
  await expect(page.getByTestId('metric-规划任务')).toHaveText(String(snapshot.tasks.length))
})

test.describe('platform refresh timestamps',()=>{
test.use({timezoneId:'America/Los_Angeles'})
test('platform timestamps reflect successful record updates in Beijing time even for partial refreshes',async({page})=>{
  await page.goto(`${prefix}/`)
  const format=(value:string)=>new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})
  for(const platform of ['huggingface','modelscope'] as const){
    const records=snapshot.datasets.filter(d=>d.platform===platform&&d.metadata.catalog_listing_status!=='absent')
    const times=records.map(d=>d.metadata.catalog_refreshed_at).filter((time):time is string=>!!time).sort((a,b)=>Date.parse(b)-Date.parse(a))
    const source=page.getByTestId(`platform-source-${platform}`)
    await expect(source).toContainText(`最近元数据更新：${format(times[0])}（北京时间）`)
    await expect(source).toContainText(`${records.length} 条当前目录`)
    const result=snapshot.metadata.platform_refresh.platforms[platform]
    await expect(source).toContainText(`${result.succeeded||0} 成功 / ${result.failed||0} 失败`)
    if(result.status==='partial'){
      const original=snapshot.metadata.catalog_sources.find(s=>s.platform===platform)!
      await expect(source).toContainText(`缓存基准时间：${format(original.refreshed_at)}`)
      await expect(source).toContainText('部分更新')
    }
  }
})
})
test('Boden keeps both ball-return tasks with basketball and pool contexts',async({page})=>{
  await page.goto(`${prefix}/tasks/?sources=boden&query=${encodeURIComponent('归位球类')}`)
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await expect(page.locator('tbody')).toContainText('篮球馆')
  await expect(page.locator('tbody')).toContainText('桌球')
  await expect(page.getByTestId('task-summary-count')).toHaveText('2')
  await page.getByRole('button',{name:'移除筛选：搜索：归位球类'}).click()
  await expect(page.getByTestId('task-summary-count')).toHaveText('50')
  await expect(page.locator('tbody')).toContainText('博登智能')
})
test('Xinyi planning has no Qianjue stock statistics or copied English names',async({page})=>{
  await page.goto(`${prefix}/tasks/?sources=xinyi&query=${encodeURIComponent('叠毛巾')}`)
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody')).toContainText('星依智能')
  await expect(page.locator('tbody')).not.toContainText('fold-towel')
  await expect(page.getByTestId('task-summary-hours')).toHaveText('未统计')
  await page.goto(`${prefix}/datasets/`)
  await page.getByText('采集批次与发布参考有什么区别？').click()
  await expect(page.getByRole('region',{name:'存量统计口径'})).toContainText('千觉机器人')
  await expect(page.getByRole('region',{name:'存量统计口径'})).toContainText('两个口径不相加')
  await expect(page.getByRole('region',{name:'存量统计口径'})).toContainText('忽略原表数据量')
  await expect(page.getByRole('region',{name:'存量统计口径'})).not.toContainText('原表历史口径')
})
test('current task demand evidence uses the company source workbook, never a reference',async({page})=>{
  for(const company of ['qianjue','xinyi','boden'] as const){
    const task=snapshot.tasks.find(task=>task.source===company)!
    await page.goto(`${prefix}/tasks/?task=${task.id}`)
    const dialog=page.getByRole('dialog',{name:'任务详情'})
    const demand=dialog.locator('section').filter({has:page.getByRole('heading',{name:'需求来源（数据需求方）',exact:true})})
    await expect(demand).toContainText(snapshot.metadata.source_policy.authoritative[company])
    for(const file of snapshot.metadata.source_policy.references)await expect(demand).not.toContainText(file)
    await dialog.locator('summary').filter({hasText:'历史来源与原始任务记录'}).click()
    if(task.provenance.some(origin=>'role' in origin&&origin.role==='reference'))await expect(dialog).toContainText('补充参考，不作为来源依据')
  }
})
