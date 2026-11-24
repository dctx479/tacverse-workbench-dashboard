import type {WorkbenchSnapshot} from './snapshot'
export const isDevelopmentEditor = process.env.NODE_ENV === 'development'
export interface EditChange {kind:string; id:string; name:string; field:string; before:unknown; after:unknown}
export interface EditorState {
  snapshot: WorkbenchSnapshot
  revision: string
  base_revision: string
  stale: boolean
  draft_count: number
  changes: EditChange[]
  approved_file: string
}
export type EditOperation = {kind:'task'|'dataset'|'mapping'|'create-task'; id?:string; values:unknown}
export async function editorRequest(action:string, body?:unknown):Promise<EditorState> {
  if (!isDevelopmentEditor) throw new Error('正式版仅供展示')
  const response=await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH||''}/api/editor/${action}/`,{
    method:body===undefined?'GET':'POST',cache:'no-store',headers:body===undefined?undefined:{'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),
  })
  const result=await response.json().catch(()=>({error:`本地编辑服务不可用（HTTP ${response.status}），请使用 npm run dev 启动。`}))
  if(!response.ok)throw new Error(result.error||`本地编辑服务错误（HTTP ${response.status}）`)
  return result
}
