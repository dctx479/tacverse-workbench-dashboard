import type {Dataset} from './types'
export function platformMetrics(dataset:Dataset):{hours:number|null;episodes:number|null;frames:number|null}
export function batchKey(dataset:Dataset,identity:(dataset:Dataset)=>{collection_mode:string;english_name:string;source_english_name?:string;batch:string}):string
export function sumPlatformMetrics(records:Dataset[]):{hours:number|null;episodes:number|null;frames:number|null}
export function selectPlatformBatches(records:Dataset[],identity:Parameters<typeof batchKey>[1],platform?:string):import('./data-domain.mjs').StatisticsSelection
