/**
 * TacVerse Workbench Dashboard - TypeScript 类型定义
 * 定义所有数据模型和接口
 */

// ========== 任务相关类型 ==========

export type TaskStatus = 'planned' | 'in_progress' | 'completed' | 'failed' | 'merged'

export type TaskSource = 'qianjue' | 'xinyi' | 'boden' | 'taiying' | 'suzhou' | 'custom' | 'unassigned' | 'inventory'

export interface Task {
  ontology_version?:number
  task_tier?:'重点任务'|'主要任务'|'一般任务'|null
  market_grade?:PriorityLevel|null
  planning_market_grade?:PriorityLevel|null
  phase1_label_status?:'complete'|'partial'|'unmapped'|'unmatched'
  phase1_source_row?:number
  closed_loop?:{signal:string;criterion:string;recovery:string;state_change:string;diversion:string;writeback:string}
  completion_evidence?:{file:string;sheet:string;code:string;records:{row:number;date:string;mapping_name:string;basis:string;note:string}[]}
  completion_review?:{code:string;note:string;records:{row:number;registered_date:string;actual_dates:string[];verified_dates:string[];actual_codes:string[];finding:string;level:string;assessment:string;task_name:string}[]}
  source_key?:string
  requirement_code?:string
  allow_multiple_sources?:boolean
  source_candidates?:TaskSource[]
  demand_source_candidates?:{name:string;file:string;reference:string;description:string;url:string}[]
  english_names?:string[]
  subtask_english_names?:string[]
  english_names_mode?:'auto'|'manual'
  collection_modes?:string[]
  demand_sources?:{name:string;file:string;reference:string;description:string;url:string}[]
  source: TaskSource
  sources: TaskSource[]
  aliases: string[]
  provenance: { file: string; sheet: string; row: number; role?:'authoritative'|'reference'; company: TaskSource; original_name: string; original_code: string; details: Record<string, string> }[]
  priority?: PriorityLevel | null
  id: string
  name: string
  code: string
  scene_primary: string
  scenes_primary?: string[]
  scenes_secondary?: string[]
  scene_secondary: string
  config: string
  status: TaskStatus
  workflow_bucket?: string
  duration: {
    value: number | null
    unit: string
  }
  quantity: {
    value: number | null
    unit: string
  }
  tags: {
    scene_domain: string
    scene_domains?:string[]
    capability: string[]
    object: string[]
    core_difficulties?:string[]
    information_closure?:string[]
    custom: string[]
  }
  source_location: {
    file: string
    sheet: string
    row: number
  }
  related_datasets?: string[]
  notes?: string
  created_at?: string
  updated_at?: string
}

// ========== 数据集相关类型 ==========

export type DatasetPlatform = 'huggingface' | 'modelscope' | 'local' | 'inventory'

export type DatasetStatus = 'valid' | 'error' | 'processing' | 'unknown'

export interface Dataset {
  hub_repo_id?:string
  hub_path?:string
  statistics_role?:'publication'|'collection'|'sample'|'reference'
  data_format?:'lerobot'|'mcap'
  mcap?:{
    known_seconds:number|null
    message_count:number|null
    range_body_bytes:number
    range_requests:number
    failed_files:{path:string;error:string}[]
    files:{path:string;revision:string;size_bytes:number;episode_id:string;duration_ns:number;duration_basis:string;message_count:number;channel_count:number;range_body_bytes:number;range_requests:number;profile:string;metadata_sha256:string;source_sha256?:string;measured_at?:string}[]
  }
  collector?:TaskSource
  manual_tag_fields?:('scene'|'capability'|'object')[]
  collection_mode?:string
  english_name?:string
  source_english_name?:string
  record_kind?:'summary'|'published'|'batch'|'sample'|'reference'
  source_platforms?:string[]
  stats_basis?:string
  notes?: string
  platform: DatasetPlatform
  collection_type?: string
  scene_primary?: string
  scene_secondary?: string
  provenance: {file: string; sheet?: string; row?: number}[]
  id: string
  repo_id: string
  name: string
  layout: string
  status: DatasetStatus
  episodes: number | null
  total_frames?: number|null
  duration?: {
    total_seconds: number
    total_hours: number
  }
  size_bytes: number | null
  size_gb?: number
  config?: {
    robot: string
    fps: number
    cameras: string[]
  }
  tags: {
    scene: string[]
    capability: string[]
    object: string[]
    custom: string[]
  }
  related_tasks?: string[]
  metadata: {
    created_at: string
    last_modified: string
    uploader?: string
    catalog_refreshed_at?:string
    stats_fps?:number
    stats_basis?:string
    stats_source_url?:string
    info_sha256?:string
    last_refresh_status?:string
    last_refresh_error?:string
    last_refresh_attempted_at?:string
    catalog_listing_status?:string
  }
  urls: {
    hub: string
    viewer?: string
  }
}

