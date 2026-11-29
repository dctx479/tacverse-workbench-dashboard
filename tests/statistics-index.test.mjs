import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {taskDataRows,createTaskDataIndex} from '../src/lib/data-domain.mjs'
const snapshot=JSON.parse(readFileSync(new URL('../public/data/workbench.json',import.meta.url),'utf8'))
const ordered=rows=>rows.toSorted((a,b)=>(a.collection_mode+a.english_name+a.platform).localeCompare(b.collection_mode+b.english_name+b.platform))
test('indexed statistics equal original calculations for all real tasks, modes and platforms',()=>{
  const index=createTaskDataIndex(snapshot.datasets)
  for(const task of snapshot.tasks){
    for(const options of [{},{mode:'xtac-umi-g1'},{mode:'taccap-g1'},{platform:'modelscope'},{platform:'huggingface',split:true}]){
      assert.deepEqual(ordered(taskDataRows(task,snapshot.datasets,{...options,index})),ordered(taskDataRows(task,snapshot.datasets,options)),task.code)
    }
  }
})
