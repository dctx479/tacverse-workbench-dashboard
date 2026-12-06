'use client'

import {useMemo,useState} from 'react'
import type {Task} from '@/lib/types'
import {PHASE1_PLAN,taskTagValues,type Phase1Candidate,type Phase1PlanningSummary} from '@/lib/phase1-planning.mjs'
import type {OntologySelection} from './ontology-types'
import {OntologyMatrixGrid} from './OntologyMatrixGrid'

const grades=['S','A','B','C']
const pageSize=20

function AcquisitionPlan(){
  const {umi}=PHASE1_PLAN.task_set
  return <details className="border-t pt-3 text-sm">
    <summary className="cursor-pointer font-medium">UMI 任务扩充规划</summary>
    <div className="mt-3 space-y-2 rounded-lg bg-gray-50 p-4">
      <p>原规划以自定义 {umi.internal_tasks} 项、博登首批 {umi.boden_first_batch} 项、星依首批 {umi.xinyi_first_batch} 项为起点，预计再设计约 {umi.expansion_tasks} 项。</p>
      <p>合作方任务须体现触觉作用并有具体使用场景。先补覆盖稀疏的高价值场景，再按能力切片选有桥组合，补齐任务名称、核心难点和验收判据。</p>
    </div>
  </details>
}

function Candidate({candidate,planning,onSelect}:{candidate:Phase1Candidate;planning:Phase1PlanningSummary;onSelect:(selection:OntologySelection)=>void}){
  const {scene,capability,object}=candidate
  const pairs=[
    {key:'scene_capability',labels:[scene,capability],selection:{scene,capability}},
    {key:'capability_object',labels:[capability,object],selection:{capability,object}},
    {key:'scene_object',labels:[scene,object],selection:{scene,object}},
  ]
  return <details className="py-3 text-sm">
    <summary className="cursor-pointer">
      {scene} × {capability} × {object}
      <span className="mt-1 block text-xs text-gray-500">规划等级 {candidate.market_grade||'待评估'} · {candidate.bridges} 条已有投影边 · 相邻投影任务数 {candidate.adjacent_tasks}</span>
    </summary>
    <ul aria-label="桥接依据" className="mt-2 space-y-1">
      {pairs.map(pair=>{
        const count=planning.pair_counts[pair.key][JSON.stringify(pair.labels)]||0
        return <li key={pair.key}>{count?<button type="button" className="py-1 text-left text-blue-800 hover:underline" onClick={()=>onSelect(pair.selection)}>{pair.labels.join(' × ')} · {count} 个任务</button>:<span className="py-1 text-gray-500">{pair.labels.join(' × ')} · 暂无关联</span>}</li>
      })}
    </ul>
  </details>
}

