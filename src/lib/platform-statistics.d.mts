import type {Dataset} from './types'
export function isSampleDataset(dataset:Dataset):boolean
export function isEgoDataset(dataset:Dataset|{repo_id:string;capture?:{robot_type?:string}}):boolean
export function isOutsideTaskStatistics(dataset:Dataset):boolean
export function isPublicationRoot(dataset:Dataset):boolean
export function datasetFormat(dataset:Dataset):'lerobot'|'mcap'|null
export function formatLabel(format:string):string
export function dataFormats(records:Dataset[]):string[]
export function knownPlatformHours(dataset:Dataset):number|null
export function platformMetrics(dataset:Dataset):{hours:number|null;episodes:number|null;frames:number|null}
export function batchKey(dataset:Dataset,identity:(dataset:Dataset)=>{collection_mode:string;english_name:string;source_english_name?:string;batch:string}):string
export function sumPlatformMetrics(records:Dataset[]):{hours:number|null;episodes:number|null;frames:number|null}
export function selectPlatformBatches(records:Dataset[],identity:Parameters<typeof batchKey>[1],platform?:string):import('./data-domain.mjs').StatisticsSelection

export function partialPlatformMetrics(records:Dataset[]):import('./data-domain.mjs').PartialMetrics
