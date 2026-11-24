import type {AnchorHTMLAttributes} from 'react'
// Pages hosts static files; use their canonical URLs for cross-page navigation.
export default function StaticLink({href,...props}:AnchorHTMLAttributes<HTMLAnchorElement> & {href:string}) {
  const base=process.env.NEXT_PUBLIC_BASE_PATH||''
  const internal=href.startsWith('/')&&!href.startsWith('//')
  const parts=/^([^?#]*)(.*)$/.exec(href)!
  const path=parts[1].endsWith('/')?parts[1]:parts[1]+'/'
  const url=internal?base+path+parts[2]:href
  return <a {...props} href={url}/>
}
