import {test,expect} from '@playwright/test'
import snapshot from '../../public/data/workbench.json'
const prefix=process.env.TEST_BASE_PATH||''

test('MCAP badge, recording duration and message evidence are visible without a LeRobot frame count',async({page})=>{
  const record=snapshot.datasets.find(dataset=>'data_format' in dataset&&dataset.data_format==='mcap')
  expect(record,'Refreshed snapshot should include actual MCAP data').toBeTruthy()
  const english=record!.repo_id.split('/').at(-1)!.replace(/^(xtac-umi-g1-|taccap-g1-)/,'').replace(/-\d{6}$/,'')
  await page.goto(`${prefix}/datasets/?platform=modelscope&query=${encodeURIComponent(english)}`)
  const card=page.getByTestId('dataset-card').filter({has:page.getByTestId('data-format').filter({hasText:'MCAP / XHE'})}).first()
  await expect(card).toBeVisible()
  await page.screenshot({path:'.cache/mcap-qa/datasets.png'})
  await card.getByRole('button',{name:'查看数据与来源 →'}).click()
  const details=page.getByRole('dialog',{name:'数据聚合详情'}).locator('details').first()
  await details.locator('summary').click()
  await page.getByRole('button',{name:`查看来源记录 ${record!.repo_id}`,exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'数据集详情'})
  await expect(dialog.getByTestId('data-format')).toHaveText('MCAP / XHE')
  await expect(dialog).toContainText('消息数')
  await expect(dialog).toContainText('不作为 LeRobot 帧数')
  await page.screenshot({path:'.cache/mcap-qa/details.png'})
  await dialog.getByText('文件统计依据',{exact:true}).click()
  await expect(dialog).toContainText('xhe.episode.duration_ns')
})
