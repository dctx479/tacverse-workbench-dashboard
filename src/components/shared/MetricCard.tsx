import type {ReactNode} from 'react'
export function MetricCard({label,value,detail,testId}:{label:string;value:ReactNode;detail?:ReactNode;testId?:string}) {
  return <section className="surface flex min-w-0 flex-col p-4 md:p-5"><p className="text-sm text-gray-600">{label}</p><p className="my-3 break-words text-2xl font-medium leading-8 tabular-nums text-gray-900 md:text-3xl" data-testid={testId}>{value}</p>{detail&&<p className="mt-auto text-xs leading-5 text-gray-500">{detail}</p>}</section>
}
