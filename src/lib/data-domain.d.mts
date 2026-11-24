import type {Task,Dataset} from './types'
import type {WorkbenchSnapshot} from './snapshot'
export const COLLECTION_MODES:Record<string,string>
export interface TaskDataRow {task_id:string;task_name:string;task_code:string;english_name:string;collection_mode:string;mode_label:string;platform:string;platforms:string[];hours:number|null;episodes:number|null;frames:number|null;dataset_ids:string[];basis:string;source_count:number}
export function knownEnglishNames(datasets:Dataset[],tasks?:Task[]):Set<string>
export function datasetIdentity(dataset:Dataset,knownNames?:Set<string>):{collection_mode:string;english_name:string;source_english_name?:string;batch:string;record_kind:string}
export function selectRecords(records:Dataset[],platform?:string,knownNames?:Set<string>):Dataset[]
export function taskDataRows(task:Task,datasets:Dataset[],options?:{mode?:string;platform?:string;split?:boolean}):TaskDataRow[]
export function taskDataHours(rows:TaskDataRow[]):number|null
export function inventorySummaryHours(datasets:Dataset[]):number
export function enrichSnapshot(snapshot:WorkbenchSnapshot):WorkbenchSnapshot
