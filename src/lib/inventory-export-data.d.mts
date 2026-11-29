import type {WorkbenchSnapshot} from './snapshot'
export type InventoryBasis='current'|'publication'
export interface InventoryRow {collection:string;scene:string;secondary:string;name:string;english_name:string;hours:number|null;partial?:boolean}
export interface InventoryMatrix {name:string;heading:string;rows:string[];columns:string[];values:(number|string|null)[][]}
export interface InventoryWorkbookData {kind:'inventory';basis:InventoryBasis;rows:InventoryRow[];matrices:InventoryMatrix[];details:Record<string,string|number|null>[];reconciliation:Record<string,string|number|null>[];source_records:Record<string,string|number|null>[];mcap_files:Record<string,string|number|null>[];metadata:{collector:string;generated_at:string;current_items:number;current_hours:number|null;unknown_items:number;source_file:string;scope:string;matrix_basis:string;basis_label:string}}
export function prepareInventoryWorkbook(snapshot:WorkbenchSnapshot,basis?:InventoryBasis):InventoryWorkbookData
