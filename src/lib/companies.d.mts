import type {Task,Dataset} from './types'
export const COMPANY_NAMES:Record<string,string>
export function companyName(source?:string):string
export function canAssignDataset(task:Pick<Task,'sources'|'source'>,dataset:Dataset):boolean
