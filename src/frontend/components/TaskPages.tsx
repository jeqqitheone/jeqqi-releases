import { useEffect,useRef,useState,type ReactNode } from "react";
import { taskPage } from "../utils/task-pages.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";

export function TaskPages({children,resetKey}:{children:ReactNode;resetKey:string}) {
 const viewport=useRef<HTMLDivElement>(null),pager=useRef<HTMLElement>(null);
 const [position,setPosition]=useState({page:0,pages:1});
 const measure=()=>{const el=viewport.current!,nav=pager.current!;const room=el.clientHeight+nav.getBoundingClientRect().height+(nav.hidden?0:parseFloat(getComputedStyle(el.parentElement!).rowGap)||0);const next=taskPage(el.scrollHeight<=room?room:el.clientHeight,el.scrollHeight,el.scrollTop);setPosition(old=>old.page===next.page&&old.pages===next.pages?old:next);};
 useEffect(()=>{
  const el=viewport.current,nav=pager.current;
  if(!el||!nav)return;
  const observer=new ResizeObserver(measure);observer.observe(el);Array.from(el.children).forEach(child=>observer.observe(child));measure();
  return ()=>observer.disconnect();
 },[children]);
 useEffect(()=>{viewport.current?.scrollTo({top:0});},[resetKey]);
 const previous=Math.max(0,position.page-1),next=Math.min(position.pages-1,position.page+1);
 const turn=(page:number)=>{const el=viewport.current!;el.scrollTop=page*el.clientHeight;measure();};
 // TODO: human review of numeric task-page navigation; existing task-list labels are retained.
 return <>
  <div className="task-list-window" role="region" aria-label="Task list" tabIndex={0} ref={viewport} onScroll={measure} data-layout-id={layoutEditingBuild?"tasks-view-task-list-5975f3":undefined}>
   {children}
  </div>
  <nav className="task-pagination" aria-label="Tasks" hidden={position.pages===1} ref={pager} data-layout-id={layoutEditingBuild?"task-pages-navigation":undefined}>
   <button type="button" aria-label={`${previous+1} / ${position.pages}`} disabled={position.page===0} onClick={()=>turn(previous)} data-layout-id={layoutEditingBuild?"task-pages-previous":undefined}>←</button>
   <output aria-live="polite" data-layout-id={layoutEditingBuild?"task-pages-position":undefined}>{position.page+1} / {position.pages}</output>
   <button type="button" aria-label={`${next+1} / ${position.pages}`} disabled={position.page===position.pages-1} onClick={()=>turn(next)} data-layout-id={layoutEditingBuild?"task-pages-next":undefined}>→</button>
  </nav>
 </>;
}
