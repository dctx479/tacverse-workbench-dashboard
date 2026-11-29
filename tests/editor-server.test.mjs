import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {startEditor} from '../scripts/editor-server.mjs'
import {applyEdits} from '../scripts/editor-core.mjs'

const original=await fs.readFile(new URL('../public/data/workbench.json',import.meta.url),'utf8')
async function fixture(t){
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'workbench-editor-'))
  await fs.mkdir(path.join(root,'public/data'),{recursive:true});await fs.writeFile(path.join(root,'public/data/workbench.json'),original)
  const editor=await startEditor({root})
  t.after(async()=>{await new Promise(resolve=>editor.server.close(resolve));await fs.rm(root,{recursive:true,force:true})})
  const request=async(action,body,origin='http://localhost:3000')=>{
    const response=await fetch(`http://127.0.0.1:${editor.port}/api/editor/${action}`,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)})
    return {status:response.status,...await response.json()}
  }
  return {root,editor,request}
}
test('disk drafts survive restart, remain separate from published files, and commit only after confirmation',async t=>{
  const {root,editor,request}=await fixture(t)
  const state=await request('state'),id=state.snapshot.tasks[0].id
  const saved=await request('change',{revision:state.revision,operation:{kind:'task',id,values:{notes:'磁盘草稿'}}})
  assert.equal(saved.status,200);assert.ok(saved.draft_count>0)
  assert.equal(await fs.readFile(path.join(root,'public/data/workbench.json'),'utf8'),original)
  const other=await startEditor({root});t.after(()=>new Promise(resolve=>other.server.close(resolve)))
  const restarted=await (await fetch(`http://127.0.0.1:${other.port}/api/editor/state`)).json()
  assert.equal(restarted.snapshot.tasks.find(t=>t.id===id).notes,'磁盘草稿')
  const published=await request('publish',{revision:saved.revision})
  assert.equal(published.status,200);assert.equal(published.draft_count,0)
  const approved=JSON.parse(await fs.readFile(path.join(root,'data/overrides/editor.json'),'utf8'))
  assert.equal(approved.tasks[id].notes,'磁盘草稿')
  assert.equal(applyEdits(JSON.parse(original),approved).tasks.find(t=>t.id===id).notes,'磁盘草稿')
  assert.equal(JSON.parse(await fs.readFile(path.join(root,'public/data/workbench.json'),'utf8')).tasks.find(t=>t.id===id).notes,'磁盘草稿')
  assert.ok((await fs.readdir(path.join(root,'.cache/editor/history'))).length)
})
test('concurrent stale tabs, foreign origins and invalid edits cannot overwrite valid data',async t=>{
  const {request}=await fixture(t),state=await request('state'),id=state.snapshot.tasks[0].id
  const operation={kind:'task',id,values:{notes:'first'}}
  const first=await request('change',{revision:state.revision,operation});assert.equal(first.status,200)
  assert.equal((await request('change',{revision:state.revision,operation})).status,409)
  assert.equal((await request('change',{revision:first.revision,operation},'https://foreign.example')).status,403)
  assert.equal((await request('change',{revision:first.revision,operation:{kind:'dataset',id:state.snapshot.datasets[0].id,values:{size_bytes:999}}})).status,400)
  assert.equal((await request('state')).snapshot.tasks.find(t=>t.id===id).notes,'first')
})
test('source refresh makes an old draft stale and prevents publication until discarded',async t=>{
  const {root,request}=await fixture(t),state=await request('state')
  await request('change',{revision:state.revision,operation:{kind:'task',id:state.snapshot.tasks[0].id,values:{notes:'old'}}})
  const changed=JSON.parse(original);changed.metadata.generated_at='2026-11-25T00:00:00Z'
  await fs.writeFile(path.join(root,'public/data/workbench.json'),JSON.stringify(changed))
  const stale=await request('state');assert.equal(stale.stale,true)
  assert.equal((await request('publish',{revision:stale.revision})).status,409)
  const discarded=await request('discard',{revision:stale.revision});assert.equal(discarded.status,200);assert.equal(discarded.stale,false);assert.equal(discarded.draft_count,0)
})
test('production mode refuses to start a write service',async()=>{
  await assert.rejects(startEditor({root:process.cwd(),mode:'production'}),/正式展示模式/)
})

test('legacy and edited file paths stay private in API state, previews and confirmed snapshots',async t=>{
  const {root,request}=await fixture(t)
  const raw=JSON.parse(original),id=raw.tasks[0].id
  raw.tasks[0].demand_sources=[{name:'需求组',file:'C:\\Users\\jay\\private\\原始需求.xlsx',reference:'任务1',description:'',url:'file:///C:/private/原始需求.xlsx'}]
  raw.tasks[0].provenance[0].details.来源文件='\\\\wsl.localhost\\Ubuntu\\home\\private\\source.xlsx'
  await fs.writeFile(path.join(root,'public/data/workbench.json'),JSON.stringify(raw))
  const state=await request('state')
  assert.equal(state.snapshot.tasks[0].demand_sources[0].file,'原始需求.xlsx')
  assert.equal(state.snapshot.tasks[0].demand_sources[0].url,'')
  assert.doesNotMatch(JSON.stringify(state),/private[\\/]/)
  const saved=await request('change',{revision:state.revision,operation:{kind:'task',id,values:{demand_sources:[{name:'需求组',file:'D:\\private\\新需求.xlsx'}]}}})
  assert.equal(saved.status,200);assert.doesNotMatch(JSON.stringify(saved),/private[\\/]/)
  const published=await request('publish',{revision:saved.revision});assert.equal(published.status,200)
  const approved=JSON.parse(await fs.readFile(path.join(root,'data/overrides/editor.json'),'utf8'))
  assert.equal(approved.tasks[id].demand_sources[0].file,'新需求.xlsx')
  const publicData=await fs.readFile(path.join(root,'public/data/workbench.json'),'utf8')
  assert.doesNotMatch(publicData,/private[\\/]/)
})
