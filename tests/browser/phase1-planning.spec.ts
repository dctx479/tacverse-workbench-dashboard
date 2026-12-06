import {test,expect} from '@playwright/test'
import raw from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import {taskTagValues} from '../../src/lib/phase1-planning.mjs'
import {matchesOntologySelection} from '../../src/lib/ontology.mjs'
const snapshot=raw as unknown as WorkbenchSnapshot,prefix=process.env.TEST_BASE_PATH||''

test('planning rules, capability slices and bridge candidates all use the current task list',async({page})=>{
  await page.goto(`${prefix}/ontology/`)
  const panel=page.getByRole('region',{name:'Phase1规划分析'})
  const planning=snapshot.metadata.phase1_planning!
  await expect(panel.getByRole('heading',{name:`有桥缺口候选（${planning.candidate_count}）`,exact:true})).toBeVisible()
  await panel.getByText('规划规则与待补标签',{exact:true}).click()
  await expect(panel).toContainText('13 场景 × 17 任务族 × 16 物体 = 3536 格')
  await expect(panel).toContainText('不自动选满或分配小时')
  await panel.getByText('UMI 任务扩充规划',{exact:true}).click()
  await expect(panel).toContainText('博登首批 50 项、星依首批 50 项')
  await expect(panel).not.toContainText('EGO')
  await panel.getByRole('button',{name:'展开能力切片',exact:true}).click()
  const task=snapshot.tasks.find(task=>taskTagValues(task,'scene').length&&task.tags.capability.length&&task.tags.object.length)!
  const scene=taskTagValues(task,'scene')[0],capability=task.tags.capability[0],object=task.tags.object[0]
  await panel.getByLabel('能力切片任务族').selectOption(capability)
  const expected=snapshot.tasks.filter(task=>matchesOntologySelection(task,{scene,capability,object}))
  await panel.getByRole('button',{name:`${scene} × ${capability} × ${object}：${expected.length} 个任务`,exact:true}).click()
  await expect(page.getByRole('dialog',{name:'本体标签关联任务'}).getByRole('heading',{name:`对应任务（${expected.length}）`})).toBeVisible()
  await page.keyboard.press('Escape')
  await panel.getByLabel('候选市场等级').selectOption('A')
  await expect(panel).toContainText(`共 ${planning.candidate_market_grades.A} 项`)
  const candidate=planning.candidates.find(item=>item.market_grade==='A')!
  await panel.locator('summary').filter({hasText:`${candidate.scene} × ${candidate.capability} × ${candidate.object}`}).click()
  const evidence=panel.getByRole('list',{name:'桥接依据'})
  await expect(evidence.getByRole('button')).toHaveCount(candidate.bridges)
  const first=evidence.getByRole('button').first()
  const count=(await first.innerText()).match(/(\d+) 个任务/)![1]
  await first.click()
  await expect(page.getByRole('dialog',{name:'本体标签关联任务'}).getByRole('heading',{name:`对应任务（${count}）`})).toBeVisible()
})

test('all source scenes, separate difficulties and closures are visible in task details and label queries',async({page})=>{
  const task=snapshot.tasks.find(task=>taskTagValues(task,'scene').length>1&&task.tags.information_closure?.length)!
  await page.goto(`${prefix}/tasks/?task=${task.id}`)
  const detail=page.getByRole('dialog',{name:'任务详情'})
  for(const tag of [...taskTagValues(task,'scene'),...(task.tags.core_difficulties||[]),...(task.tags.information_closure||[])])await expect(detail).toContainText(tag)
  for(const text of ['市场等级（人工）','任务等级','规划组合等级（推算）','闭环采集与验收'])await expect(detail).toContainText(text)
  await expect(detail.getByRole('region',{name:'闭环验收协议'})).toContainText('待补充／待明确适用')
  await page.goto(`${prefix}/ontology/`)
  const tree=page.getByRole('region',{name:'本体标签分类'})
  await tree.getByRole('button',{name:new RegExp(`^${task.tags.information_closure![0]}`)}).click()
  const dialog=page.getByRole('dialog',{name:'本体标签关联任务'})
  const expected=snapshot.tasks.filter(t=>t.tags.information_closure?.includes(task.tags.information_closure![0]))
  await expect(dialog.getByRole('heading',{name:`对应任务（${expected.length}）`})).toBeVisible()
})

test('planning is usable on mobile and never converts candidates into data records',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto(`${prefix}/ontology/`)
  const panel=page.getByRole('region',{name:'Phase1规划分析'})
  await panel.getByRole('button',{name:'展开能力切片'}).click()
  await panel.getByLabel('搜索规划候选').fill('不存在的物体')
  await expect(panel).toContainText('当前筛选没有候选')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({path:'.cache/ontology-qa/phase1-mobile.png',fullPage:true})
})
