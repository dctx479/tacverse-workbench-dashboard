import {test,expect,type Page} from '@playwright/test'
import rawSnapshot from '../../public/data/workbench.json'
import type {WorkbenchSnapshot} from '../../src/lib/snapshot'
import type {Dataset} from '../../src/lib/types'
import {groupDatasets} from '../../src/lib/data-domain.mjs'

const snapshot=rawSnapshot as unknown as WorkbenchSnapshot
const prefix=process.env.TEST_BASE_PATH||'',readOnly=process.env.TEST_READ_ONLY==='true'

// Synthetic indexed evidence exercises the UI even when the live source has
// no MCAP directories. It is only returned by this test's request route.
const fixture:Dataset={
  id:'mcap-ui-fixture',repo_id:'XenseRobotics/TacVerse-XHE/xtac-umi-g1-mcap-ui-fixture-261129',
  hub_repo_id:'XenseRobotics/TacVerse-XHE',hub_path:'xtac-umi-g1-mcap-ui-fixture-261129',statistics_role:'collection',
  name:'MCAP 验收样本',platform:'modelscope',collector:'qianjue',data_format:'mcap',
  layout:'mcap',status:'valid',episodes:1,total_frames:null,size_bytes:10485760,
  duration:{total_seconds:120,total_hours:120/3600},
  metadata:{created_at:'',last_modified:'',catalog_listing_status:'present',stats_basis:'mcap_indexed_recording_duration'},
  tags:{scene:[],capability:[],object:[],custom:[]},related_tasks:[],
  urls:{hub:'https://modelscope.cn/datasets/XenseRobotics/TacVerse-XHE'},
  provenance:[{file:'fixture.mcap',sheet:'MCAP indexed metadata'}],
  mcap:{known_seconds:120,message_count:400000,range_body_bytes:30000,range_requests:5,failed_files:[],files:[{
    path:'xtac-umi-g1-mcap-ui-fixture-261129/EP-fixture.xhe.mcap',revision:'a'.repeat(40),
    size_bytes:10485760,episode_id:'EP-fixture',duration_ns:120000000000,
    duration_basis:'xhe.episode.duration_ns',message_count:400000,channel_count:37,
    range_body_bytes:30000,range_requests:5,profile:'umi.dual.head-stereo',metadata_sha256:'b'.repeat(64),
  }]},
}

async function verifyMcapDetail(page:Page,record:Dataset){
  const slug=record.repo_id.split('/').at(-1)!
  await page.goto(`${prefix}/datasets/?platform=modelscope&query=${encodeURIComponent(slug)}`)
  const card=page.getByTestId('dataset-card').filter({has:page.getByTestId('data-format').filter({hasText:'MCAP / XHE'})}).first()
  await expect(card).toBeVisible()
  await page.screenshot({path:'.cache/mcap-qa/datasets.png'})
  await card.getByRole('button',{name:'查看数据与来源 →'}).click()
  const details=page.getByRole('dialog',{name:'数据聚合详情'}).locator('details').first()
  await details.locator('summary').click()
  await page.getByRole('button',{name:`查看来源记录 ${record.repo_id}`,exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'数据集详情'})
  await expect(dialog.getByTestId('data-format')).toHaveText('MCAP / XHE')
  await expect(dialog).toContainText('消息数')
  await expect(dialog).toContainText('不作为 LeRobot 帧数')
  if(record.mcap?.message_count!==null&&record.mcap?.message_count!==undefined)await expect(dialog).toContainText(record.mcap.message_count.toLocaleString('en-US'))
  await page.screenshot({path:'.cache/mcap-qa/details.png'})
  if(record.mcap?.files.length){
    await dialog.getByText('文件统计依据',{exact:true}).click()
    await expect(dialog).toContainText(record.mcap.files[0].duration_basis)
  }
}

test('MCAP fixture displays recording duration and messages independently of LeRobot frames',async({page})=>{
  const data=structuredClone(snapshot)
  data.datasets.push(structuredClone(fixture))
  data.metadata.statistics.total_datasets=data.datasets.length
  await page.route(readOnly?'**/data/workbench.json*':'**/api/editor/state/',route=>route.fulfill({json:readOnly?data:{snapshot:data,revision:'mcap-fixture',base_revision:'mcap-fixture',stale:false,draft_count:0,changes:[],approved_file:'data/overrides/editor.json'}}))
  await verifyMcapDetail(page,fixture)
  await expect(page.getByRole('dialog',{name:'数据集详情'})).toContainText('0.0333 小时')
  await expect(page.getByRole('dialog',{name:'数据集详情'})).toContainText('来源仓库：XenseRobotics/TacVerse-XHE')
})

test('live ModelScope statistics use active sources and exclude retired MCAP records',async({page})=>{
  const groups=groupDatasets(snapshot.datasets,snapshot.tasks,{platform:'modelscope'})
  const usedIds=new Set(groups.flatMap(group=>group.used_dataset_ids))
  for(const retired of snapshot.datasets.filter(dataset=>dataset.metadata.catalog_listing_status==='absent'))expect(usedIds.has(retired.id)).toBe(false)
  const record=snapshot.datasets.find(dataset=>dataset.data_format==='mcap'&&usedIds.has(dataset.id))
  if(record){await verifyMcapDetail(page,record);return}
  await page.goto(`${prefix}/datasets/?platform=modelscope`)
  await expect(page.getByTestId('dataset-count')).toContainText(`${usedIds.size} 条统计记录`)
  await expect(page.getByTestId('data-format').filter({hasText:'MCAP / XHE'})).toHaveCount(0)
})
