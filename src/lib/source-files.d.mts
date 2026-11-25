import type {Task} from './types'
import type {WorkbenchSnapshot} from './snapshot'
export function sourceFileName(value?:string):string
export function sourceFileOptions(snapshot:WorkbenchSnapshot|null,task?:Task|null):string[]
export function hideSourceFilePaths<T>(value:T):T
