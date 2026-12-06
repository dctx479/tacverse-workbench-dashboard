import fs from 'node:fs/promises'
import {applyEdits,emptyEdits} from './editor-core.mjs'
import {datasetIdentity,enrichSnapshot} from '../src/lib/data-domain.mjs'
import {canAssignDataset} from '../src/lib/companies.mjs'
import {isOutsideTaskStatistics} from '../src/lib/platform-statistics.mjs'
import {applyTaskHistory} from './task-progress.mjs'

const [snapshotPath,catalogPath,outputPath=snapshotPath,editorPath='data/overrides/editor.json']=process.argv.slice(2)
const snapshot=JSON.parse(await fs.readFile(snapshotPath,'utf8'))
const catalog=JSON.parse(await fs.readFile(catalogPath,'utf8'))
applyTaskHistory(snapshot)
const previous=new Map(snapshot.datasets.map(d=>[d.id,d]))
snapshot.datasets=[...snapshot.datasets.filter(d=>d.platform==='inventory'),...catalog.datasets.map(d=>{
  const old=previous.get(d.id)
  return {...d,collector:'qianjue',notes:old?.notes,tags:old?.tags||d.tags,related_tasks:[]}
})]
snapshot.metadata.sample_collection=catalog.metadata.sample_collection
snapshot.metadata.tacverse_collections=catalog.metadata.tacverse_collections
enrichSnapshot(snapshot)
for(const task of snapshot.tasks){
  const names=new Set(task.english_names||[])
  task.related_datasets=snapshot.datasets.filter(d=>!isOutsideTaskStatistics(d)&&names.has(datasetIdentity(d).english_name)&&canAssignDataset(task,d)).map(d=>d.id)
}
snapshot.mappings=snapshot.tasks.map(t=>({task_id:t.id,task_name:t.name,task_source:t.source,task_sources:t.sources,
  coverage_status:t.related_datasets.length?'partial':'gap',datasets:t.related_datasets.map(id=>{
    const d=snapshot.datasets.find(d=>d.id===id)
    return {dataset_id:id,platform:d.platform,repo_id:d.repo_id,match_type:'auto',match_confidence:1}
  })}))
snapshot.metadata.generated_at=new Date().toISOString()
snapshot.metadata.platform_refresh=catalog.metadata.refresh
snapshot.metadata.catalog_sources=catalog.metadata.sources
snapshot.metadata.statistics.total_datasets=snapshot.datasets.length
let edits=emptyEdits()
try{edits=JSON.parse(await fs.readFile(editorPath,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
const result=enrichSnapshot(applyEdits(snapshot,edits))
await fs.writeFile(outputPath+'.tmp',JSON.stringify(result,null,2)+'\n')
await fs.rename(outputPath+'.tmp',outputPath)
