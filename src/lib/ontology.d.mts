import type {Task} from './types'
import type {WorkbenchSnapshot} from './snapshot'
export interface OntologySelection {scene?:string;capability?:string;object?:string;difficulty?:string;closure?:string}
export function matchesOntologySelection(task:Task,selection:OntologySelection):boolean
export function ontologyPairCounts(tasks:Task[],rowKey:'scene'|'capability'|'object',columnKey:'scene'|'capability'|'object'):Map<string,number>
export function refreshOntologyCounts(snapshot:WorkbenchSnapshot):void
