import type { Override } from "./dev-layout.ts";
import { overlapArea,type Rect } from "./dev-layout.ts";

export interface Slot {key:string;element:HTMLElement;level?:string}
export function collisionBox(slot:Slot):Rect {
 const text=slot.level==="element"&&!slot.element.matches("button,input,select,textarea,a,summary,svg,img,canvas")&&!!slot.element.textContent?.trim();
 const walker=text?document.createTreeWalker(slot.element,4):null,rects:DOMRect[]=[];
 for(let node=walker?.nextNode();node;node=walker?.nextNode())node.textContent?.trim()&&node.parentElement?.checkVisibility({visibilityProperty:true})&&(()=>{const range=document.createRange();range.selectNodeContents(node);rects.push(range.getBoundingClientRect());})();
 const r=slot.element.getBoundingClientRect(),x=rects.length?Math.min(...rects.map(r=>r.x)):r.x,y=rects.length?Math.min(...rects.map(r=>r.y)):r.y;
 let box={x,y,width:rects.length?Math.max(...rects.map(r=>r.right))-x:r.width,height:rects.length?Math.max(...rects.map(r=>r.bottom))-y:r.height};
 for(let element:HTMLElement|null=slot.element;element;element=element.parentElement){const style=getComputedStyle(element),r=element.getBoundingClientRect(),clipX=/auto|scroll|hidden|clip/.test(style.overflowX),clipY=/auto|scroll|hidden|clip/.test(style.overflowY),left=clipX?Math.max(box.x,r.x):box.x,top=clipY?Math.max(box.y,r.y):box.y,right=clipX?Math.min(box.x+box.width,r.right):box.x+box.width,bottom=clipY?Math.min(box.y+box.height,r.bottom):box.y+box.height;box={x:left,y:top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};}
 return box;
}
export function collisionPeers(slot:Slot,slots:Slot[],baseline:Map<HTMLElement,Rect>,overrides:Record<string,Override>):Slot[] {
 return slots.filter(other=>other.level===slot.level&&other.element.closest(".workspace-overlay,.tutorial-popover,[role=dialog]")===slot.element.closest(".workspace-overlay,.tutorial-popover,[role=dialog]")&&other.element!==slot.element&&!other.element.contains(slot.element)&&!slot.element.contains(other.element)&&!overrides[other.key]?.overlap&&other.element.checkVisibility()&&(()=>{
  const a=collisionBox(slot),b=collisionBox(other),old=baseline.get(slot.element)!,before=baseline.get(other.element)!;
  return overlapArea(a,b)>overlapArea(old,before)+1;
 })());
}
export function layoutCollisions(slots:Slot[],baseline:Map<HTMLElement,Rect>,overrides:Record<string,Override>):Slot[] {
 return slots.filter(slot=>overrides[slot.key]!==undefined&&!overrides[slot.key].overlap&&collisionPeers(slot,slots,baseline,overrides).length>0);
}
// Reorder real sibling nodes, preserving noneditable slots and the DOM focus order.
export function arrangeSlots(parent:HTMLElement,slots:Slot[],original:Node[],overrides:Record<string,Override>):void {
 const live=original.filter(node=>node.parentNode===parent);let position=0;
 const natural=Array.from(parent.childNodes).map(node=>live.includes(node)?live[position++]:node),members=slots.filter(slot=>slot.element.parentNode===parent).sort((a,b)=>natural.indexOf(a.element)-natural.indexOf(b.element));
 const ordered=[...members].sort((a,b)=>(overrides[a.key]?.order??natural.indexOf(a.element))-(overrides[b.key]?.order??natural.indexOf(b.element)));
 const active=members.some(slot=>overrides[slot.key]?.order!==undefined),areas=active?members.map(slot=>getComputedStyle(slot.element).gridArea):[];
 let index=0;
 const next=natural.map(node=>members.some(slot=>slot.element===node)?ordered[index++].element:node);
 next.forEach((node,i)=>node!==parent.childNodes[i]&&parent.insertBefore(node,parent.childNodes[i]??null));
 active&&ordered.forEach((slot,i)=>areas[i]!=="auto"&&areas[i]!=="auto / auto / auto / auto"&&slot.element.style.setProperty("grid-area",areas[i]));
}
export const layoutZoom=(element:HTMLElement):number=>{
 let scale=1;for(let e:HTMLElement|null=element;e;e=e.parentElement)scale*=Number(getComputedStyle(e).zoom)||1;return scale;
};
export function applyLayoutStyle(element:HTMLElement,value:Override):void {
 const align={start:"start",center:"center",end:"end",stretch:"stretch"};
 const parent=element.parentElement&&getComputedStyle(element.parentElement),column=parent?.display.includes("flex")&&parent.flexDirection.startsWith("column");
 const axis=column?value.alignX:value.alignY;
 const settings:Record<string,string|undefined>={zoom:value.scale===undefined?undefined:String(value.scale),gap:value.gap===undefined?undefined:`${value.gap}px`,padding:value.padding===undefined?undefined:`${value.padding}px`,margin:value.margin===undefined?undefined:`${value.margin}px`,"font-size":value.fontSize===undefined?undefined:`${value.fontSize}px`,"font-weight":value.fontWeight===undefined?undefined:String(value.fontWeight),"justify-self":value.alignX===undefined?undefined:align[value.alignX],"align-self":axis===undefined?undefined:align[axis],"align-content":value.alignY===undefined?undefined:align[value.alignY],"justify-content":value.alignX===undefined?undefined:align[value.alignX],"text-align":value.textAlign??(value.alignX===undefined||value.alignX==="stretch"?undefined:({start:"left",center:"center",end:"right"})[value.alignX])};
 Object.entries(settings).filter(([,v])=>v!==undefined).forEach(([key,v])=>element.style.setProperty(key,v!,"important"));
}
export function controlsReachable(element:HTMLElement):boolean {
 const selector="button,input,select,textarea,a[href],summary";
 const clipped=(e:HTMLElement)=>{const s=getComputedStyle(e);return s.textOverflow!=="ellipsis"&&(/hidden|clip/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+1||/hidden|clip/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+1);};
 const controls=[...(element.matches(selector)?[element]:[]),...Array.from(element.querySelectorAll<HTMLElement>(selector))];
 return !clipped(element)&&controls.filter(e=>!e.closest(".dev-layout")&&e.checkVisibility({visibilityProperty:true})).every(control=>{
  const r=control.getBoundingClientRect();let okay=r.width>0&&r.height>0,scrollX=false,scrollY=false,visible=r.x+r.width/2>=0&&r.y+r.height/2>=0&&r.x+r.width/2<innerWidth&&r.y+r.height/2<innerHeight;
  for(let e=control.parentElement;e;e=e.parentElement){const s=getComputedStyle(e),b=e.getBoundingClientRect(),clipX=/auto|scroll|hidden|clip/.test(s.overflowX),clipY=/auto|scroll|hidden|clip/.test(s.overflowY);scrollX=scrollX||/auto|scroll/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+1;scrollY=scrollY||/auto|scroll/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+1;okay=okay&&(scrollX||!/hidden|clip/.test(s.overflowX)||r.left>=b.left-1&&r.right<=b.right+1)&&(scrollY||!/hidden|clip/.test(s.overflowY)||r.top>=b.top-1&&r.bottom<=b.bottom+1);visible=visible&&(!clipX||r.x+r.width/2>=b.left&&r.x+r.width/2<=b.right)&&(!clipY||r.y+r.height/2>=b.top&&r.y+r.height/2<=b.bottom);}
  const inert=control.inert;control.inert=false;
  try {const hit=visible?document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2).find(node=>!node.closest(".dev-layout")):null;okay=okay&&(!visible||hit===control||!!hit&&control.contains(hit)||!!hit&&hit.closest("label")?.contains(control)===true);}
  finally {control.inert=inert;}
  return okay;
 });
}
