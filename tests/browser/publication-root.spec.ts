import {test,expect} from '@playwright/test'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import type {Dataset} from '../../src/lib/types'
const prefix=process.env.TEST_BASE_PATH||'',readOnly=process.env.TEST_READ_ONLY==='true'

test('dated directories inside the unified publication repo stay out of stock and replace duplicate legacy references',async({page})=>{
  const data=structuredClone(rawSnapshot) as unknown as WorkbenchSnapshot
  const make=(id:string,repo_id:string,frames:number):Dataset=>({id,repo_id,name:'publication-fixture',platform:'huggingface',collector:'qianjue',data_format:'lerobot',layout:'dataset',status:'valid',episodes:2,total_frames:frames,duration:{total_hours:frames/30/3600,total_seconds:frames/30},size_bytes:null,metadata:{created_at:'',last_modified:'',stats_fps:30,catalog_listing_status:'present'},tags:{scene:[],capability:[],object:[],custom:[]},related_tasks:[],urls:{hub:'https://huggingface.co/datasets/'+repo_id},provenance:[]})
  const batch=make('publication-fixture-batch','TacVerse/taccap-g1-publication-fixture-261128',108000)
  const legacy=make('publication-fixture-legacy','TacVerse/taccap-g1-publication-fixture',324000)
  const root={...make('publication-fixture-root','TacVerse/TacVerse/taccap-g1/taccap-g1-publication-fixture-261129',216000),hub_repo_id:'TacVerse/TacVerse',hub_path:'taccap-g1/taccap-g1-publication-fixture-261129',statistics_role:'publication' as const}
  data.datasets.push(batch,legacy,root)
  data.metadata.statistics.total_datasets=data.datasets.length
  await page.route(readOnly?'**/data/workbench.json*':'**/api/editor/state/',route=>route.fulfill({json:readOnly?data:{snapshot:data,revision:'publication-fixture',base_revision:'publication-fixture',stale:false,draft_count:0,changes:[],approved_file:'data/overrides/editor.json'}}))
  await page.goto(`${prefix}/datasets/?query=publication-fixture`)
  await expect(page.getByTestId('dataset-count')).toContainText('1 条统计记录')
  await expect(page.getByTestId('dataset-count')).toContainText('1.00 小时')
  await page.getByRole('button',{name:'发布汇总参考',exact:true}).click()
  await expect(page.getByTestId('dataset-count')).toContainText('1 条统计记录')
  await expect(page.getByTestId('dataset-count')).toContainText('2.00 小时')
  await page.getByRole('button',{name:'查看数据与来源 →'}).click()
  await page.getByRole('button',{name:`查看数据集 ${root.repo_id}`,exact:true}).click()
  await expect(page.getByRole('dialog',{name:'数据集详情'})).toContainText(root.repo_id)
  await expect(page.getByRole('dialog',{name:'数据集详情'})).toContainText('发布汇总')
})
