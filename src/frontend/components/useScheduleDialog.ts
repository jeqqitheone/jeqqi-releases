import {useEffect,useLayoutEffect,useRef,type KeyboardEvent} from 'react';
export function useScheduleDialog<T extends HTMLElement=HTMLDivElement>(close:()=>void,trap=true) {
 const ref=useRef<T>(null),previous=useRef(document.activeElement as HTMLElement|null);
 useEffect(()=>{ref.current?.querySelector<HTMLElement>('button,input,select')?.focus();return()=>{previous.current?.isConnected&&previous.current.focus();};},[]);
 useLayoutEffect(()=>{const active=document.activeElement;if(ref.current&&(active===document.body||active instanceof HTMLElement&&ref.current.contains(active)&&active.matches(':disabled')))ref.current.querySelector<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled)')?.focus();});
 const onKeyDown=(event:KeyboardEvent<T>)=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
  if(event.key==='Tab'&&trap){const nodes=[...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,a[href]')].filter(e=>e.getClientRects().length>0),i=nodes.indexOf(document.activeElement as HTMLElement);event.preventDefault();nodes[(i+(event.shiftKey?-1:1)+nodes.length)%nodes.length]?.focus();}
 };
 return {ref,onKeyDown};
}
