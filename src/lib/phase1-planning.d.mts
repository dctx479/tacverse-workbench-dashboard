import type {PriorityLevel,Task} from './types'
export interface Phase1Candidate {scene:string;capability:string;object:string;market_grade:PriorityLevel|null;market_grade_score:number|null;adjacent_tasks:number;bridges:number;priority:number|null}
export interface Phase1PlanningSummary {dimensions:{scene:string[];capability:string[];object:string[]};product:number;fully_tagged_tasks:number;closed_loop_protocols:number;occupied_cells:number;coverage_rate:number;pair_counts:Record<string,Record<string,number>>;candidate_count:number;candidate_market_grades:Record<string,number>;candidates:Phase1Candidate[];task_tiers:Record<string,number>;explicit_market_grades:Record<string,number>;derived_market_grades:Record<string,number>;missing_core_tags:Record<string,number>;unmapped_phase1_labels:Record<string,string[]>}
export interface TaskSetPlan {
  umi:{internal_tasks:number;boden_first_batch:number;xinyi_first_batch:number;expansion_tasks:number}
}
export const ONTOLOGY_OPTIONS:{scenes:{name:string;market_grade:PriorityLevel}[];capabilities:{name:string;market_grade:PriorityLevel}[];objects:{name:string;market_grade:PriorityLevel}[]}
export const PHASE1_PLAN:{version:number;sources:Record<string,string>;market_grade_score:Record<PriorityLevel,number>;task_tiers:string[];difficulties:string[];information_closures:string[];dimensions:{scenes:{name:string;market_grade:PriorityLevel}[];capabilities:{name:string;market_grade:PriorityLevel}[];objects:{name:string;market_grade:PriorityLevel}[]};supplementary_capabilities:{name:string;market_grade:PriorityLevel;matrix_axis:boolean;reason:string}[];candidate_logic:Record<string,string>;targets:{hours:number;task_tiers:Record<string,number>;allocation_status:string};task_set:TaskSetPlan}
export const CORE_DIFFICULTIES:string[]
export const INFORMATION_CLOSURES:string[]
export const PHASE1_TAGS:Set<string>
export const tagLines:(value:unknown)=>string[]
export function alignPhase1Task(task:Task):void
export function taskTagValues(task:Task,axis:'scene'|'capability'|'object'):string[]
export function planningMarketGrade(task:Task):PriorityLevel|null
export function phase1PairCounts(tasks:Task[],rowAxis:'scene'|'capability'|'object',columnAxis:'scene'|'capability'|'object',coreOnly?:boolean):Map<string,number>
export function buildPhase1Planning(tasks:Task[]):Phase1PlanningSummary
