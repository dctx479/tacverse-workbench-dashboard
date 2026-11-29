export const COMPANY_NAMES={qianjue:'千觉机器人',xinyi:'星依智能',boden:'博登智能',custom:'自定义',inventory:'存量记录'}
export function companyName(source){return COMPANY_NAMES[source]||source||'未标注'}
export function canAssignDataset(task,dataset){
  // A similar task name is not evidence that another company collected it.
  return !dataset.collector||(!task.source&&!task.sources?.length)||(task.sources||[task.source]).includes(dataset.collector)
}
