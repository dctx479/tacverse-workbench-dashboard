import type {ReactNode} from 'react'

export function PageHeader({title,description,children}:{title:string;description:ReactNode;children?:ReactNode}) {
  return <header className="flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0 flex-1 basis-72"><h1 className="text-2xl font-medium leading-8 md:text-3xl md:leading-10">{title}</h1><div className="mt-2 max-w-3xl text-sm leading-6 text-gray-600">{description}</div></div>
    {children&&<div className="flex flex-wrap items-center gap-3">{children}</div>}
  </header>
}
