import {isEgoDataset} from './platform-statistics.mjs'

export const sampleCollectionUrl = 'https://huggingface.co/collections/TacVerse/tacverse-samples-6a97cf6d157fe67e799a1bc7'

export interface SampleVideoStream {
  name: string
  width?: number
  height?: number
  fps?: number
  codec?: string
}

export interface SampleItem {
  repo_id: string
  frames?: number
  episodes?: number | null
  seconds?: number
  fps?: number
  capture?: {
    robot_type?: string
    tracker_mount_revision?: string
    capture_date?: string
    streams?: SampleVideoStream[]
  }
  measured_at?: string
  error?: string
}

export interface SampleCollection {
  items: SampleItem[]
  attempted_at: string
  listed_at?: string
  listing_error?: string
}

export function countedSamples(collection?:SampleCollection){
  return collection?.items.filter(item=>!isEgoDataset(item))??[]
}
