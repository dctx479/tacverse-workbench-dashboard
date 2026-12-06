import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matchesOntologySelection,ontologyPairCounts,refreshOntologyCounts} from '../src/lib/ontology.mjs'
const snapshot=JSON.parse(readFileSync('public/data/workbench.json','utf8'))
test('all matrix task counts agree with the filtered current list',()=>{
  for(const [view,row,column] of [['scene_capability','scene','capability'],['capability_object','capability','object'],['scene_object','scene','object']]){
    const matrix=snapshot.taxonomy.matrices[view],counts=ontologyPairCounts(snapshot.tasks,row,column)
    for(const r of matrix.rows)for(const c of matrix.columns){
      assert.equal(counts.get(JSON.stringify([r,c]))||0,snapshot.tasks.filter(task=>matchesOntologySelection(task,{[row]:r,[column]:c})).length)
    }
  }
})
test('duplicate labels count a task once, and all selected dimensions must match',()=>{
  const task={tags:{scene_domain:'scene',capability:['a','a','b'],object:['object','object']}}
  assert.equal(ontologyPairCounts([task],'capability','object').get('["a","object"]'),1)
  assert.equal(matchesOntologySelection(task,{scene:'scene',capability:'a',object:'missing'}),false)
})
test('taxonomy counts are recomputed when task tags change',()=>{
  const copy=structuredClone(snapshot),label=copy.taxonomy.dimensions.scenes.domains[0]
  copy.tasks[0].tags.scene_domain=label.name
  refreshOntologyCounts(copy)
  assert.equal(label.task_count,copy.tasks.filter(task=>matchesOntologySelection(task,{scene:label.name})).length)
})
