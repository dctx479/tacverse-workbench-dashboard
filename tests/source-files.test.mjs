import test from 'node:test'
import assert from 'node:assert/strict'
import {sourceFileName,sourceFileOptions,hideSourceFilePaths} from '../src/lib/source-files.mjs'

test('document references expose filenames for Windows, WSL, relative paths and signed URLs',()=>{
  for(const file of ['C:\\Users\\jay\\Downloads\\需求.xlsx','\\\\wsl.localhost\\Ubuntu-24.04\\home\\ubuntu\\需求.xlsx','千觉/outputs/需求.xlsx','https://example.test/private/%E9%9C%80%E6%B1%82.xlsx?signature=secret'])assert.equal(sourceFileName(file),'需求.xlsx')
  assert.equal(sourceFileName('[1] a/b/one.xlsx\n[2] C:\\files\\two.pdf'),'one.xlsx\ntwo.pdf')
  assert.equal(sourceFileName('需求.xlsx'),'需求.xlsx')
})

test('file bindings, historical references and export snapshots cannot contain original file locations',()=>{
  const snapshot={tasks:[{demand_sources:[{file:'C:\\private\\需求.xlsx',url:'file:///C:/private/需求.xlsx'}],provenance:[{file:'folder/source.xlsx',details:{来源文件:'\\\\wsl.localhost\\Ubuntu\\home\\file.xlsx'}}]}],metadata:{inputs:[{file:'folder/source.xlsx'}]}}
  hideSourceFilePaths(snapshot)
  assert.deepEqual(snapshot.tasks[0].demand_sources,[{file:'需求.xlsx',url:''}])
  assert.equal(snapshot.tasks[0].provenance[0].details.来源文件,'file.xlsx')
  assert.equal(JSON.stringify(snapshot).includes('private'),false)
  assert.deepEqual(sourceFileOptions(snapshot),['file.xlsx','source.xlsx','需求.xlsx'].sort((a,b)=>a.localeCompare(b,'zh-CN')))
  const before=JSON.stringify(snapshot);hideSourceFilePaths(snapshot);assert.equal(JSON.stringify(snapshot),before)
})
