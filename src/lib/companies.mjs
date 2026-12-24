export const COMPANY_NAMES={qianjue:'千觉机器人',xinyi:'星依智能',boden:'博登智能',taiying:'泰盈',suzhou:'苏州人才发展',custom:'自定义',unassigned:'待分配',inventory:'存量记录'}
export const TASK_COLLECTORS=['qianjue','xinyi','boden','taiying','suzhou','custom','unassigned']
export function companyName(source){return COMPANY_NAMES[source]||source||'未标注'}
export function canAssignDataset(task,dataset){
  // A similar task name is not evidence that another company collected it.
  if(task.source==='unassigned')return false
  return !dataset.collector||(!task.source&&!task.sources?.length)||(task.sources||[task.source]).includes(dataset.collector)
}
