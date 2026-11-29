import {test,expect} from '@playwright/test'
import snapshot from '../../public/data/workbench.json'
const prefix=process.env.TEST_BASE_PATH||''
const readOnly=process.env.TEST_READ_ONLY==='true'
const statePattern=readOnly?'**/data/workbench.json*':'**/api/editor/state/'

test('checking an unchanged snapshot reports completion and schedules the next real check',async({page})=>{
  const now=new Date('2026-11-27T09:00:00Z')
  await page.clock.install({time:now})
  await page.clock.pauseAt(now)
  await page.goto(`${prefix}/`)
  const panel=page.getByTestId('snapshot-refresh')
  await expect(page.getByTestId('next-snapshot-check')).toBeHidden()
  await panel.getByText('更新详情',{exact:true}).click()
  await expect(page.getByTestId('next-snapshot-check')).toContainText('17:05:00')
  await page.getByRole('button',{name:'检查快照更新',exact:true}).click()
  await expect(panel).toContainText('已检查，暂无新快照')
  if(readOnly)await expect(panel).toContainText('本机平台自动采集未启用')
  await page.clock.fastForward('05:00')
  await expect(page.getByTestId('next-snapshot-check')).toContainText('17:10:00')
})

test('a newly published snapshot loads without requesting the data platforms',async({page})=>{
  await page.goto(`${prefix}/`)
  await expect(page.getByTestId('metric-规划任务')).toBeVisible()
  const updated={...snapshot,metadata:{...snapshot.metadata,generated_at:'2026-11-27T09:01:00Z'}}
  await page.route(statePattern,route=>route.fulfill({json:readOnly?updated:{snapshot:updated,revision:'new',base_revision:'new',stale:false,draft_count:0,changes:[],approved_file:'data/overrides/editor.json'}}))
  const platformRequests:string[]=[]
  page.on('request',request=>{if(/^https:\/\/(huggingface\.co|modelscope\.cn)\//.test(request.url()))platformRequests.push(request.url())})
  await page.getByRole('button',{name:'检查快照更新',exact:true}).click()
  await expect(page.getByTestId('snapshot-refresh')).toContainText('已载入新快照')
  await expect(page.getByTestId('next-snapshot-check')).toBeHidden()
  await page.getByTestId('snapshot-refresh').getByText('更新详情',{exact:true}).click()
  await expect(page.getByTestId('snapshot-refresh').getByText(/快照生成：/)).toBeVisible()
  await expect(page.getByTestId('snapshot-refresh')).toContainText('17:01:00')
  expect(platformRequests).toEqual([])
})

test('refresh information is confined to the overview and mobile details fit the screen',async({page})=>{
  await page.goto(`${prefix}/`)
  const panel=page.getByTestId('snapshot-refresh')
  await expect(panel.getByRole('button',{name:'检查快照更新',exact:true})).toBeVisible()
  await page.screenshot({path:'.cache/refresh-ui-qa/overview-desktop.png'})
  await page.setViewportSize({width:390,height:844})
  await expect(page.getByTestId('next-snapshot-check')).toBeHidden()
  await panel.getByText('更新详情',{exact:true}).click()
  const bounds=await panel.locator('.popover').boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(390)
  await page.screenshot({path:'.cache/refresh-ui-qa/overview-mobile-details.png'})
  await panel.getByText('更新详情',{exact:true}).click()
  await expect(page.getByTestId('next-snapshot-check')).toBeHidden()
  await page.screenshot({path:'.cache/refresh-ui-qa/overview-mobile.png'})
  for(const route of ['/tasks/','/datasets/','/mappings/','/ontology/','/gaps/']){
    await page.goto(`${prefix}${route}`)
    await expect(page.locator('main h1')).toBeVisible()
    await expect(panel).toHaveCount(0)
    await expect(page.getByRole('button',{name:'检查快照更新',exact:true})).toHaveCount(0)
  }
})
