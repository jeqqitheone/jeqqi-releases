import { catalog,layoutLevel,visibleScreen } from "./layout-catalog.ts";
import { discoverElements,graphical,layoutHash,type EditLevel } from "./layout-elements.ts";
import { regionKey,type Override,type Layout,type Breakpoint,type Rect } from "./dev-layout.ts";
import { layoutZoom } from "./layout-dom.ts";
import { screenPoint,type CanvasPose,type CanvasView } from "./freeform-model.ts";
import { assertLocal } from "./local-records.ts";

export interface CanvasTarget {id:string;key:string;instanceKey?:string;ref:string;name:string;element:HTMLElement;parent?:HTMLElement;level:EditLevel;depth:number;graphic:boolean;typography:boolean;promotable:boolean}
const refs=new WeakMap<Element,string>();let sequence=0;
export const toolNode=(node:Node)=>!!((node as Element).closest?.(".dev-layout,[data-layout-placeholder]")??node.parentElement?.closest(".dev-layout,[data-layout-placeholder]"));
export const boxOf=(e:Element):Rect=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
export function collectCanvasTargets():CanvasTarget[] {
 const screen=visibleScreen();
 const registered=catalog.flatMap(([id,name,selector])=>Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(e=>!toolNode(e)).slice(0,1).map(element=>({id,name,element,level:layoutLevel(id),graphic:graphical(element),typography:!graphical(element)})));
 const targets=[...registered,...discoverElements(new Set(registered.map(r=>r.element)))].filter(r=>!toolNode(r.element)).sort((a,b)=>a.element.compareDocumentPosition(b.element)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
 const elements=new Set(targets.map(r=>r.element));
 return targets.map(r=>{
  const e=r.element,instance=e.closest<HTMLElement>("[data-layout-instance]")?.dataset.layoutInstance;
  const ref=refs.get(e)??`node-${++sequence}`;refs.set(e,ref);
  let parent=e.parentElement,depth=0;for(let p=e.parentElement;p;p=p.parentElement)depth++;
  while(parent&&!elements.has(parent))parent=parent.parentElement;
  return {...r,name:e.matches(".brand-logo")?"Logo":r.name,key:regionKey(screen,r.id),instanceKey:instance?regionKey(screen,`el-${layoutHash(r.id+"/"+instance)}`):undefined,ref,parent:parent??undefined,depth,promotable:typeof e.showPopover==="function"};
 });
}
export const targetOverride=(t:CanvasTarget,layout:Layout,bp:Breakpoint)=>layout[bp][t.instanceKey??""]??layout[bp][t.key]??layout[bp][t.id];
export const poseFromBox=(r:Rect,depth:number,frame:{width:number;height:number},space:"canvas"|"template"="canvas"):CanvasPose=>({...r,scaleX:1,scaleY:1,layer:depth,originX:r.x,originY:r.y,basisWidth:Math.max(1/64,r.width),basisHeight:Math.max(1/64,r.height),frameWidth:frame.width,frameHeight:frame.height,space});
interface StyleValue {value:string;priority:string;applied?:string;appliedPriority?:string}
const longhands:Record<string,string[]>={inset:["top","right","bottom","left"],padding:["padding-top","padding-right","padding-bottom","padding-left"],margin:["margin-top","margin-right","margin-bottom","margin-left"],border:["top","right","bottom","left"].flatMap(side=>["width","style","color"].map(part=>`border-${side}-${part}`))};
// Floating header controls stay above dashboard panels; transient dialogs stay above both.
const surfaceOrder=(e:HTMLElement)=>e.closest(".workspace-overlay,.tutorial-overlay,.tutorial-popover,.task-browser-popover")?2:e.matches(".main-header")||e.closest(".header-controls")?1:0;
interface PaintRecord {styles:Map<string,StyleValue>;popover:string|null;canvasPopover:string|null;placeholder:HTMLElement|null}

// Promotion changes painting, not React/DOM ownership. Empty hidden slots reserve the coded layout.
export class CanvasPainter {
 private records=new Map<HTMLElement,PaintRecord>();
 private originalBoxes=new Map<HTMLElement,Rect>();
 private probe:CSSStyleDeclaration|null=null;
 baseline(e:HTMLElement){return this.originalBoxes.get(e)??boxOf(e);}
 private record(e:HTMLElement):PaintRecord {const r=this.records.get(e)??{styles:new Map(),popover:e.getAttribute("popover"),canvasPopover:e.getAttribute("data-layout-canvas-popover"),placeholder:null};this.records.set(e,r);return r;}
 // Track longhands so later coordinate writes cannot look like external edits to an inset shorthand.
 private style(e:HTMLElement,key:string,value:string){
  const r=this.record(e),probe=this.probe??=document.createElement("span").style;probe.cssText="";probe.setProperty(key,value,"important");
  (longhands[key]??[key]).forEach(name=>{const old=r.styles.get(name)??{value:e.style.getPropertyValue(name),priority:e.style.getPropertyPriority(name)};r.styles.set(name,old);e.style.setProperty(name,probe.getPropertyValue(name),"important");old.applied=e.style.getPropertyValue(name);old.appliedPriority=e.style.getPropertyPriority(name);});
 }
 restore(){
  for(const [e,r] of this.records){
   e.matches(":popover-open")&&e.hidePopover();
   r.popover===null?e.removeAttribute("popover"):e.setAttribute("popover",r.popover);
   r.canvasPopover===null?e.removeAttribute("data-layout-canvas-popover"):e.setAttribute("data-layout-canvas-popover",r.canvasPopover);
   for(const [key,value] of r.styles){const externallyChanged=value.applied!==undefined&&(e.style.getPropertyValue(key)!==value.applied||e.style.getPropertyPriority(key)!==value.appliedPriority);externallyChanged&&(value.value=e.style.getPropertyValue(key),value.priority=e.style.getPropertyPriority(key));e.style.setProperty(key,value.value,value.priority);value.applied=undefined;}
   r.placeholder?.remove();r.placeholder=null;
   e.isConnected||this.records.delete(e);
  }
 }
 private reserve(e:HTMLElement,r:Rect){
  const record=this.record(e),style=getComputedStyle(e),slot=document.createElement("jeqqi-layout-slot");
  slot.setAttribute("data-layout-placeholder","");slot.setAttribute("aria-hidden","true");slot.inert=true;
  const zoom=layoutZoom(e),values:Record<string,string>={display:style.display==="inline"?"inline-block":style.display,width:`${r.width/zoom}px`,height:`${r.height/zoom}px`,"min-width":"0","min-height":"0","max-width":"none","max-height":"none","box-sizing":"border-box",visibility:"hidden","pointer-events":"none",overflow:"hidden"};
  for(const key of ["margin-top","margin-right","margin-bottom","margin-left","flex-basis","flex-grow","flex-shrink","grid-area","align-self","justify-self","vertical-align"])values[key]=style.getPropertyValue(key);
  Object.entries(values).forEach(([key,value])=>slot.style.setProperty(key,value,"important"));e.after(slot);record.placeholder=slot;
 }
 paint(targets:CanvasTarget[],layout:Layout,bp:Breakpoint,view:CanvasView,editing:boolean,ui:HTMLElement|null){
  const focused=document.activeElement as HTMLElement|null,root=document.querySelector<HTMLElement>("#root");
  const surfaces=Array.from(document.querySelectorAll<HTMLElement>(".workspace-overlay,.tutorial-overlay,.tutorial-popover,.task-browser-popover")).filter(e=>!toolNode(e)&&e.checkVisibility({visibilityProperty:true}));
  // A normal overlay owns the foreground until dismissal; repainting its background would reorder the top layer.
  if(!editing&&this.records.get(root!)?.styles.get("transform")?.applied===undefined&&surfaces.length){
   const fresh=surfaces.filter(e=>!e.matches(":popover-open"));fresh.forEach(e=>this.promoteSurface(e,boxOf(e)));
   fresh.length&&ui&&(ui.matches(":popover-open")&&ui.hidePopover(),ui.showPopover());return;
  }
  this.restore();
  const connected=targets.filter(t=>t.element.isConnected),visible=connected.filter(t=>t.element.checkVisibility({visibilityProperty:true}));
  this.originalBoxes=new Map(connected.map(t=>[t.element,boxOf(t.element)]));
  const active=visible.flatMap(t=>{const override=targetOverride(t,layout,bp);return override?[{t,override,base:this.baseline(t.element)}]:[];});
  editing&&root&&Object.entries({transform:`translate(${view.x}px,${view.y}px) scale(${view.zoom})`,"transform-origin":"0 0"}).forEach(([key,value])=>this.style(root,key,value));
  const moved=active.filter(({t,override})=>t.promotable&&(override.canvas!==undefined||override.dx!==0||override.dy!==0||override.width!==null||override.height!==null||override.scale!==undefined||override.anchor!==undefined&&override.anchor!=="flow"));
  const portalRoots=surfaces.filter(e=>!connected.some(t=>t.element===e&&moved.some(m=>m.t===t)));
  const boundaries=new Set(catalog.filter(([id])=>layoutLevel(id)!=="screen").map(([id])=>id as string));
  const candidates=visible.filter(t=>t.promotable&&boundaries.has(t.id)&&!moved.some(m=>m.t.element===t.element||m.t.element.contains(t.element)));
  const defaults=moved.length?candidates.filter(t=>!candidates.some(parent=>parent!==t&&parent.element.contains(t.element))).map(t=>({t,override:targetOverride(t,layout,bp)??{dx:0,dy:0,width:null,height:null},base:this.baseline(t.element)})):[];
  const entries=[...moved,...defaults].map(({t,override,base})=>({t,override,base,canvas:override.canvas??{...poseFromBox(base,t.depth,{width:innerWidth,height:innerHeight}),x:base.x+override.dx,y:base.y+override.dy,width:override.width??base.width,height:override.height??base.height,scaleX:override.scale??1,scaleY:override.scale??1}}));
  entries.forEach(({t,base})=>this.reserve(t.element,base));
  entries.sort((a,b)=>surfaceOrder(a.t.element)-surfaceOrder(b.t.element)||a.canvas.layer-b.canvas.layer||a.t.depth-b.t.depth);
  const plainStyles=(e:HTMLElement,v:Override)=>{
   const values:Record<string,string|undefined>={"font-size":v.fontSize===undefined?undefined:`${v.fontSize}px`,"font-weight":v.fontWeight===undefined?undefined:String(v.fontWeight),"text-align":v.textAlign,padding:v.padding===undefined?undefined:`${v.padding}px`,gap:v.gap===undefined?undefined:`${v.gap}px`,margin:v.margin===undefined?undefined:`${v.margin}px`,"white-space":v.wrap==="wrap"?"normal":v.wrap,"overflow-wrap":v.wrap==="wrap"?"anywhere":undefined,"align-items":v.alignY,"justify-content":v.alignX,visibility:v.visible===false?"hidden":undefined};
   Object.entries(values).filter(([,value])=>value!==undefined).forEach(([key,value])=>this.style(e,key,value!));
  };
  active.filter(a=>!moved.some(m=>m.t===a.t)).forEach(({t,override})=>plainStyles(t.element,override));
  const promotedDialog=new Set<HTMLElement>();
  const raiseTools=editing||portalRoots.length===0||portalRoots.some(e=>!e.matches(":popover-open"));
  const promote=(e:HTMLElement)=>{e.setAttribute("data-layout-canvas-popover","");e.setAttribute("popover","manual");e.matches(":popover-open")||e.showPopover();};
  for(const {t,override,base,canvas} of entries){
   const dialog=t.element.closest<HTMLElement>(".workspace-overlay,.tutorial-overlay,.tutorial-popover,.task-browser-popover");
   dialog&&portalRoots.includes(dialog)&&!promotedDialog.has(dialog)&&(this.promoteSurface(dialog,boxOf(dialog)),promotedDialog.add(dialog));
   const e=t.element,ancestorZoom=e.parentElement?layoutZoom(e.parentElement):1,style=getComputedStyle(e),font=parseFloat(style.fontSize)*layoutZoom(e);
   const anchoredX=override.anchor?.includes("right")?innerWidth-canvas.frameWidth:override.anchor&&["top","center","bottom"].includes(override.anchor)?(innerWidth-canvas.frameWidth)/2:0;
   const anchoredY=override.anchor?.includes("bottom")?innerHeight-canvas.frameHeight:override.anchor&&["left","center","right"].includes(override.anchor)?(innerHeight-canvas.frameHeight)/2:0;
   const world={x:canvas.x+(canvas.space==="template"?base.x-canvas.originX:0)+anchoredX,y:canvas.y+(canvas.space==="template"?base.y-canvas.originY:0)+anchoredY},point=screenPoint(world,view);
   const values:Record<string,string>={position:"fixed",inset:"auto",left:`${point.x}px`,top:`${point.y}px`,width:`${canvas.width}px`,height:`${canvas.height}px`,"min-width":"0","min-height":"0","max-width":"none","max-height":"none",margin:"0","box-sizing":"border-box",overflow:"visible",display:style.display==="inline"?"block":style.display,zoom:String(1/ancestorZoom),translate:"none",scale:"none",rotate:"none",transform:`scale(${canvas.scaleX*view.zoom},${canvas.scaleY*view.zoom}) rotate(${override.rotation??0}deg)`,"transform-origin":"0 0","font-size":`${override.fontSize??font}px`,"flex-grow":"0","flex-shrink":"0","flex-basis":"auto","position-area":"none"};
   Object.entries(values).forEach(([key,value])=>this.style(e,key,value));plainStyles(e,override);
   t.graphic&&e.textContent?.trim()&&!e.querySelector("svg,img")&&this.style(e,"font-size",`${override.iconSize??(override.fontSize??font)*canvas.width/canvas.basisWidth}px`);
   const graphics=Array.from(e.querySelectorAll<HTMLElement>("svg,img")).filter(_g=>t.graphic||override.iconSize!==undefined);
   graphics.forEach(g=>{const original=this.baseline(g),w=override.iconSize??original.width*canvas.width/canvas.basisWidth,h=override.iconSize??original.height*canvas.height/canvas.basisHeight;this.style(g,"width",`${w}px`);this.style(g,"height",`${h}px`);this.style(g,"flex-shrink","0");this.style(g,"max-width","none");});
   e.matches("img")&&this.style(e,"object-fit",override.aspectLock===false?"fill":"contain");
   promote(e);
  }
  portalRoots.filter(e=>!promotedDialog.has(e)).forEach(e=>this.promoteSurface(e,boxOf(e)));
  ui&&raiseTools&&(ui.matches(":popover-open")&&ui.hidePopover(),promote(ui));
  focused?.isConnected&&focused!==document.body&&focused.focus({preventScroll:true});
 }
 private promoteSurface(e:HTMLElement,r:Rect){const viewport=e.matches(".workspace-overlay"),box=viewport?{x:0,y:0,width:innerWidth,height:innerHeight}:r;Object.entries({position:"fixed",inset:"auto",left:`${box.x}px`,top:`${box.y}px`,width:viewport?"100dvw":`${box.width}px`,height:viewport?"100dvh":`${box.height}px`,margin:"0",display:getComputedStyle(e).display,...(viewport?{"max-width":"none","max-height":"none","box-sizing":"border-box",border:"0",overflow:"visible"}:{})}).forEach(([key,value])=>this.style(e,key,value));e.setAttribute("data-layout-canvas-popover","");e.setAttribute("popover","manual");e.matches(":popover-open")||e.showPopover();}
 capture(t:CanvasTarget,view:CanvasView,layout:Layout,bp:Breakpoint,template:boolean):Override {
  assertLocal(t.promotable);const style=getComputedStyle(t.element),alignment=style.textAlign,wrap=style.whiteSpace==="nowrap"?"nowrap":style.whiteSpace==="pre-wrap"?"pre-wrap":"wrap",old=targetOverride(t,layout,bp)??{dx:0,dy:0,width:null,height:null},r=boxOf(t.element),point={x:(r.x-view.x)/view.zoom,y:(r.y-view.y)/view.zoom};
  const canvas=old.canvas??poseFromBox({...point,width:r.width/view.zoom,height:r.height/view.zoom},t.depth,{width:innerWidth,height:innerHeight},template?"template":"canvas");
  const base=this.baseline(t.element),offset=canvas.space==="template"?{x:base.x-canvas.originX,y:base.y-canvas.originY}:{x:0,y:0};
  return {...old,fontWeight:old.fontWeight??Number(style.fontWeight),textAlign:old.textAlign??(alignment==="center"||alignment==="right"?alignment:"left"),wrap:old.wrap??wrap,fontSize:old.fontSize??parseFloat(style.fontSize)*layoutZoom(t.element),dx:0,dy:0,width:null,height:null,scale:undefined,canvas:{...canvas,x:canvas.x+offset.x,y:canvas.y+offset.y,originX:base.x,originY:base.y,space:template?"template":"canvas"},aspectLock:old.aspectLock??t.graphic};
 }
}
