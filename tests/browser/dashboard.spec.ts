import {test,expect} from '@playwright/test'
import fs from 'node:fs/promises'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import {groupDatasets,inventoryStatistics} from '../../src/lib/data-domain.mjs'
const snapshot=rawSnapshot as unknown as WorkbenchSnapshot
const prefix=process.env.TEST_BASE_PATH||''
const url=(route:string)=>`${prefix}${route}`
const readOnly=process.env.TEST_READ_ONLY==='true'
const platformCount=(platform:string)=>inventoryStatistics(snapshot.datasets.filter(d=>d.platform===platform)).records
const statePattern=readOnly?'**/data/workbench.json*':'**/api/editor/state/'
const stateBody=(value:unknown)=>readOnly?value:{snapshot:value,revision:'fixture',base_revision:'fixture',stale:false,draft_count:0,changes:[],approved_file:'data/overrides/editor.json'}
test.beforeEach(async({page})=>{await page.addInitScript(()=>{
  const auth=localStorage.getItem('workbench-auth')
  localStorage.clear()
  if(auth)localStorage.setItem('workbench-auth',auth)
})})

test('all routes render real snapshot without JavaScript errors',async({page})=>{
  test.setTimeout(120000) // The development server compiles routes on the first visit.
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
  page.on('console',message=>{if(message.text().includes('same key'))errors.push(message.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(`HTTP ${r.status()} ${r.url()}`)})
  for(const [route,title] of [['/','仪表盘总览'],['/tasks/','任务管理'],['/datasets/','数据集统计'],['/samples/','Sample 样本统计'],['/mappings/','任务与数据关联'],['/ontology/','本体标签体系'],['/gaps/','缺口分析']]){
    await page.goto(url(route));await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
    await expect(page.locator('main').getByRole('alert')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText('NaN')
    if(route==='/samples/'&&snapshot.metadata.sample_collection?.listed_at){
      await expect(page.getByTestId('sample-repositories')).toHaveText(snapshot.metadata.sample_collection.items.length.toLocaleString('zh-CN'))
    }
  }
  await page.goto(url('/'));await expect(page.getByTestId('metric-规划任务')).toHaveText(String(snapshot.tasks.length))
  await expect(page.getByTestId('metric-存量记录')).toHaveText(String(inventoryStatistics(snapshot.datasets).records))
  await page.goto(url('/login/'));await expect(page.getByRole('heading',{name:'仪表盘总览'})).toBeVisible()
  expect(errors).toEqual([])
})

test('Samples has independent totals and keeps known measurements visible on mobile',async({page})=>{
  const data=structuredClone(snapshot)
  const items=[{repo_id:'TacVerse/sample-known',frames:3600,episodes:2,fps:30,seconds:120,capture:{
    capture_date:'2026-11-17',streams:[
      {name:'observation.images.head_left',width:1280,height:960,fps:30,codec:'h264'},
      {name:'observation.images.left_wrist',width:1920,height:1080},
      {name:'observation.images.left_tactile_left',width:700,height:400}]}},
    {repo_id:'TacVerse/sample-missing-metadata',error:'HTTP 404'},
    {repo_id:'TacVerse/sample-ego',frames:108000,episodes:20,seconds:3600}]
  data.metadata.sample_collection={attempted_at:data.metadata.generated_at,listed_at:data.metadata.generated_at,items}
  await page.route(statePattern,route=>route.fulfill({json:stateBody(data)}))
  await page.setViewportSize({width:390,height:844})
  await page.goto(url('/samples/'))
  await expect(page.getByTestId('sample-repositories')).toHaveText('2')
  await expect(page.getByTestId('sample-total-episodes')).toHaveText('2')
  await expect(page.getByTestId('sample-total-frames')).toHaveText('3,600')
  await expect(page.getByTestId('sample-total-seconds')).toHaveText('2.00 分钟')
  await expect(page.getByRole('link',{name:'TacVerse/sample-ego',exact:true})).toHaveCount(0)
  await expect(page.getByRole('link',{name:items[0].repo_id})).toHaveAttribute('href','https://huggingface.co/datasets/'+items[0].repo_id)
  for(const value of ['1280×960','1920×1080','700×400','2026-11-17']){
    await expect(page.getByText(value,{exact:true}).filter({visible:true})).toBeVisible()
  }
  await page.getByText('采集配置详情',{exact:true}).click()
  await expect(page.getByText('1280×960 · 30 FPS · h264',{exact:true})).toBeVisible()
  await expect(page.getByText('元数据未统计（HTTP 404）')).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('task search, detail, pagination, sorting, source and tag filters',async({page})=>{
  await page.goto(url('/tasks/'))
  await expect(page.locator('tbody tr')).toHaveCount(20)
  const first=await page.locator('tbody tr').first().innerText()
  await page.getByRole('button',{name:'下一页任务'}).click();await expect(page.locator('tbody tr').first()).not.toHaveText(first)
  await page.locator('thead').getByText('任务信息',{exact:true}).click()
  await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill('黄瓜片放入培养皿')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.locator('tbody tr').click();await expect(page.getByRole('dialog',{name:'任务详情'})).toContainText('三家公司246项任务汇总.xlsx')
  await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill('')
  await page.getByRole('group',{name:'采集方',exact:true}).getByRole('button',{name:'博登智能',exact:true}).click()
  await expect(page.locator('tbody')).toContainText('博登')
  await expect(page.getByText(`当前 ${snapshot.tasks.filter(t=>t.sources.includes('boden')).length} 项`,{exact:false})).toBeVisible()
  await page.getByRole('button',{name:'清除所有筛选'}).click()
  await page.getByRole('button',{name:'筛选',exact:true}).click()
  await page.getByRole('group',{name:'任务族',exact:true}).getByRole('button',{name:'精密插接',exact:true}).click()
  await expect(page.locator('tbody')).toContainText('精密插接')
  await page.getByRole('button',{name:'看板',exact:true}).click();await expect(page.locator('body')).toContainText('精密插接')
})

test('unapproved task has one active collector while historical companies stay traceable',async({page})=>{
  await page.goto(url('/tasks/'));await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill('折叠衣服')
  const collectors=page.getByRole('group',{name:'采集方',exact:true})
  await collectors.getByRole('button',{name:'千觉机器人',exact:true}).click();await expect(page.locator('tbody tr')).toHaveCount(1)
  await collectors.getByRole('button',{name:'千觉机器人',exact:true}).click()
  await collectors.getByRole('button',{name:'星依智能',exact:true}).click();await expect(page.locator('tbody tr')).toHaveCount(0)
})

test('dataset platform/config filters, unknown size and traceable details',async({page})=>{
  const assertCount=async(platform='inventory',mode='all')=>{const groups=groupDatasets(snapshot.datasets,snapshot.tasks,{platform,mode});const ids=new Set(groups.flatMap(g=>g.used_dataset_ids));await expect(page.getByTestId('dataset-count')).toContainText(`${ids.size} 条统计记录`);await expect(page.getByTestId('dataset-count')).toContainText(groups.reduce((sum,g)=>sum+(g.known_hours??0),0).toFixed(2))}
  await page.goto(url('/datasets/'));await assertCount()
  await page.getByLabel('采集模式',{exact:true}).selectOption('xtac-umi-g1');await assertCount('inventory','xtac-umi-g1')
  await page.getByTestId('dataset-card').first().click()
  await page.getByRole('dialog').locator('summary').filter({hasText:'展开记录明细'}).first().click()
  await page.getByRole('button',{name:'查看来源记录 arrange-desk-items',exact:true}).click()
  await expect(page.getByRole('dialog')).toContainText('第')
  await page.getByRole('button',{name:'关闭数据集详情'}).click()
  await page.getByRole('button',{name:'关闭数据聚合详情'}).click()
  await page.getByRole('button',{name:`ModelScope (${platformCount('modelscope')})`,exact:true}).click()
  await assertCount('modelscope')
  await expect(page.getByTestId('dataset-card').first()).toBeVisible()
  await page.getByTestId('dataset-card').first().click()
  await page.getByRole('dialog').locator('summary').filter({hasText:'展开记录明细'}).first().click()
  await expect(page.getByRole('link',{name:'打开平台仓库'}).first()).toHaveAttribute('href',/^https:\/\/modelscope.cn\/datasets\/XenseRobotics\/TacVerse-Raw/)
  await page.getByRole('button',{name:'关闭数据聚合详情'}).click()
  await page.getByRole('button',{name:`HuggingFace (${platformCount('huggingface')})`,exact:true}).click();await assertCount('huggingface')
  await page.getByRole('button',{name:'本地 (0)',exact:true}).click();await expect(page.getByText('该来源尚未导入已核验的统计快照')).toBeVisible()
})

test('JSON and CSV export contain only filtered real records',async({page})=>{
  await page.goto(url('/tasks/'));await page.getByRole('searchbox',{name:'搜索任务',exact:true}).fill('黄瓜片放入培养皿')
  await page.getByRole('button',{name:'导出',exact:true}).click()
  const jp=page.waitForEvent('download');await page.getByRole('button',{name:'导出为 JSON'}).click()
  const jd=await jp,j=JSON.parse(await fs.readFile((await jd.path())!,'utf8'));expect(j).toHaveLength(1);expect(j[0].name).toBe(snapshot.tasks.find(t=>t.name==='黄瓜片放入培养皿'||t.aliases.includes('黄瓜片放入培养皿'))!.name);expect(j[0].provenance.length).toBeGreaterThan(0)
  await page.getByRole('button',{name:'导出',exact:true}).click();const cp=page.waitForEvent('download');await page.getByRole('button',{name:'导出为 CSV'}).click()
  const cd=await cp,csv=await fs.readFile((await cd.path())!,'utf8');expect(csv).toContain('黄瓜片放入培养皿');expect(csv).toContain('三家公司246项任务汇总.xlsx');expect(csv).not.toContain('[object Object]')
})

test('mapping draft persists after reload and updates gaps and overview',async({page})=>{
  test.skip(readOnly,'正式版无编辑操作')
  const task=snapshot.tasks.find(t=>t.source==='qianjue')!
  await page.goto(url('/mappings/'));await page.getByLabel('搜索关联任务').fill(task.name)
  await page.getByRole('button',{name:'编辑关联',exact:true}).first().click()
  const extra=inventoryStatistics(snapshot.datasets).rows.flatMap(row=>row.selected)
    .find(dataset=>!(task.related_datasets??[]).includes(dataset.id)&&!(task.english_names??[]).includes(dataset.english_name??''))!
  await page.getByLabel('搜索待关联数据').fill(extra.repo_id)
  await page.getByLabel('选择关联数据').selectOption(extra.id)
  await page.getByRole('button',{name:'添加关联',exact:true}).click();await page.getByRole('button',{name:'保存关联草稿'}).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload();await page.getByLabel('搜索关联任务').fill(task.name)
  await page.getByLabel('搜索关联任务').fill(extra.repo_id)
  await expect(page.getByRole('link',{name:extra.repo_id,exact:true}).first()).toBeVisible()
  await expect(page.getByText('（手工关联）',{exact:false}).first()).toBeVisible()
  await page.getByRole('link',{name:'总览',exact:true}).click();await expect(page.getByTestId('metric-已有关联')).toContainText(String(snapshot.metadata.statistics.total_mappings))
  await page.getByRole('link',{name:'缺口分析',exact:true}).click();await page.getByLabel('搜索未关联任务').fill(task.name);await expect(page.getByText('没有匹配的未关联任务')).toBeVisible()
  await page.getByRole('link',{name:'关联矩阵',exact:true}).click();await page.getByRole('button',{name:'清除本地关联草稿'}).click();await page.getByLabel('搜索关联任务').fill(task.name);await expect(page.locator('main')).not.toContainText(extra.repo_id)
})

test('sparse mapping matrix paginates columns and opens editor',async({page})=>{
  await page.goto(url('/mappings/'));await page.getByRole('button',{name:'矩阵视图'}).click()
  await expect(page.locator('tbody tr')).toHaveCount(20);await expect(page.locator('thead th')).toHaveCount(13)
  await page.getByRole('button',{name:'后一组数据'}).click();await expect(page.getByText(/数据列 2/)).toBeVisible()
  if(!readOnly){await page.locator('tbody button').first().click();await expect(page.getByRole('dialog',{name:'编辑关联'})).toBeVisible()}
  else await expect(page.locator('tbody button')).toHaveCount(0)
})

test('missing or malformed JSON shows actionable error and retry works',async({page})=>{
  await page.route(statePattern,r=>r.fulfill({status:404,body:'missing'}))
  await page.goto(url('/tasks/'));await expect(page.locator('main').getByRole('alert')).toContainText('HTTP 404')
  await page.unroute(statePattern);await page.getByRole('button',{name:'重试加载'}).click();await expect(page.locator('tbody tr')).toHaveCount(20)
  await page.route(statePattern,r=>r.fulfill({json:stateBody({...snapshot,tasks:[{...snapshot.tasks[0],tags:null}]})}))
  await page.reload();await expect(page.locator('main').getByRole('alert')).toContainText('格式不兼容')
})

test('empty snapshot renders empty states without invented fallback data',async({page})=>{
  const empty={...snapshot,tasks:[],datasets:[],mappings:[],metadata:{...snapshot.metadata,statistics:{...snapshot.metadata.statistics,total_tasks:0,total_datasets:0,total_mappings:0,stock_records:0,inventory_hours:0,coverage_rate:0}}}
  await page.route(statePattern,r=>r.fulfill({json:stateBody(empty)}))
  await page.goto(url('/'));await expect(page.getByTestId('metric-规划任务')).toHaveText('0')
  await page.getByRole('link',{name:'任务管理',exact:true}).click();await expect(page.getByText('没有找到匹配的任务')).toBeVisible()
  await page.getByRole('link',{name:'缺口分析',exact:true}).click();await expect(page.getByText('没有匹配的未关联任务')).toBeVisible();await expect(page.locator('body')).not.toContainText('NaN')
})

test('mobile navigation and all pages remain readable without document overflow',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:'dark'})
  for(const route of ['/','/tasks/','/datasets/','/mappings/','/ontology/','/gaps/']){
    await page.goto(url(route));await expect(page.getByRole('heading',{level:1})).toBeVisible()
    const size=await page.evaluate(()=>({width:window.innerWidth,scroll:document.documentElement.scrollWidth}))
    expect(size.scroll).toBeLessThanOrEqual(size.width+2)
    if(route==='/mappings/'||route==='/gaps/'){
      const bounds=await page.getByRole('textbox').first().boundingBox()
      expect(bounds!.width).toBeGreaterThan(280)
    }
    if(route==='/mappings/'){
      const first=page.locator('main h2').first().locator('..')
      const expand=first.locator('details').first()
      await expect(expand.locator('div')).not.toBeVisible()
      await expand.locator('summary').click()
      await expect(expand.locator('div')).toBeVisible()
    }
  }
  const navigation=page.getByRole('navigation',{name:'主导航'})
  const menu=page.getByRole('button',{name:'打开导航'})
  await expect(navigation.getByRole('link',{name:'任务管理',exact:true})).not.toBeVisible()
  await menu.click()
  await expect(navigation.getByRole('link',{name:'任务管理',exact:true})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await expect(menu).toHaveAttribute('aria-expanded','false')
  await menu.click()
  await navigation.getByRole('link',{name:'任务管理',exact:true}).click()
  await expect(page.getByRole('heading',{name:'任务管理',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'打开导航'})).toHaveAttribute('aria-expanded','false')
  await page.getByRole('button',{name:'导出',exact:true}).click()
  const exportMenu=page.getByRole('button',{name:'导出为 JSON'}).locator('..')
  const bounds=await exportMenu.boundingBox()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(390)
})