// ========== 本体标签相关类型 ==========

export interface SceneDomain {
  id: string
  name: string
  level: string
  market_grade?:PriorityLevel
  task_count: number
  coverage: {
    capabilities: number
    objects: number
  }
}

export interface CapabilityFamily {
  id: string
  name: string
  market_grade?:PriorityLevel
  task_count: number
  scenes: string[]
}

export interface ObjectCategory {
  id: string
  name: string
  market_grade?:PriorityLevel
  examples: string[]
  task_count: number
}

export interface Taxonomy {
  version: string
  description: string
  last_updated: string
  dimensions: {
    scenes: {
      total: number
      levels: string[]
      domains: SceneDomain[]
    }
    capabilities: {
      total: number
      families: CapabilityFamily[]
    }
    objects: {
      total: number
      categories: ObjectCategory[]
    }
    core_difficulties?:{total:number;items:{id:string;name:string;task_count:number}[]}
    information_closures?:{total:number;items:{id:string;name:string;task_count:number}[]}
  }
  coverage_matrix: {
    total_cells: number
    occupied_cells: number
    coverage_rate: number
    gap_candidates: number
    priority_gaps: {
      S_level: number
      A_level: number
      B_level: number
      C_level?: number
    }
  }
}

// ========== 映射关系相关类型 ==========

export type CoverageStatus = 'complete' | 'partial' | 'gap'

export type MatchType = 'auto' | 'manual' | 'inferred'

export type PriorityLevel = 'S' | 'A' | 'B' | 'C'

export interface DatasetMapping {
  dataset_id: string
  platform: DatasetPlatform
  repo_id: string
  match_type: MatchType
  match_confidence: number
}

export interface GapAnalysis {
  priority: PriorityLevel
  reason: string
  estimated_hours: number
  suggested_config: string
}

export interface Mapping {
  task_sources?: TaskSource[]
  task_id: string
  task_name: string
  task_source: TaskSource
  datasets: DatasetMapping[]
  coverage_status: CoverageStatus
  gap_analysis?: GapAnalysis
}

// ========== 来源配置相关类型 ==========

export interface TaskSourceConfig {
  id: TaskSource
  name: string
  type: string
  org: string
  description: string
  task_count: number
  files: string[]
  color: string
  last_sync: string
}

export interface DatasetPlatformConfig {
  id: DatasetPlatform
  name: string
  type: string
  endpoint?: string
  org?: string
  dataset_count: number
  total_size_gb?: number
  icon: string
  color: string
  last_sync: string
}

export interface WorkflowBucket {
  id: string
  name: string
  description: string
  color: string
}

export interface Source {
  version: string
  categories: {
    task_sources: TaskSourceConfig[]
    dataset_platforms: DatasetPlatformConfig[]
    workflow_buckets: WorkflowBucket[]
  }
}

// ========== 元数据类型 ==========

export interface Metadata {
  version: string
  generated_at: string
  aggregator_version: string
  statistics: {
    total_tasks: number
    total_datasets: number
    total_mappings: number
    coverage_rate: number
    last_update: string
  }
  sources: {
    task_files: number
    dataset_platforms: number
  }
}

// ========== UI 相关类型 ==========

export interface FilterState {
  sources: TaskSource[]
  platforms: DatasetPlatform[]
  scenes: string[]
  capabilities: string[]
  objects: string[]
  status: TaskStatus[]
  coverage: CoverageStatus[]
  search: string
}

export interface ViewMode {
  type: 'board' | 'table' | 'grid'
  sortBy: string
  sortOrder: 'asc' | 'desc'
  groupBy?: string
}

export interface StatsCard {
  title: string
  value: number | string
  description: string
  color: string
  trend?: {
    value: number
    direction: 'up' | 'down' | 'stable'
  }
}

// ========== 认证相关类型 ==========

export interface AuthState {
  isAuthenticated: boolean
  token: string | null
  timestamp: number
  login: (password: string) => Promise<boolean>
  logout: () => void
  checkAuth: () => boolean
}

// ========== API 响应类型 ==========

export interface TasksResponse {
  tasks: Task[]
  total: number
  page?: number
  per_page?: number
}

export interface DatasetsResponse {
  datasets: Dataset[]
  total: number
  page?: number
  per_page?: number
}

export interface MappingsResponse {
  mappings: Mapping[]
  total: number
  statistics: {
    complete: number
    partial: number
    gap: number
    coverage_rate: number
  }
}

// ========== 工具类型 ==========

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}

export type ReadonlyDeep<T> = {
  readonly [P in keyof T]: T[P] extends object ? ReadonlyDeep<T[P]> : T[P]
}
