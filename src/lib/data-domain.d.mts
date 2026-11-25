import type {Task,Dataset} from './types'
import type {WorkbenchSnapshot} from './snapshot'
export const COLLECTION_MODES:Record<string,string>
export interface TaskDataRow {task_id:string;task_name:string;task_code:string;english_name:string;collection_mode:string;mode_label:string;platform:string;platforms:string[];hours:number|null;episodes:number|null;frames:number|null;dataset_ids:string[];basis:string;source_count:number}
export function knownEnglishNames(datasets:Dataset[],tasks?:Task[]):Set<string>
export function datasetIdentity(dataset:Dataset,knownNames?:Set<string>):{collection_mode:string;english_name:string;source_english_name?:string;batch:string;record_kind:string}
export function datasetRecordType(dataset:Dataset):string
export function selectRecords(records:Dataset[],platform?:string,knownNames?:Set<string>):Dataset[]
export function taskDataRows(task:Task,datasets:Dataset[],options?:{mode?:string;platform?:string;split?:boolean}):TaskDataRow[]
export function taskDataHours(rows:TaskDataRow[]):number|null
export function inventorySummaryHours(datasets:Dataset[]):number
export interface ResolvedDemandSource {name:string;file:string;reference:string;description:string;url:string;defaulted:boolean}
export function resolveDemandSources(task:Task):ResolvedDemandSource[]
export function selectTaskDemandSources(task:Task):NonNullable<Task['demand_sources']>
export interface DatasetBindingGroup {id:string;english_name:string;collection_mode:string;records:Dataset[];primary_id:string;used_ids:string[];platforms:string[];purposes:string[];hours:number|null;episodes:number|null}
export function groupDatasetBindings(datasets:Dataset[],usedIds?:string[]):DatasetBindingGroup[]
export interface DatasetGroup {id:string;name:string;records:Dataset[];english_names:string[];collection_modes:string[];related_tasks:string[];member_ids:string[];used_dataset_ids:string[];rows:TaskDataRow[];hours:number|null;episodes:number|null;frames:number|null;size_bytes:number|null;mode_rows:{collection_mode:string;mode_label:string;hours:number|null;episodes:number|null;frames:number|null}[]}
export function groupDatasets(datasets:Dataset[],tasks:Task[],options?:{platform?:string;mode?:string;query?:string}):DatasetGroup[]
export function enrichSnapshot(snapshot:WorkbenchSnapshot):WorkbenchSnapshot
