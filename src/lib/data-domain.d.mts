import type {Task,Dataset} from './types'
import type {WorkbenchSnapshot} from './snapshot'
export const COLLECTION_MODES:Record<string,string>
export type StatisticsBasis='collection'|'publication'
export interface StatisticsIssue {key:string;selected_id:string;other_id:string;message:string}
export interface StatisticsSelection {selected:Dataset[];issues:StatisticsIssue[]}
export interface PartialMetrics {known_hours:number|null;known_episodes:number|null;known_frames:number|null;unknown_hours:number;unknown_episodes:number;unknown_frames:number}
export interface TaskDataRow extends PartialMetrics {task_id:string;task_name:string;task_code:string;english_name:string;collection_mode:string;mode_label:string;platform:string;platforms:string[];data_formats:string[];hours:number|null;episodes:number|null;frames:number|null;dataset_ids:string[];basis:string;source_count:number}
export function knownEnglishNames(datasets:Dataset[],tasks?:Task[]):Set<string>
export function datasetIdentity(dataset:Dataset,knownNames?:Set<string>):{collection_mode:string;english_name:string;source_english_name?:string;batch:string;record_kind:string}
export function datasetRecordType(dataset:Dataset):string
export function selectRecords(records:Dataset[],platform?:string,knownNames?:Set<string>):Dataset[]
export interface TaskDataIndex {names:Set<string>;byId:Map<string,Dataset>}
export interface TaskStatisticsOptions {mode?:string;platform?:string;split?:boolean;index?:TaskDataIndex;basis?:StatisticsBasis}
export function createTaskDataIndex(datasets:Dataset[]):TaskDataIndex
export function taskDataRows(task:Task,datasets:Dataset[],options?:TaskStatisticsOptions):TaskDataRow[]
export function taskDatasetSelections(tasks:Task[],datasets:Dataset[],options?:TaskStatisticsOptions):Map<string,Set<string>>
export function taskDataHours(rows:TaskDataRow[]):number|null
export interface TaskDataMetrics extends PartialMetrics {hours:number|null;episodes:number|null;frames:number|null;data_items:number}
export function taskDataMetrics(rows:TaskDataRow[]):TaskDataMetrics
export interface TaskCollectionSummary {task_count:number;linked_tasks:number;data_items:number;hours:number|null;episodes:number|null;unknown_hours:number;unknown_episodes:number}
export function taskCollectionSummary(tasks:Task[],datasets:Dataset[],options?:TaskStatisticsOptions&{selections?:Map<string,Set<string>>}):TaskCollectionSummary
export function selectStatisticsRecords(records:Dataset[],options?:{basis?:StatisticsBasis;platform?:string;names?:Set<string>}):StatisticsSelection
export interface InventoryDataGroup {id:string;collection_mode:string;english_name:string;source_english_name?:string;records:Dataset[]}
export function inventoryDataGroups(datasets:Dataset[]):InventoryDataGroup[]
export function inventoryStatistics(datasets:Dataset[],basis?:StatisticsBasis):{hours:number;items:number;unknown:number;records:number;issues:StatisticsIssue[];rows:(InventoryDataGroup&StatisticsSelection&{hours:number|null;known_hours:number;episodes:number|null;frames:number|null})[]}
export function inventorySummaryHours(datasets:Dataset[]):number
export interface ResolvedDemandSource {name:string;file:string;reference:string;description:string;url:string;defaulted:boolean}
export function resolveDemandSources(task:Task):ResolvedDemandSource[]
export function selectTaskDemandSources(task:Task):NonNullable<Task['demand_sources']>
export interface DatasetBindingGroup extends PartialMetrics {id:string;english_name:string;collection_mode:string;records:Dataset[];primary_id:string;used_ids:string[];platforms:string[];purposes:string[];hours:number|null;episodes:number|null}
export function groupDatasetBindings(datasets:Dataset[],usedIds?:string[]):DatasetBindingGroup[]
export interface DatasetGroup extends PartialMetrics {id:string;name:string;records:Dataset[];english_names:string[];collection_modes:string[];related_tasks:string[];member_ids:string[];used_dataset_ids:string[];rows:TaskDataRow[];hours:number|null;known_hours:number|null;has_known_hours:boolean;data_formats:string[];episodes:number|null;frames:number|null;size_bytes:number|null;mode_rows:{collection_mode:string;mode_label:string;hours:number|null;episodes:number|null;frames:number|null}[]}
export function groupDatasets(datasets:Dataset[],tasks:Task[],options?:{platform?:string;mode?:string;query?:string;basis?:StatisticsBasis}):DatasetGroup[]
export function enrichSnapshot(snapshot:WorkbenchSnapshot):WorkbenchSnapshot
