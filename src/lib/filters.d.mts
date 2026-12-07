import type {Task,TaskSource,TaskStatus,DatasetPlatform} from './types'
export interface TaskFilterState {sources:TaskSource[];requesters:string[];statuses:TaskStatus[];scenes:string[];tags:string[];requirementCodes:string[];configurations:string[];capabilities:string[];objects:string[];query:string;coverage:'all'|'linked'|'gap';mode:string;platform:string;split:boolean;view:'table'|'board'|'stats';basis:'collection'|'publication'}
export interface DatasetFilterState {platform:DatasetPlatform;mode:string;query:string;page:number;basis:'collection'|'publication'}
export const taskFilterDefaults:TaskFilterState
export const datasetFilterDefaults:DatasetFilterState
export const statisticsBasisDefaults:Pick<TaskFilterState,'basis'>
export function readFilters<T extends object>(params:URLSearchParams,defaults:T):T
export function writeFilters<T extends object>(params:URLSearchParams,filters:T,defaults:T):URLSearchParams
export function taskSearchText(task:Task):string
export function filterTasks(tasks:Task[],filters:TaskFilterState,searchIndex?:Map<string,string>,selections?:Map<string,Set<string>>):Task[]
