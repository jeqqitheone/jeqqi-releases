import type {PointerEvent as ReactPointerEvent} from "react";

type Place=(id:string,after:boolean)=>void;
const targets=new WeakMap<HTMLElement,{list:string;place:Place}>();
export const orderTarget=(list:string,place:Place)=>(node:HTMLElement|null)=>{node&&(node.setAttribute("data-order-target",list),targets.set(node,{list,place}));};

// Captured pointers keep in-app ordering independent of Windows' native OLE drag loop.
export function orderPointer(event:ReactPointerEvent<HTMLButtonElement>,list:string,id:string,label:string):()=>void {
 event.preventDefault();event.stopPropagation();
 const handle=event.currentTarget,pointer=event.pointerId,x=event.clientX,y=event.clientY;
 handle.focus();handle.setPointerCapture(pointer);
 const preview=document.createElement("div");preview.className="order-preview";preview.textContent=label;
 let active=false,target:{node:HTMLElement;after:boolean}|null=null;
 const update=(e:PointerEvent)=>{
  active||=Math.hypot(e.clientX-x,e.clientY-y)>=6;
  target?.node.removeAttribute("data-order-drop");
  const node=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-order-target]"),registered=node&&targets.get(node);
  target=active&&node&&registered?.list===list?{node,after:e.clientY>node.getBoundingClientRect().top+node.getBoundingClientRect().height/2}:null;
  target?.node.setAttribute("data-order-drop",target.after?"after":"before");
  active&&(handle.setAttribute("data-dragging","true"),document.body.append(preview),preview.style.left=`${e.clientX+12}px`,preview.style.top=`${e.clientY+12}px`);
 };
 const cleanup=()=>{
  handle.removeEventListener("pointermove",move);handle.removeEventListener("pointerup",finish);handle.removeEventListener("pointercancel",cleanup);handle.removeEventListener("lostpointercapture",cleanup);handle.removeEventListener("keydown",key);
  handle.hasPointerCapture(pointer)&&handle.releasePointerCapture(pointer);
  handle.removeAttribute("data-dragging");target?.node.removeAttribute("data-order-drop");preview.remove();target=null;
 };
 const move=(e:PointerEvent)=>{e.pointerId===pointer&&update(e);};
 const finish=(e:PointerEvent)=>{e.pointerId===pointer&&(()=>{update(e);const drop=target,registered=drop&&targets.get(drop.node);cleanup();drop&&registered?.place(id,drop.after);})();};
 const key=(e:KeyboardEvent)=>{e.key==="Escape"&&(e.preventDefault(),e.stopPropagation(),cleanup());};
 handle.addEventListener("pointermove",move);handle.addEventListener("pointerup",finish);handle.addEventListener("pointercancel",cleanup);handle.addEventListener("lostpointercapture",cleanup);handle.addEventListener("keydown",key);
 return cleanup;
}
