import {clsx,type ClassValue} from 'clsx'
import {twMerge} from 'tailwind-merge'
export function cn(...inputs:ClassValue[]){return twMerge(clsx(inputs))}
export function formatBytes(bytes:number|null,decimals=2){
  if(bytes===null||!Number.isFinite(bytes)||bytes<0)return '未统计'
  if(bytes===0)return '0 Bytes'
  const i=Math.min(4,Math.floor(Math.log(bytes)/Math.log(1024)))
  return `${Number((bytes/1024**i).toFixed(Math.max(0,decimals)))} ${['Bytes','KB','MB','GB','TB'][i]}`
}
export function formatDuration(seconds:number){return !Number.isFinite(seconds)||seconds<0?'未统计':seconds<60?`${seconds}s`:seconds<3600?`${Math.floor(seconds/60)}m`:`${(seconds/3600).toFixed(1)}h`}
export function formatDate(value:string){const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleString('zh-CN'):'未标注'}
export function getTaskStatusText(s:string){return ({planned:'计划中',in_progress:'进行中',completed:'已完成',merged:'已合并',failed:'失败'} as Record<string,string>)[s]||s}
export function getPlatformText(s:string){return ({huggingface:'HuggingFace',modelscope:'ModelScope',local:'本地',inventory:'汇总（HF / MS）'} as Record<string,string>)[s]||s}
export function getPriorityText(s:string){return ({S:'S级',A:'A级',B:'B级',C:'C级'} as Record<string,string>)[s]||s}
export function getSourceName(s:string){return ({qianjue:'千觉',xinyi:'星依智能',boden:'博登',custom:'自定义',inventory:'存量记录'} as Record<string,string>)[s]||s}
export function getSourceColor(s:string){return ({qianjue:'#2563eb',xinyi:'#7c3aed',boden:'#059669',custom:'#6b7280',inventory:'#b45309'} as Record<string,string>)[s]||'#6b7280'}
export function getSourceIcon(s:string){return ({qianjue:'QJ',xinyi:'XY',boden:'BD',custom:'自',inventory:'存'} as Record<string,string>)[s]||s}
function download(content:string,filename:string,type:string){const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement('a');link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export function downloadJSON(data:unknown,filename:string){download(JSON.stringify(data,null,2),filename,'application/json;charset=utf-8')}
export function downloadCSV(data:Record<string,unknown>[],filename:string){
  const headers=Array.from(new Set(data.flatMap(row=>Object.keys(row))))
  const escape=(value:unknown)=>{let text=value==null?'':typeof value==='object'?JSON.stringify(value):String(value);if(/^[=+@-]/.test(text))text=`'${text}`;return `"${text.replace(/"/g,'""')}"`}
  download('\ufeff'+[headers.map(escape),...data.map(row=>headers.map(h=>escape(row[h])))].map(r=>r.join(',')).join('\r\n'),filename,'text/csv;charset=utf-8')
}
