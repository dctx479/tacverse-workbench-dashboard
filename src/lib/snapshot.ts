import type { Task, Dataset, Mapping, Taxonomy } from './types'
import {hideSourceFilePaths} from './source-files.mjs'
import type {SampleCollection} from './samples'
import type {Phase1PlanningSummary,PHASE1_PLAN} from './phase1-planning.mjs'
export interface MatrixData { rows: string[]; columns: string[]; values: (number | string | null)[][] }
export interface WorkbenchSnapshot {
  schema_version: 2
  tasks: Task[]
  datasets: Dataset[]
  mappings: Mapping[]
  taxonomy: Taxonomy & { matrices: { scene_capability: MatrixData; capability_object: MatrixData; scene_object: MatrixData } }
  metadata: {
    generated_at: string
    statistics: {total_tasks: number; total_datasets: number; total_mappings: number; coverage_rate: number; inventory_hours: number; collection_items?:number;collection_records?:number;collection_unknown?:number;publication_hours?:number;publication_items?:number;publication_unknown?:number; baseline_records: number; xinyi_records: number; stock_records: number; source_counts: Record<string, number>}
    statistics_policy?:{version:number;default_basis:string;date_suffix:string;reference_basis:string;historical_fallback:boolean;excel_quantities?:'ignored';mirror_priority:string[];conflicts:import('./data-domain.mjs').StatisticsIssue[]}
    inputs: {file: string; sha256: string;role?:'authoritative'|'reference';company?:string|null}[]
    source_policy?:{version:number;inventory_collector?:string;authoritative:Record<string,string>;references:string[]}
    source_record_counts?:Record<string,number>
    unmatched_references?:{file:string;sheet:string;row:number;name:string;details:Record<string,string>}[]
    catalog_sources?: {file:string;platform:string;refreshed_at:string;source_records:number;included_repositories:number}[]
    sample_collection?: SampleCollection
    task_progress?:{file:string;sha256:string;sheet:string;task_count:number;new_task_count:number}
    task_review?:{sources:{file:string;sheet:string;sha256:string}[];reviewed_rows:number;task_count:number}
    phase1_planning?:Phase1PlanningSummary
    phase1_plan?:typeof PHASE1_PLAN
    tacverse_collections?: Record<'publication'|'raw', {repo_ids:string[]; listed_at:string; attempted_at:string; listing_error?:string}>
    warnings: string[]
    unmatched_inventory: {dataset_id: string; task_name: string; row: number}[]
    platform_refresh?:{attempted_at:string;platforms:Record<string,{status:string;attempted_at?:string;refreshed_at?:string;error?:string;succeeded?:number;failed?:number;failures?:{repo_id:string;error:string;retained_previous:boolean}[]}>}
  }
}
export function validateSnapshot(value: unknown): WorkbenchSnapshot {
  const d = value as WorkbenchSnapshot
  const invalid = () => { throw new Error('数据快照格式不兼容或不完整，请重新生成 workbench.json') }
  if (!d || d.schema_version !== 2 || !Array.isArray(d.tasks) || !Array.isArray(d.datasets) || !Array.isArray(d.mappings)) invalid()
  const tids = new Set<string>(), dids = new Set<string>()
  for (const t of d.tasks) {
    if (!t || !t.id || tids.has(t.id) || typeof t.name !== 'string' || !Array.isArray(t.sources) || !Array.isArray(t.aliases) || !t.duration || !t.quantity || !t.source_location || !Array.isArray(t.provenance) || !t.tags || !Array.isArray(t.tags.capability) || !Array.isArray(t.tags.object) || !Array.isArray(t.tags.custom) || !Array.isArray(t.related_datasets)) invalid()
    if (typeof t.code !== 'string' || typeof t.scene_primary !== 'string' || typeof t.scene_secondary !== 'string' || typeof t.tags.scene_domain !== 'string' || !['planned','in_progress','completed','failed','merged'].includes(t.status) || t.provenance.some(p=>!p||!p.details||typeof p.original_name!=='string')) invalid()
    for(const field of ['scene_domains','core_difficulties','information_closure'] as const)if(t.tags[field]!==undefined&&(!Array.isArray(t.tags[field])||t.tags[field]?.some(value=>typeof value!=='string')))invalid()
    if(t.market_grade!=null&&!['S','A','B','C'].includes(t.market_grade))invalid()
    if(t.task_tier!=null&&!['重点任务','主要任务','一般任务'].includes(t.task_tier))invalid()
    tids.add(t.id)
  }
  for (const ds of d.datasets) {
    if (!ds || !ds.id || dids.has(ds.id) || typeof ds.name !== 'string' || typeof ds.repo_id !== 'string' || !['inventory','huggingface','modelscope','local'].includes(ds.platform) || !ds.tags || !Array.isArray(ds.tags.scene) || !Array.isArray(ds.tags.capability) || !ds.metadata || !ds.urls || !Array.isArray(ds.provenance)) invalid()
    if (ds.duration && (!Number.isFinite(ds.duration.total_hours) || !Number.isFinite(ds.duration.total_seconds) || ds.duration.total_hours < 0 || ds.duration.total_seconds < 0)) invalid()
    dids.add(ds.id)
  }
  if (d.mappings.length !== d.tasks.length || d.mappings.some(m => !tids.has(m.task_id) || !Array.isArray(m.datasets) || m.datasets.some(ds => !dids.has(ds.dataset_id)))) invalid()
  if (d.tasks.some(t => t.related_datasets!.some(id => !dids.has(id)))) invalid()
  if (!d.taxonomy?.dimensions || !d.taxonomy.matrices || !d.metadata?.statistics || !Array.isArray(d.metadata.warnings) || d.metadata.statistics.total_tasks !== d.tasks.length || d.metadata.statistics.total_datasets !== d.datasets.length) invalid()
  if (!Array.isArray(d.taxonomy.dimensions.scenes?.domains) || !Array.isArray(d.taxonomy.dimensions.capabilities?.families) || !Array.isArray(d.taxonomy.dimensions.objects?.categories) || !d.taxonomy.coverage_matrix || !Array.isArray(d.metadata.inputs) || !Array.isArray(d.metadata.unmatched_inventory)) invalid()
  for (const name of ['scene_capability','capability_object','scene_object'] as const) {
    const m=d.taxonomy.matrices[name]
    if (!m || !Array.isArray(m.rows) || !Array.isArray(m.columns) || !Array.isArray(m.values) || m.values.length !== m.rows.length || m.values.some(row=>!Array.isArray(row) || row.length!==m.columns.length || row.some(v=>v!==null && v!=='○' && !(typeof v==='number' && Number.isFinite(v) && v>=0)))) invalid()
  }
  return hideSourceFilePaths(d)
}
let cached: Promise<WorkbenchSnapshot> | undefined
export function clearSnapshotCache() { cached = undefined }
export async function fetchSnapshot():Promise<WorkbenchSnapshot> {
  const base=`${process.env.NEXT_PUBLIC_BASE_PATH||''}/data/workbench.json`
  const compressed=process.env.NODE_ENV==='production'&&typeof DecompressionStream!=='undefined'
  const options:RequestInit={cache:'no-cache',signal:AbortSignal.timeout(30000)}
  let response=await fetch(base+(compressed?'.gz':''),options)
  if(compressed&&!response.ok)response=await fetch(base,options)
  if(!response.ok)throw new Error(`数据加载失败（HTTP ${response.status}）`)
  // JSON responses also support test fixtures and hosts that decompress automatically.
  const value=compressed&&!response.headers.get('content-type')?.includes('json')&&response.url.endsWith('.gz')
    ? await new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).json()
    : await response.json()
  return validateSnapshot(value)
}
export function loadSnapshot(): Promise<WorkbenchSnapshot> {
  if (!cached) cached = fetchSnapshot().catch(e => { cached = undefined; throw e })
  return cached
}
