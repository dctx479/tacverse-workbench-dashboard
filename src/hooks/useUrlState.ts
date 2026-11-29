'use client'
import {useCallback,useState,useEffect} from 'react'
import {useSearchParams} from 'next/navigation'
import {readFilters,writeFilters} from '@/lib/filters.mjs'

/** Native history integrates with Next navigation and preserves static-export base paths. */
export function useUrlState<T extends object>(defaults:T) {
  const params=useSearchParams()
  const [state,setState]=useState(()=>readFilters(new URLSearchParams(params.toString()),defaults))
  useEffect(()=>{setState(readFilters(new URLSearchParams(window.location.search),defaults))},[params,defaults])
  const update=useCallback((patch:Partial<T>)=>{
    const current=new URLSearchParams(window.location.search)
    const nextState={...readFilters(current,defaults),...patch}
    setState(nextState)
    const next=writeFilters(current,nextState,defaults)
    const query=next.toString()
    window.history.replaceState(null,'',`${window.location.pathname}${query?'?'+query:''}${window.location.hash}`)
  },[defaults])
  const reset=useCallback(()=>update(defaults),[update,defaults])
  return {state,update,reset}
}
