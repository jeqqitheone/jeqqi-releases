import { useLayoutEffect,useRef,useState,type PointerEvent,type ReactNode } from "react";
import { devPresentation,toolbarPoint,useDevPresentation,type ToolPoint } from "../utils/dev-presentation.ts";

export function DevToolbar({children,mode,className}:{children:ReactNode;mode:"compact"|"editor";className:string}) {
 const state=useDevPresentation(),ref=useRef<HTMLElement>(null),gesture=useRef<{pointer:number;start:ToolPoint;origin:ToolPoint}|null>(null);
 const [home,setHome]=useState<ToolPoint>({x:8,y:8}),[draft,setDraft]=useState<ToolPoint|null>(null);
 const dimensions=()=>({width:ref.current?.offsetWidth??220,height:ref.current?.offsetHeight??28});
 const clamp=(point:ToolPoint)=>toolbarPoint(point,{width:innerWidth,height:innerHeight},dimensions());
 useLayoutEffect(()=>{
  const el=ref.current;
  if(!el)return;
  const brand=document.querySelector<HTMLElement>(".header-brand"),settings=document.querySelector(".settings-header");
  const update=()=>{const size=dimensions(),r=brand?.getBoundingClientRect(),next=clamp(mode==="editor"?{x:(innerWidth-size.width)/2,y:innerHeight-size.height-8}:settings?{x:(innerWidth-size.width)/2,y:r?.top??8}:{x:8,y:r?r.bottom+3:8});setHome(old=>old.x===next.x&&old.y===next.y?old:next);};
  update();const observer=new ResizeObserver(update);observer.observe(el);brand&&observer.observe(brand);window.addEventListener("resize",update);
  return()=>{observer.disconnect();window.removeEventListener("resize",update);};
 },[mode]);
 const point=clamp(draft??state.toolbar??home);
 const drag=(event:PointerEvent<HTMLButtonElement>)=>{
  const g=gesture.current;
  if(!g||g.pointer!==event.pointerId)return;
  event.preventDefault();event.stopPropagation();const next=clamp({x:g.origin.x+event.clientX-g.start.x,y:g.origin.y+event.clientY-g.start.y});setDraft(next);
  event.type==="pointerup"&&(devPresentation.move(next),gesture.current=null,setDraft(null));
 };
 // TODO: human review of specification-provided Dev labels and numeric drag control.
 return <aside ref={ref} className={className} style={{left:point.x,top:point.y,right:"auto",bottom:"auto",transform:"none"}} aria-label={mode==="editor"?"Edit Layout":"Dev toolbar"}>
  <span className="dev-toolbar-grip"><button type="button" aria-label="Dev toolbar" onPointerDown={event=>{event.button===0&&(event.preventDefault(),event.stopPropagation(),gesture.current={pointer:event.pointerId,start:{x:event.clientX,y:event.clientY},origin:point},event.currentTarget.setPointerCapture(event.pointerId));}} onPointerMove={drag} onPointerUp={drag} onLostPointerCapture={()=>{gesture.current=null;setDraft(null);}}>⠿</button></span>
  <span className="dev-presentation-switch"><button type="button" title="Ctrl+Shift+D" onClick={()=>devPresentation.toggle()}>Dev Features: ON</button></span>
  {children}
 </aside>;
}
