'use client'
import {useEffect,useRef} from 'react'
export function useDialogFocus(active=true) {
  const ref=useRef<HTMLElement|null>(null)
  useEffect(()=>{
    if(!active||!ref.current)return
    const dialog=ref.current,previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    const focusable=()=>Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]')).filter(element=>element.getClientRects().length)
    const frame=requestAnimationFrame(()=>{(focusable()[0]||dialog).focus()})
    const listener=(event:KeyboardEvent)=>{
      if(event.key!=='Tab')return
      const elements=focusable(),first=elements[0],last=elements.at(-1)
      if(!first){event.preventDefault();dialog.focus()}
      else if(event.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement))){event.preventDefault();last?.focus()}
      else if(!event.shiftKey&&(document.activeElement===last||!dialog.contains(document.activeElement))){event.preventDefault();first.focus()}
    }
    dialog.addEventListener('keydown',listener)
    return()=>{cancelAnimationFrame(frame);document.body.style.overflow=overflow;dialog.removeEventListener('keydown',listener);if(previous?.isConnected)previous.focus()}
  },[active])
  return ref
}
