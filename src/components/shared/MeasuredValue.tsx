export function MeasuredValue({value,known,unknown=0,decimals,suffix='',unknownLabel='未统计'}:{value:number|null;known:number|null;unknown?:number;decimals?:number;suffix?:string;unknownLabel?:string}){
  const display=value??known
  return <div className="tabular-nums"><p className="font-medium">{display===null?unknownLabel:(decimals===undefined?display.toLocaleString():display.toFixed(decimals))+suffix}</p>{value===null&&display!==null&&<p className="mt-1 text-xs text-amber-800">已知部分{unknown?` · ${unknown} 条未统计`:''}</p>}</div>
}