export function Phase1Planning({tasks,planning,onSelect}:{tasks:Task[];planning:Phase1PlanningSummary;onSelect:(selection:OntologySelection)=>void}){
  const [capability,setCapability]=useState(planning.dimensions.capability[0])
  const [grade,setGrade]=useState('S')
  const [query,setQuery]=useState('')
  const [page,setPage]=useState(0)
  const [showSlice,setShowSlice]=useState(false)
  const slice=useMemo(()=>{
    const cells=new Map<string,Set<string>>()
    for(const task of tasks){
      if(!task.tags.capability.includes(capability))continue
      for(const scene of taskTagValues(task,'scene'))for(const object of taskTagValues(task,'object')){
        const key=JSON.stringify([scene,object]),ids=cells.get(key)||new Set<string>()
        ids.add(task.id)
        cells.set(key,ids)
      }
    }
    return cells
  },[tasks,capability])
  const sliceCandidates=useMemo(()=>new Set(planning.candidates.filter(item=>item.capability===capability).map(item=>JSON.stringify([item.scene,item.object]))),[planning.candidates,capability])
  const candidates=planning.candidates.filter(candidate=>(grade==='all'||candidate.market_grade===grade)&&[candidate.scene,candidate.capability,candidate.object].join(' ').includes(query.trim()))
  const pages=Math.max(1,Math.ceil(candidates.length/pageSize)),current=Math.min(page,pages-1)
  const metrics=[
    ['完整三轴标签',planning.fully_tagged_tasks,tasks.length],
    ['三维占位',planning.occupied_cells,planning.product],
    ['已有核心难点标签',tasks.filter(task=>task.tags.core_difficulties?.length).length,tasks.length],
    ['已有信息闭环标签',tasks.filter(task=>task.tags.information_closure?.length).length,tasks.length],
  ] as const
  return <section id="phase1-planning" className="surface p-5 md:p-6 space-y-5 scroll-mt-20" aria-label="Phase1规划分析">
    <div><h2 className="text-lg font-medium">Phase1 任务空间与补采规划</h2><p className="mt-2 text-sm text-gray-600 leading-6">按场景、能力和物体查看覆盖，再核对核心难点与信息闭环。当前分析覆盖 {tasks.length} 条任务记录。</p></div>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 text-sm">{metrics.map(([label,count,total])=><div key={label}><p className="text-gray-500">{label}</p><p className="mt-1 text-xl tabular-nums">{count} / {total}</p></div>)}</div>
    <p className="text-xs text-gray-500">{planning.closed_loop_protocols} 项已填写判定信号、成功判据和失败恢复。</p>
    <div className="rounded-lg bg-gray-50 p-4 space-y-2 text-sm" aria-label="Phase1任务分级规划">
      <p className="font-medium">{PHASE1_PLAN.targets.hours.toLocaleString('en-US')} 小时规划 · 任务名额待评审分配</p>
      <p className="text-gray-600">{Object.entries(PHASE1_PLAN.targets.task_tiers).map(([tier,target])=>`${tier} ${planning.task_tiers[tier]} / ${target}`).join(' · ')}</p>
      <p className="text-xs text-gray-500">已人工评估市场等级 {Object.values(planning.explicit_market_grades).reduce((sum,value)=>sum+value,0)} 项。按三轴推算 {grades.map(value=>`${value} ${planning.derived_market_grades[value]}`).join(' · ')}。</p>
    </div>
    <details className="border-t pt-3 text-sm"><summary className="cursor-pointer">规划规则与待补标签</summary><div className="mt-3 space-y-2 text-gray-600 leading-6">
      <p>核心空间为 13 场景 × 17 任务族 × 16 物体 = 3536 格。展示型灵巧操作作为 C 级补充能力单列。</p>
      <p>需补核心标签的任务数为场景域 {planning.missing_core_tags.scene} 项、任务族 {planning.missing_core_tags.capability} 项、操作物体 {planning.missing_core_tags.object} 项。办公、服务、公共等扩充场景待确认。</p>
      <p>未占位的三维组合须有至少两条已有投影边。候选按三轴最低市场等级和相邻投影任务数排序。</p>
      <p>任务名额及小时数由评审分配，系统不自动选满或分配小时。</p>
      <p>依据包括 {Object.values(PHASE1_PLAN.sources).join('；')}。原文中的 246 项、151 格、295 个候选为历史分析。</p>
    </div></details>
    <AcquisitionPlan/>
    <div className="border-t pt-4 space-y-3">
      <div className="flex flex-wrap justify-between items-center gap-3"><h3 className="font-medium">按任务族展开场景 × 物体</h3><button className="btn-secondary" aria-expanded={showSlice} onClick={()=>setShowSlice(!showSlice)}>{showSlice?'收起能力切片':'展开能力切片'}</button></div>
      {showSlice&&<><label className="block text-sm">选择任务族<select aria-label="能力切片任务族" value={capability} onChange={event=>setCapability(event.target.value)} className="control ml-3 max-w-full">{planning.dimensions.capability.map(value=><option key={value}>{value}</option>)}</select></label>
        <OntologyMatrixGrid label="能力切片" rowLabel="场景域" rows={planning.dimensions.scene} columns={planning.dimensions.object} cell={(scene,object,showLabel)=>{
          const key=JSON.stringify([scene,object]),count=slice.get(key)?.size||0,candidate=sliceCandidates.has(key)
          return <button type="button" className={`min-h-10 w-full p-2 text-sm ${count?'bg-blue-50 text-blue-900':candidate?'text-amber-800 bg-amber-50':'text-gray-600'}`}
            aria-label={`${scene} × ${capability} × ${object}：${count} 个任务${!count&&candidate?'；有桥候选':''}`} onClick={()=>onSelect({scene,capability,object})}>
            {showLabel&&<span className="block text-xs [overflow-wrap:anywhere]">{object}</span>}
            <span className="tabular-nums">{count||(candidate?'○':'—')}</span>
          </button>
        }}/>
        <p className="text-xs text-gray-500">数字为当前任务数。○ 为有桥候选，— 为桥接依据不足。点击查看完整三轴匹配任务。</p></>}
    </div>
    <div className="border-t pt-4 space-y-3">
      <h3 className="font-medium">有桥缺口候选（{planning.candidate_count}）</h3>
      <p className="text-sm text-gray-600">{grades.map(value=>`${value} ${planning.candidate_market_grades[value]}`).join(' · ')}。展开组合可查看桥接任务。</p>
      <div className="flex flex-wrap gap-3"><select aria-label="候选市场等级" value={grade} onChange={event=>{setGrade(event.target.value);setPage(0)}} className="control"><option value="all">全部等级</option>{grades.map(value=><option key={value} value={value}>{value} 级候选</option>)}</select><input aria-label="搜索规划候选" placeholder="搜索场景、能力或物体" value={query} onChange={event=>{setQuery(event.target.value);setPage(0)}} className="control flex-1 min-w-0"/></div>
      <div className="divide-y">{candidates.slice(current*pageSize,(current+1)*pageSize).map(candidate=><Candidate key={JSON.stringify([candidate.scene,candidate.capability,candidate.object])} candidate={candidate} planning={planning} onSelect={onSelect}/>)}{!candidates.length&&<p className="py-4 text-gray-500">当前筛选没有候选</p>}</div>
      <div className="flex flex-wrap justify-between gap-3 text-sm"><p>共 {candidates.length} 项 · 第 {current+1} / {pages} 页</p><div className="flex gap-2"><button disabled={!current} onClick={()=>setPage(current-1)} className="btn-secondary">上一页候选</button><button disabled={current+1>=pages} onClick={()=>setPage(current+1)} className="btn-secondary">下一页候选</button></div></div>
    </div>
  </section>
}
