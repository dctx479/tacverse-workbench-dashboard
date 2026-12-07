'use client'
import {TaskFilters} from './TaskFilters'
import {COLLECTION_MODES} from '@/lib/data-domain.mjs'
import type {TaskFilterState} from '@/lib/filters.mjs'
import type {TaskSource,TaskStatus} from '@/lib/types'
import type {FilterChip} from '@/components/shared/ActiveFilters'
export function TasksPageFilters({filters,options,update,reset}:{filters:TaskFilterState;options:{sources:TaskSource[];requesters:string[];statuses:TaskStatus[];scenes:string[];tags:string[];requirementCodes:string[];configurations:string[];capabilities:string[];objects:string[]};update:(patch:Partial<TaskFilterState>)=>void;reset:()=>void}) {
  const {sources,requesters,statuses,scenes,tags,requirementCodes,configurations,capabilities,objects,query,coverage,mode,platform,split}=filters
  const extraChips:FilterChip[]=[]
  if(coverage!=='all')extraChips.push({key:'coverage',label:'关联：'+(coverage==='linked'?'已有关联':'暂无关联'),onRemove:()=>update({coverage:'all'})})
  if(mode!=='all')extraChips.push({key:'mode',label:'模式：'+COLLECTION_MODES[mode],onRemove:()=>update({mode:'all'})})
  if(platform!=='all')extraChips.push({key:'platform',label:'统计：'+(platform==='huggingface'?'Hugging Face':'ModelScope'),onRemove:()=>update({platform:'all'})})
  if(split)extraChips.push({key:'split',label:'拆分平台统计',onRemove:()=>update({split:false})})
  return <TaskFilters filters={options} selectedSources={sources} selectedRequesters={requesters} selectedStatuses={statuses} selectedScenes={scenes} selectedTags={tags} selectedRequirementCodes={requirementCodes} selectedConfigurations={configurations} selectedCapabilities={capabilities} selectedObjects={objects} searchQuery={query} onSourcesChange={sources=>update({sources})} onRequestersChange={requesters=>update({requesters})} onStatusesChange={statuses=>update({statuses})} onScenesChange={scenes=>update({scenes})} onTagsChange={tags=>update({tags})} onRequirementCodesChange={requirementCodes=>update({requirementCodes})} onConfigurationsChange={configurations=>update({configurations})} onCapabilitiesChange={capabilities=>update({capabilities})} onObjectsChange={objects=>update({objects})} onSearchChange={query=>update({query})} onReset={reset} extraChips={extraChips}>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 text-sm">
      <label className="space-y-1"><span className="block text-xs text-gray-500">存量关联</span><select aria-label="存量关联" className="control w-full" value={coverage} onChange={e=>update({coverage:e.target.value as TaskFilterState['coverage']})}><option value="all">全部</option><option value="linked">已有关联</option><option value="gap">暂无关联</option></select></label>
      <label className="space-y-1"><span className="block text-xs text-gray-500">采集模式</span><select aria-label="采集模式" value={mode} onChange={e=>update({mode:e.target.value})} className="control w-full"><option value="all">全部模式</option>{Object.entries(COLLECTION_MODES).map(([m,label])=><option key={m} value={m}>{label} ({m})</option>)}</select></label>
      <label className="space-y-1"><span className="block text-xs text-gray-500">统计来源</span><select aria-label="统计来源" value={platform} onChange={e=>update({platform:e.target.value})} className="control w-full"><option value="all">多平台汇总（去重）</option><option value="huggingface">Hugging Face</option><option value="modelscope">ModelScope</option></select></label>
      <label className="flex items-center gap-2 self-end py-2"><input type="checkbox" checked={split} onChange={e=>update({split:e.target.checked,view:'stats'})}/>拆分平台分别统计</label>
    </div>
  </TaskFilters>
}
