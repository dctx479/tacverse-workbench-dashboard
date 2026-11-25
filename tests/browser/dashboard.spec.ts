import {test,expect} from '@playwright/test'
import fs from 'node:fs/promises'
import snapshot from '../../public/data/workbench.json'
const prefix=process.env.TEST_BASE_PATH||''
const url=(route:string)=>`${prefix}${route}`
const readOnly=process.env.TEST_READ_ONLY==='true'
const platformCount=(platform:string)=>snapshot.datasets.filter(d=>d.platform===platform).length
const statePattern=readOnly?'**/data/workbench.json':'**/api/editor/state/'
const stateBody=(value:unknown)=>readOnly?value:{snapshot:value,revision:'fixture',base_revision:'fixture',stale:false,draft_count:0,changes:[],approved_file:'data/overrides/editor.json'}
test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.clear())})

test('all routes render real snapshot without JavaScript errors',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
  page.on('console',message=>{if(message.text().includes('same key'))errors.push(message.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(`HTTP ${r.status()} ${r.url()}`)})
  for(const [route,title] of [['/','仪表盘总览'],['/tasks/','任务管理'],['/datasets/','数据集统计'],['/mappings/','任务与数据关联'],['/ontology/','本体标签体系'],['/gaps/','缺口分析']]){
    await page.goto(url(route));await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
    await expect(page.locator('main').getByRole('alert')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText('NaN')
  }
  await page.goto(url('/'));await expect(page.getByTestId('metric-规划任务')).toHaveText(String(snapshot.tasks.length))
  await expect(page.getByTestId('metric-存量记录')).toHaveText('189')
  await page.goto(url('/login/'));await expect(page.getByRole('heading',{name:'仪表盘总览'})).toBeVisible()
  expect(errors).toEqual([])
})

test('task search, detail, pagination, sorting, source and tag filters',async({page})=>{
  await page.goto(url('/tasks/'))
  await expect(page.locator('tbody tr')).toHaveCount(20)
  const first=await page.locator('tbody tr').first().innerText()
  await page.getByRole('button',{name:'下一页任务'}).click();await expect(page.locator('tbody tr').first()).not.toHaveText(first)
  await page.locator('thead').getByText('任务名称',{exact:true}).click()
  await page.getByPlaceholder('搜索任务名称、代码、场景...').fill('黄瓜片放入培养皿')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.locator('tbody tr').click();await expect(page.getByRole('dialog',{name:'任务详情'})).toContainText('三家公司246项任务汇总.xlsx')
  await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByPlaceholder('搜索任务名称、代码、场景...').fill('')
  await page.getByRole('button',{name:'筛选',exact:true}).click();await page.getByRole('button',{name:'博登',exact:true}).click()
  await expect(page.locator('tbody')).toContainText('博登')
  await expect(page.getByText(`当前 ${snapshot.tasks.filter(t=>t.sources.includes('boden')).length} 项`,{exact:false})).toBeVisible()
  await page.getByRole('button',{name:'清除所有筛选'}).click()
  await page.getByRole('button',{name:'精密插接',exact:true}).click()
  await expect(page.locator('tbody')).toContainText('精密插接')
  await page.getByRole('button',{name:'看板',exact:true}).click();await expect(page.locator('body')).toContainText('精密插接')
})

test('unapproved task has one active collector while historical companies stay traceable',async({page})=>{
  await page.goto(url('/tasks/'));await page.getByPlaceholder('搜索任务名称、代码、场景...').fill('折叠衣服')
  await page.getByRole('button',{name:'筛选',exact:true}).click()
  await page.getByRole('button',{name:'千觉',exact:true}).click();await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('button',{name:'千觉',exact:true}).click()
  await page.getByRole('button',{name:'星依',exact:true}).click();await expect(page.locator('tbody tr')).toHaveCount(0)
})

test('dataset platform/config filters, unknown size and traceable details',async({page})=>{
  await page.goto(url('/datasets/'));await expect(page.getByTestId('dataset-count')).toContainText('189 条')
  await page.getByLabel('采集模式',{exact:true}).selectOption('xtac-umi-g1');await expect(page.getByTestId('dataset-count')).toContainText('21 条')
  const headGroups=new Map(snapshot.datasets.filter(d=>d.platform==='inventory'&&d.collection_type==='带头显').map(d=>[d.english_name,d.duration?.total_hours||0]))
  await expect(page.getByTestId('dataset-count')).toContainText([...headGroups.values()].reduce((n,h)=>n+h,0).toFixed(2))
  await page.getByTestId('dataset-card').first().click()
  await page.getByRole('dialog').locator('summary').filter({hasText:'展开记录明细'}).first().click()
  await page.getByRole('button',{name:'查看来源记录 arrange-desk-items',exact:true}).click()
  await expect(page.getByRole('dialog')).toContainText('第')
  await page.getByRole('button',{name:'关闭数据集详情'}).click()
  await page.getByRole('button',{name:'关闭数据聚合详情'}).click()
  await page.getByRole('button',{name:`ModelScope (${platformCount('modelscope')})`,exact:true}).click()
  await expect(page.getByTestId('dataset-count')).toContainText(`${platformCount('modelscope')} 条`)
  await expect(page.getByTestId('dataset-card').first()).toContainText('未统计')
  await page.getByTestId('dataset-card').first().click()
  await page.getByRole('dialog').locator('summary').filter({hasText:'展开记录明细'}).first().click()
  await expect(page.getByRole('link',{name:'打开平台仓库'}).first()).toHaveAttribute('href',/^https:\/\/modelscope.cn\/datasets\/XenseRobotics\/TacVerse-Raw/)
  await page.getByRole('button',{name:'关闭数据聚合详情'}).click()
  await page.getByRole('button',{name:`HuggingFace (${platformCount('huggingface')})`,exact:true}).click();await expect(page.getByTestId('dataset-count')).toContainText(`${platformCount('huggingface')} 条`)
  await page.getByRole('button',{name:'本地 (0)',exact:true}).click();await expect(page.getByText('该来源尚未导入已核验的统计快照')).toBeVisible()
})

test('JSON and CSV export contain only filtered real records',async({page})=>{
  await page.goto(url('/tasks/'));await page.getByPlaceholder('搜索任务名称、代码、场景...').fill('黄瓜片放入培养皿')
  await page.getByRole('button',{name:'导出',exact:true}).click()
  const jp=page.waitForEvent('download');await page.getByRole('button',{name:'导出为 JSON'}).click()
  const jd=await jp,j=JSON.parse(await fs.readFile((await jd.path())!,'utf8'));expect(j).toHaveLength(1);expect(j[0].name).toBe(snapshot.tasks.find(t=>t.name==='黄瓜片放入培养皿'||t.aliases.includes('黄瓜片放入培养皿'))!.name);expect(j[0].provenance.length).toBeGreaterThan(0)
  await page.getByRole('button',{name:'导出',exact:true}).click();const cp=page.waitForEvent('download');await page.getByRole('button',{name:'导出为 CSV'}).click()
  const cd=await cp,csv=await fs.readFile((await cd.path())!,'utf8');expect(csv).toContain('黄瓜片放入培养皿');expect(csv).toContain('三家公司246项任务汇总.xlsx');expect(csv).not.toContain('[object Object]')
})

test('mapping draft persists after reload and updates gaps and overview',async({page})=>{
  test.skip(readOnly,'正式版无编辑操作')
  const task=snapshot.tasks.find(t=>t.related_datasets.length===0)!
  await page.goto(url('/mappings/'));await page.getByLabel('搜索关联任务').fill(task.name)
  await page.getByRole('button',{name:'编辑关联',exact:true}).first().click()
  await page.getByLabel('选择关联数据').selectOption(snapshot.datasets[0].id)
  await page.getByRole('button',{name:'添加关联',exact:true}).click();await page.getByRole('button',{name:'保存关联草稿'}).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload();await page.getByLabel('搜索关联任务').fill(task.name)
  await expect(page.locator('main')).toContainText('手工关联')
  await page.getByRole('link',{name:'总览',exact:true}).click();await expect(page.getByTestId('metric-已有关联')).toContainText(String(snapshot.metadata.statistics.total_mappings+1))
  await page.getByRole('link',{name:'缺口分析',exact:true}).click();await page.getByLabel('搜索未关联任务').fill(task.name);await expect(page.getByText('没有匹配的未关联任务')).toBeVisible()
  await page.getByRole('link',{name:'关联矩阵',exact:true}).click();await page.getByRole('button',{name:'清除本地关联草稿'}).click();await page.getByLabel('搜索关联任务').fill(task.name);await expect(page.locator('main')).toContainText('暂无确定关联')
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
  }
})
