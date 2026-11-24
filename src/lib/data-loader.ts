import {loadSnapshot} from './snapshot'
import type {TaskSource, DatasetPlatform} from './types'
export async function loadTasks(source?:TaskSource) { const d=await loadSnapshot(); return source ? d.tasks.filter(t=>t.sources.includes(source)) : d.tasks }
export async function loadDatasets(platform?:DatasetPlatform) { const d=await loadSnapshot(); return platform ? d.datasets.filter(ds=>ds.platform===platform) : d.datasets }
export async function loadMappings() { return (await loadSnapshot()).mappings }
export async function loadTaxonomy() { return (await loadSnapshot()).taxonomy }
export async function loadScenes() { return (await loadTaxonomy()).dimensions.scenes.domains.map(x=>x.name) }
export async function loadCapabilities() { return (await loadTaxonomy()).dimensions.capabilities.families.map(x=>x.name) }
export async function loadObjects() { return (await loadTaxonomy()).dimensions.objects.categories.map(x=>x.name) }
export async function loadMetadata() { return (await loadSnapshot()).metadata }
export async function loadCoverage() { return (await loadSnapshot()).metadata.statistics }
export async function getTaskById(id:string) { return (await loadTasks()).find(t=>t.id===id)||null }
export async function getDatasetById(id:string) { return (await loadDatasets()).find(d=>d.id===id)||null }
export const preloadAllData=loadSnapshot
