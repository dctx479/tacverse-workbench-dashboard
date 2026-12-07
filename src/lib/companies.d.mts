import type {Task,TaskSource,Dataset} from './types'
export const COMPANY_NAMES:Record<TaskSource,string>
export const TASK_COLLECTORS:readonly TaskSource[]
export function companyName(source?:string):string
export function canAssignDataset(task:Pick<Task,'sources'|'source'>,dataset:Dataset):boolean
