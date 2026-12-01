export const sampleCollectionUrl = 'https://huggingface.co/collections/TacVerse/tacverse-samples-6a97cf6d157fe67e799a1bc7'

export interface SampleItem {
  repo_id: string
  frames?: number
  episodes?: number | null
  seconds?: number
  fps?: number
  measured_at?: string
  error?: string
}

export interface SampleCollection {
  items: SampleItem[]
  attempted_at: string
  listed_at?: string
  listing_error?: string
}
