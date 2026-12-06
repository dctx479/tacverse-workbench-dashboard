import {test,expect} from '@playwright/test'
import snapshot from '../../public/data/workbench.json'
const prefix=process.env.TEST_BASE_PATH||'',readOnly=process.env.TEST_READ_ONLY==='true'

test('an unknown batch cannot hide known hours, episodes or frames in table, mobile cards or detail',async({page})=>{
  const data=structuredClone(snapshot)
  const task=data.tasks.find(task=>task.source==='qianjue')!
  const template=data.datasets.find(dataset=>dataset.platform==='huggingface'&&!dataset.hub_repo_id)!
  const make=(id:string,date:string,known:boolean)=>({...template,id,repo_id:`TacVerse/xtac-umi-g1-partial-fixture-${date}`,name:'partial-fixture',collector:'qianjue',statistics_role:'collection',data_format:'lerobot',episodes:known?4:null,total_frames:known?108000:null,duration:known?{total_hours:1,total_seconds:3600}:undefined,metadata:{...template.metadata,stats_fps:30,catalog_listing_status:'present'},related_tasks:[task.id]})
  Object.assign(task,{name:'部分统计验证',english_names:['partial-fixture'],english_names_mode:'manual',related_datasets:['partial-known','partial-unknown']})
  data.datasets.push(make('partial-known','261128',true) as typeof template,make('partial-unknown','261129',false) as typeof template)
  data.metadata.statistics.total_datasets=data.datasets.length
  await page.route(readOnly?'**/data/workbench.json*':'**/api/editor/state/',route=>route.fulfill({json:readOnly?data:{snapshot:data,revision:'fixture',base_revision:'fixture',stale:false,draft_count:0,changes:[],approved_file:'data/overrides/editor.json'}}))
  await page.goto(`${prefix}/tasks/?query=${encodeURIComponent('部分统计验证')}`)
  const row=page.locator('tbody tr')
  await expect(row).toHaveCount(1)
  await expect(row.getByTestId('data-format')).toHaveText('LeRobot')
  await expect(row.locator('td').nth(4)).toContainText('1.00')
  await expect(row.locator('td').nth(4)).toContainText('已知部分')
  await expect(row.locator('td').nth(5)).toContainText('108,000')
  await expect(row.locator('td').nth(5)).toContainText('4')
  await page.getByRole('button',{name:'部分统计验证',exact:true}).first().click()
  await expect(page.getByRole('dialog',{name:'任务详情'})).toContainText('1.00 小时 · 4 条轨迹')
  await expect(page.getByRole('dialog',{name:'任务详情'})).toContainText('已知部分')
  await page.getByRole('button',{name:'关闭任务详情'}).click()
  await page.setViewportSize({width:390,height:844})
  await expect(page.getByTestId('task-mobile-list')).toContainText('1.00 小时')
  await expect(page.getByTestId('task-mobile-list')).toContainText('已知部分')
})
