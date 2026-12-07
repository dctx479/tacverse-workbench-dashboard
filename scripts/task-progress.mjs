import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

function loadEvidence(filename) {
  try {return JSON.parse(readFileSync(new URL('../data/'+filename,import.meta.url),'utf8'))}
  catch(error) {if(error.code==='ENOENT')return null;throw error}
}
export function loadTaskProgress() {return loadEvidence('task-progress.json')}
export function loadTaskReview() {return loadEvidence('task-review.json')}

export function normalizeSourceKey(key='') {
  return key.replace(/\|(VT|MC)0*(\d+)$/,(_,prefix,number)=>'|'+prefix+String(Number(number)).padStart(3,'0'))
}
export function applyTaskProgress(snapshot,progress) {
  if(!progress)return snapshot
  if(progress.version!==1||!Array.isArray(progress.tasks))throw Error('Invalid task progress file')
  const byKey=new Map(snapshot.tasks.map(task=>[normalizeSourceKey(task.source_key),task]))
  for(const entry of progress.tasks) {
    let task=byKey.get(entry.source_key)
    if(!task&&entry.new_task) {
      const definition=entry.new_task
      if(definition.source!=='xinyi'||!entry.code.startsWith('MC'))throw Error('Unexpected new task source')
      const id='task-'+createHash('sha256').update(entry.source_key).digest('hex').slice(0,16)
      const origin={file:progress.file,sheet:'任务清单',row:entry.plan_row}
      task={id,source_key:entry.source_key,code:'XR-'+id.slice(5),name:entry.name,aliases:[],source:definition.source,sources:[definition.source],
        status:'completed',scene_primary:definition.scene_primary,scene_secondary:'',config:'',notes:definition.notes,
        tags:structuredClone(definition.tags),duration:{value:null,unit:'小时'},quantity:{value:null,unit:'episodes'},
        source_location:origin,provenance:[{...origin,role:'authoritative',company:definition.source,original_name:entry.name,original_code:entry.code,
          details:{'需求方':definition.demand_name,'采集方':'星依智能','本体标签依据':definition.tag_basis}}],related_datasets:[],
        demand_sources:[{name:definition.demand_name,file:progress.file,reference:'任务清单 / '+entry.plan_row,description:'Memories 任务需求',url:''}]}
      snapshot.tasks.push(task)
      byKey.set(entry.source_key,task)
    }
    if(!task)throw Error('Unmatched daily task: '+entry.source_key)
    if(entry.status!=='completed')throw Error('Invalid completion status')
    task.status=entry.status
    task.duration={value:null,unit:task.duration?.unit||'小时'}
    task.quantity={value:null,unit:task.quantity?.unit||'episodes'}
    task.aliases=[...new Set([...task.aliases,entry.name])]
    task.completion_evidence={file:progress.file,sheet:progress.sheet,code:entry.code,records:structuredClone(entry.records)}
  }
  snapshot.metadata.task_progress={file:progress.file,sha256:progress.sha256,sheet:progress.sheet,task_count:progress.tasks.length,new_task_count:progress.tasks.filter(task=>task.new_task).length}
  return snapshot
}

export function applyTaskReview(snapshot,review) {
  if(!review)return snapshot
  if(review.version!==1||!Array.isArray(review.tasks))throw Error('Invalid task review file')
  const byKey=new Map(snapshot.tasks.map(task=>[normalizeSourceKey(task.source_key),task]))
  for(const {source_key,code,status,records,note,conflicting_name} of review.tasks) {
    const task=byKey.get(source_key)
    if(!task)throw Error('Unmatched reviewed task: '+source_key)
    if(status!==null) {
      if(!['completed','planned','merged'].includes(status))throw Error('Invalid reviewed status: '+code)
      task.status=status
    }
    if(conflicting_name)task.aliases=task.aliases.filter(alias=>alias!==conflicting_name)
    task.completion_review={code,note,records:structuredClone(records)}
  }
  snapshot.metadata.task_review={sources:review.sources,reviewed_rows:review.reviewed_rows,task_count:review.tasks.length}
  return snapshot
}

export function applyTaskHistory(snapshot) {
  applyTaskProgress(snapshot,loadTaskProgress())
  applyTaskReview(snapshot,loadTaskReview())
  return applyTaskAssignments(snapshot,loadEvidence('memories-task-assignments.json'))
}

export function applyTaskAssignments(snapshot,assignments) {
  if(!assignments)return snapshot
  const {file,sha256,collector,requester,configuration,assignment_basis,assigned_codes,tasks}=assignments
  const assigned=new Set(assigned_codes)
  const codes=new Set(tasks.map(task=>task.code))
  if(codes.size!==tasks.length||assigned.size!==assigned_codes.length||assigned_codes.some(code=>!codes.has(code)))throw Error('Invalid Memories task assignments')
  const existing=new Set(snapshot.tasks.filter(task=>task.source_location.file===file).map(task=>task.requirement_code))
  for(const {code,page,row,industry,site,name,grippers,difficulty} of tasks) {
    if(existing.has(code))continue
    const source=assigned.has(code)?collector:'unassigned'
    const source_key=`${source}|memories-2027|${code}`
    const id='task-'+createHash('sha256').update(source_key).digest('hex').slice(0,16)
    const origin={file,sheet:`参考任务清单 · PDF 第 ${page} 页`,row}
    const task={
      id,source_key,code:'XR-'+id.slice(5),requirement_code:code,name,aliases:[name],
      source,sources:[source],status:'planned',scene_primary:industry,scene_secondary:site,config:configuration,
      tags:{scene_domain:'',capability:[],object:[],custom:[]},
      duration:{value:null,unit:'小时'},quantity:{value:null,unit:'episodes'},related_datasets:[],
      source_location:origin,
      provenance:[{...origin,role:'authoritative',company:source,original_name:name,original_code:code,
        details:{'行业／场地':[industry,site].filter(Boolean).join(' · '),'双夹爪分工':grippers,'难点':difficulty,'分配依据':assigned.has(code)?assignment_basis:'待分配'}}],
      demand_sources:[{name:requester,file,reference:`PDF 第 ${page} 页 · ${code}`,
        description:`双夹爪分工：${grippers}\n难点：${difficulty}`,url:''}],
    }
    snapshot.tasks.push(task)
  }
  const metadata=snapshot.metadata
  metadata.inputs=[...metadata.inputs.filter(entry=>entry.file!==file),{file,sha256,role:'authoritative',company:null}]
  if(metadata.source_policy)Object.assign(metadata.source_policy.authoritative,{[collector]:file,unassigned:file})
  metadata.source_record_counts={...metadata.source_record_counts,[collector]:assigned.size,unassigned:tasks.length-assigned.size}
  return snapshot
}
