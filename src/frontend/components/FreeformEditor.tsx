import {moveGrip} from "../utils/editor-grip.ts";
import { useEffect,useLayoutEffect,useRef,useState,type PointerEvent as ReactPointerEvent,type Dispatch,type SetStateAction } from "react";
import { createPortal } from "react-dom";
import { assertLocal } from "../utils/local-records.ts";
import { emptyLayout,initialHistory,remember,undo,redo,layoutStorage,editorSessionStorage,resetScreen,validateLayout,RESIZE_EDGES,windowBreakpoint,type Layout,type Override,type Breakpoint,type ResizeEdge,type Rect } from "../utils/dev-layout.ts";
import { layoutCheckpoints,repairDevLayout } from "../utils/layout-recovery.ts";
import { canvasCheckpoints,validateCheckpoints,type CanvasCheckpoint } from "../utils/canvas-checkpoints.ts";
import { importLayout } from "../utils/dev-layout.ts";
import { visibleScreen } from "../utils/layout-catalog.ts";
import { CanvasPainter,collectCanvasTargets,targetOverride,boxOf,toolNode,type CanvasTarget } from "../utils/freeform-dom.ts";
import { groupBounds,worldPoint,resizeCanvas,snapCanvas,fitCanvas,type CanvasView,type CanvasPose } from "../utils/freeform-model.ts";
import { LayoutInspector,LayoutNumber } from "./LayoutInspector.tsx";
import { usePrayerSettings } from "../hooks/usePrayerSettings.ts";
import { initializeTemplate } from "../utils/layout-template.ts";
import { getAuthUser } from "../utils/auth.ts";
import { getLocalProfile } from "../utils/local-profile.ts";
import { profileStore,initializeVariants,archiveVariantImport,variantStore,selectVariant,otherVariant,type LayoutVariant } from "../utils/conditional-layout.ts";
import { setLayoutPreview,useLayoutPreview } from "../utils/layout-preview.ts";
import "./dev-layout.css";
import { devPresentation,useDevFeatures } from "../utils/dev-presentation.ts";
import { DevToolbar } from "./DevToolbar.tsx";

const homeView:CanvasView={x:0,y:0,zoom:1};
const arrows:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
interface Gesture {kind:"move"|"resize"|"font"|"pan";edge:ResizeEdge;pointer:number;start:{x:number;y:number};bounds:Rect;layout:Layout;values:Array<{target:CanvasTarget;key:string;value:Override;box:Rect;font:number}>;view:CanvasView}

export function FreeformEditor({requireAccess}:{requireAccess:()=>void}) {
 const settings=usePrayerSettings(),previewVariant=useLayoutPreview();
 const actual:LayoutVariant=(settings.showTimes??settings.enabled)?"visible":"hidden";
 const variant=previewVariant??actual;
 const [bp,setBp]=useState<Breakpoint>(()=>windowBreakpoint(innerWidth,innerHeight));
 const [identity]=useState(()=>getAuthUser()?`user:${getAuthUser()!.id}`:`local:${getLocalProfile().id}`);
 const [profile]=useState(()=>profileStore(requireAccess,localStorage,identity));
 const [loaded]=useState(()=>initializeEditor(requireAccess,profile,actual));
 useEffect(()=>{setLayoutPreview(null);},[actual]);
 useEffect(()=>()=>setLayoutPreview(null),[]);
 return <CanvasEditor key={`${identity}/${variant}`} requireAccess={requireAccess} profile={profile} loaded={loaded} variant={variant} actual={actual} bp={bp} setBp={setBp}/>;
}
function initializeEditor(requireAccess:()=>void,profile:ReturnType<typeof profileStore>,actual:LayoutVariant) {
  const result=repairDevLayout(requireAccess,profile,sessionStorage);
  try {
   const migration=result.writable?initializeTemplate(requireAccess,profile,sessionStorage):{warnings:[],migrated:false};
   const notices=result.writable?initializeVariants(requireAccess,profile,actual):[];
   const session=migration.migrated?editorSessionStorage(requireAccess,sessionStorage).load():result.session;
   return {...result,session,warnings:[...result.warnings,...migration.warnings,...notices],layout:result.writable?layoutStorage(requireAccess,profile).load():result.layout};
  }
  catch(cause){return {...result,session:{...result.session,editing:false,view:homeView},layout:emptyLayout(),writable:false,warnings:[...result.warnings,`The recovered layout could not be saved; the original backup is preserved. ${String(cause)}`]};}
}
function CanvasEditor({requireAccess,profile,loaded,variant,actual,bp,setBp}:{requireAccess:()=>void;profile:ReturnType<typeof profileStore>;loaded:ReturnType<typeof initializeEditor>;variant:LayoutVariant;actual:LayoutVariant;bp:Breakpoint;setBp:Dispatch<SetStateAction<Breakpoint>>}) {
 const devVisible=useDevFeatures();
 const contextStore=variantStore(profile,variant);
 const storage=layoutStorage(requireAccess,contextStore),checkpoints=layoutCheckpoints(requireAccess,contextStore),sessionStore=editorSessionStorage(requireAccess,sessionStorage);
 const [history,setHistory]=useState(()=>initialHistory(selectVariant(loaded.writable?layoutStorage(requireAccess,profile).load():loaded.layout,variant))),[preview,setPreview]=useState<Layout|null>(null),[session,setSession]=useState(()=>loaded.writable?sessionStore.load():loaded.session);
 const [view,setView]=useState<CanvasView>(session.view??homeView);
 const [targets,setTargets]=useState<CanvasTarget[]>([]),[selection,setSelection]=useState<string[]>([]),[screen,setScreen]=useState(visibleScreen),[revision,setRevision]=useState(0);
 const [navigating,setNavigating]=useState(false),[scope,setScope]=useState("instance"),[level,setLevel]=useState("all"),[search,setSearch]=useState(""),[hierarchy,setHierarchy]=useState(false),[inspector,setInspector]=useState(true);
 const [snap,setSnap]=useState(false),[neighbor,setNeighbor]=useState(false),[scaleContents,setScaleContents]=useState(false),[guides,setGuides]=useState<Array<{axis:"x"|"y";value:number}>>([]);
 const [snapshots,setSnapshots]=useState<CanvasCheckpoint[]>([]),[copyPending,setCopyPending]=useState(false),[panMode,setPanMode]=useState(false),[inspectorSide,setInspectorSide]=useState<"auto"|"left"|"right">("auto");
 const archiveStore=canvasCheckpoints(requireAccess,contextStore);
 const [spec,setSpec]=useState(""),[error,setError]=useState(""),[warnings,setWarnings]=useState(loaded.warnings),[clipboard,setClipboard]=useState<Override|null>(null),[gate,setGate]=useState(false);
 const painter=useRef(new CanvasPainter()),overlay=useRef<HTMLDivElement>(null),gesture=useRef<Gesture|null>(null),lastPoint=useRef<{x:number;y:number}|null>(null),space=useRef(false),latest=useRef(history.present);
 const effective=preview??history.present;latest.current=effective;
 const supported=typeof HTMLElement.prototype.showPopover==="function",writable=loaded.writable&&supported,editing=session.editing&&writable&&!gate&&devVisible,interacting=editing&&!navigating;
 const projection=editing?view:homeView;
 const selected=targets.filter(t=>selection.includes(t.ref)&&t.element.isConnected),primary=selected[0];
 const keyFor=(t:CanvasTarget)=>scope==="instance"&&t.instanceKey?t.instanceKey:t.key;
 const captured=(t:CanvasTarget)=>painter.current.capture(t,projection,effective,bp,keyFor(t)===t.key&&targets.filter(other=>other.key===t.key).length>1);
 const primaryValue=primary?.promotable?captured(primary):undefined;
 const boxes=selected.filter(t=>t.element.checkVisibility({visibilityProperty:true})||targetOverride(t,effective,bp)?.visible===false).map(t=>boxOf(t.element));
 const bounds=boxes.length?groupBounds(boxes):null;
 const commit=(value:Layout)=>{requireAccess();assertLocal(writable);validateLayout(value);storage.save(value);setHistory(h=>remember(h,value));setPreview(null);setGuides([]);setWarnings([]);setError("");};
 const persistView=(next:CanvasView)=>{assertLocal([next.x,next.y,next.zoom].every(Number.isFinite)&&next.zoom>0);setView(next);setSession(old=>{const value={...old,view:next,breakpoint:bp};sessionStore.save(value);return value;});};
 const toggle=()=>{requireAccess();assertLocal(writable);gesture.current=null;setPreview(null);setNavigating(false);const nextBp=session.editing?windowBreakpoint(innerWidth,innerHeight):bp,value={...session,editing:!session.editing,view,breakpoint:nextBp};sessionStore.save(value);setSession(value);setBp(nextBp);session.editing&&setLayoutPreview(null);};
 const freezeFonts=(owners:CanvasTarget[],layout:Layout)=>Object.fromEntries(targets.filter(t=>t.typography&&t.element.checkVisibility({visibilityProperty:true})&&owners.some(owner=>owner.element!==t.element&&owner.element.contains(t.element))).map(t=>[t.instanceKey??t.key,{...(targetOverride(t,layout,bp)??{dx:0,dy:0,width:null,height:null}),fontSize:parseFloat(getComputedStyle(t.element).fontSize)}]));
 const change=(patch:Partial<Override>,canvasPatch:Partial<CanvasPose>={})=>{
  assertLocal(primary&&primary.promotable);const next={...captured(primary),...patch,canvas:{...(patch.canvas??captured(primary).canvas!),...canvasPatch}};
  const c=next.canvas!,old=primaryValue!.canvas!,ratio=old.width/old.height;
  const aspect=next.aspectLock&&(canvasPatch.width!==undefined||canvasPatch.height!==undefined)?canvasPatch.width!==undefined?{height:c.width/ratio}:{width:c.height*ratio}:{};
  const fonts=canvasPatch.width!==undefined||canvasPatch.height!==undefined?freezeFonts([primary],effective):{};
  commit({...effective,[bp]:{...effective[bp],...fonts,[keyFor(primary)]:{...next,canvas:{...c,...aspect}}}});
 };
 const choose=(target:CanvasTarget,multiple=false,single=false)=>{
  const group=targetOverride(target,effective,bp)?.group,refs=group&&!single?targets.filter(t=>targetOverride(t,effective,bp)?.group===group).map(t=>t.ref):[target.ref];
  setSelection(old=>multiple?old.includes(target.ref)?old.filter(id=>!refs.includes(id)):[...new Set([...old,...refs])]:refs);
 };
 const hits=(x:number,y:number)=>{
  const painted=document.elementsFromPoint(x,y).filter(e=>!toolNode(e)),dialog=painted.find(e=>e.closest(".workspace-overlay,.tutorial-overlay,.tutorial-popover,.task-browser-popover"))?.closest(".workspace-overlay,.tutorial-overlay,.tutorial-popover,.task-browser-popover");
  const rank=(t:CanvasTarget)=>{const r=boxOf(t.element),inside=x>=r.x&&x<=r.x+r.width&&y>=r.y&&y<=r.y+r.height;return painted.findIndex(e=>e===t.element||t.element.contains(e)||inside&&(getComputedStyle(t.element).pointerEvents==="none"||t.element.hasAttribute("data-layout-graphic"))&&e.contains(t.element));};
  return targets.filter(t=>t.promotable&&t.element.checkVisibility({visibilityProperty:true})&&(!dialog||dialog.contains(t.element))&&(level==="all"||t.level===level)&&rank(t)>=0).sort((a,b)=>rank(a)-rank(b)||b.depth-a.depth);
 };
 const start=(event:PointerEvent|ReactPointerEvent,kind:Gesture["kind"],edge:ResizeEdge="se",items=selected)=>{
  requireAccess();event.preventDefault();event.stopPropagation();const members=[...new Set([...items,...targets.filter(t=>(kind==="move"||scaleContents)&&targetOverride(t,effective,bp)?.canvas&&items.some(owner=>owner.element!==t.element&&owner.element.contains(t.element)))])];
  const usable=members.filter(t=>t.promotable&&!targetOverride(t,effective,bp)?.locked);
  const values=usable.map(target=>{const r=boxOf(target.element),p=worldPoint(r,projection);return {target,key:keyFor(target),value:(()=>{const value=captured(target);return {...value,canvas:{...value.canvas!,...(value.anchor&&value.anchor!=="flow"?{x:p.x,y:p.y}:{})}};})(),box:{...p,width:r.width/projection.zoom,height:r.height/projection.zoom},font:parseFloat(getComputedStyle(target.element).fontSize)};});
  gesture.current={kind,edge,pointer:event.pointerId,start:{x:event.clientX,y:event.clientY},bounds:values.length?groupBounds(values.filter(v=>items.includes(v.target)).map(v=>v.box)):{x:0,y:0,width:1,height:1},layout:effective,values,view};
 };
 useEffect(()=>{
  const scan=()=>{const locked=document.querySelector(".salah-overlay,[data-schedule-workspace]")!==null;locked&&painter.current.restore();setGate(locked);setScreen(visibleScreen());const found=collectCanvasTargets();setTargets(old=>old.length===found.length&&old.every((t,i)=>t.element===found[i].element&&t.key===found[i].key&&t.name===found[i].name)?old:found);setRevision(n=>n+1);};
  scan();const observer=new MutationObserver(records=>records.some(record=>!toolNode(record.target)&&(record.type!=="childList"||[...record.addedNodes,...record.removedNodes].some(node=>!toolNode(node))))&&scan());observer.observe(document.body,{childList:true,subtree:true,characterData:true});
  const resize=()=>{gesture.current=null;setPreview(null);setBp(windowBreakpoint(innerWidth,innerHeight));setRevision(n=>n+1);},scroll=(event:Event)=>!toolNode(event.target as Node)&&setRevision(n=>n+1);
  window.addEventListener("resize",resize);document.addEventListener("scroll",scroll,true);
  return()=>{observer.disconnect();window.removeEventListener("resize",resize);document.removeEventListener("scroll",scroll,true);painter.current.restore();};
 },[]);
 useLayoutEffect(()=>()=>painter.current.restore(),[]);
 useLayoutEffect(()=>{supported&&!gate?painter.current.paint(targets,effective,bp,projection,editing,overlay.current??document.querySelector<HTMLElement>(".dev-layout-recovery")):painter.current.restore();},[targets,effective,bp,view,editing,gate,revision,devVisible]);
 useEffect(()=>{gesture.current=null;setPreview(null);setSelection([]);},[screen,bp]);
 useEffect(()=>{gesture.current=null;setPreview(null);setGuides([]);},[devVisible]);
 useEffect(()=>{
  const down=(event:PointerEvent)=>{
   if(!interacting||toolNode(event.target as Node)||(event.target as Element).closest?.(".salah-overlay"))return;
   lastPoint.current={x:event.clientX,y:event.clientY};
   if(space.current||event.button===1||panMode){start(event,"pan", "se",[]);return;}
   const options=hits(event.clientX,event.clientY),current=options.findIndex(t=>selection.includes(t.ref)),target=options[event.altKey?(current+1)%Math.max(1,options.length):0];
   event.preventDefault();event.stopPropagation();
   const group=target&&targetOverride(target,effective,bp)?.group,members=group&&!event.altKey?targets.filter(t=>targetOverride(t,effective,bp)?.group===group):target?[target]:[];
   target&&(choose(target,event.shiftKey,event.altKey),start(event,"move","se",event.shiftKey?[...new Set([...selected.filter(t=>!members.includes(t)),...members])]:selection.includes(target.ref)?selected:members));
  };
  const move=(event:PointerEvent)=>{
   const g=gesture.current;if(!g||g.pointer!==event.pointerId)return;
   event.preventDefault();event.stopPropagation();const dx=(event.clientX-g.start.x)/view.zoom,dy=(event.clientY-g.start.y)/view.zoom;
   if(g.kind==="pan"){setView({...g.view,x:g.view.x+event.clientX-g.start.x,y:g.view.y+event.clientY-g.start.y});return;}
   const raw=g.kind==="move"?{...g.bounds,x:g.bounds.x+dx,y:g.bounds.y+dy}:resizeCanvas(g.bounds,dx,dy,g.edge,g.values.length===1&&(g.values[0].value.aspectLock??false));
   const neighbors=targets.filter(t=>!g.values.some(v=>v.target.element===t.element||v.target.element.contains(t.element)||t.element.contains(v.target.element))&&t.element.checkVisibility({visibilityProperty:true})).map(t=>{const r=boxOf(t.element),p=worldPoint(r,projection);return {...p,width:r.width/view.zoom,height:r.height/view.zoom};});
   const result=g.kind==="move"?snapCanvas(raw,neighbors,snap,neighbor):{rect:raw,guides:[]},r=result.rect,sx=r.width/g.bounds.width,sy=r.height/g.bounds.height;
   const fonts=g.kind==="resize"&&!scaleContents?freezeFonts(g.values.map(v=>v.target),g.layout):{};
   const entries=g.values.map(v=>{
    const c=v.value.canvas!,factor=1+(Math.abs(dx)>Math.abs(dy)?dx/Math.max(1,v.box.width):dy/Math.max(1,v.box.height)),font=Math.max(1/64,v.font*factor);
    const canvas=g.kind==="font"?{...c,width:c.width*font/v.font,height:c.height*font/v.font}:{...c,x:c.x+(r.x-g.bounds.x)+(v.box.x-g.bounds.x)*(sx-1),y:c.y+(r.y-g.bounds.y)+(v.box.y-g.bounds.y)*(sy-1),width:scaleContents?c.width:c.width*sx,height:scaleContents?c.height:c.height*sy,scaleX:scaleContents?c.scaleX*sx:c.scaleX,scaleY:scaleContents?c.scaleY*sy:c.scaleY};
    return [v.key,{...v.value,anchor:"flow",canvas,...(g.kind==="font"?{fontSize:font}:{})}];
   });
   const next={...g.layout,[bp]:{...g.layout[bp],...fonts,...Object.fromEntries(entries)}};validateLayout(next);latest.current=next;setPreview(next);setGuides(result.guides);
  };
  const up=(event:PointerEvent)=>{const g=gesture.current;g&&g.pointer===event.pointerId&&(gesture.current=null,g.kind==="pan"?persistView(view):commit(latest.current));};
  const cancel=()=>{gesture.current=null;setPreview(null);setGuides([]);};
  const block=(event:Event)=>interacting&&!toolNode(event.target as Node)&&!(event.target as Element).closest?.(".salah-overlay")&&(event.preventDefault(),event.stopPropagation());
  const wheel=(event:WheelEvent)=>{const node=event.target as HTMLElement,panel=node.closest<HTMLElement>(".freeform-inspector,.freeform-tools,.freeform-hierarchy");panel&&node.matches("input[type=number]")&&(event.preventDefault(),panel.scrollBy({top:event.deltaY,left:event.deltaX}));if(!interacting||toolNode(event.target as Node))return;event.preventDefault();const point=worldPoint({x:event.clientX,y:event.clientY},view),zoom=view.zoom*Math.exp(-event.deltaY*.002);persistView(event.ctrlKey?{zoom,x:event.clientX-point.x*zoom,y:event.clientY-point.y*zoom}:{...view,x:view.x-event.deltaX,y:view.y-event.deltaY});};
  document.addEventListener("pointerdown",down,true);window.addEventListener("pointermove",move,true);window.addEventListener("pointerup",up,true);window.addEventListener("pointercancel",cancel);window.addEventListener("blur",cancel);document.addEventListener("wheel",wheel,{capture:true,passive:false});
  ["click","dblclick","dragstart"].forEach(type=>document.addEventListener(type,block,true));
  return()=>{document.removeEventListener("pointerdown",down,true);window.removeEventListener("pointermove",move,true);window.removeEventListener("pointerup",up,true);window.removeEventListener("pointercancel",cancel);window.removeEventListener("blur",cancel);document.removeEventListener("wheel",wheel,true);["click","dblclick","dragstart"].forEach(type=>document.removeEventListener(type,block,true));};
 },[interacting,targets,selection,effective,view,bp,snap,neighbor,scaleContents,scope,level,panMode]);
 const nudge=(delta:[number,number],resize=false,large=false)=>{
  const step=large?10:1,values=selected.filter(t=>t.promotable&&!targetOverride(t,effective,bp)?.locked).map(t=>{const v=captured(t),c=v.canvas!;return [keyFor(t),{...v,canvas:{...c,x:c.x+(resize?0:delta[0]*step),y:c.y+(resize?0:delta[1]*step),width:Math.max(1/64,c.width+(resize?delta[0]*step:0)),height:Math.max(1/64,c.height+(resize?delta[1]*step:0))}}];});
  commit({...effective,[bp]:{...effective[bp],...(resize?freezeFonts(selected,effective):{}),...Object.fromEntries(values)}});
 };
 useEffect(()=>{
  const key=(event:KeyboardEvent)=>{
   event.type==="keyup"&&event.code==="Space"&&(space.current=false);
   const node=event.target as HTMLElement,typing=node.matches("input,textarea,select,[contenteditable=true]"),modified=event.ctrlKey||event.metaKey;
   if(gate||!writable||!devPresentation.get().enabled)return;
   modified&&event.shiftKey&&event.code==="KeyL"&&(event.preventDefault(),toggle());
   modified&&event.shiftKey&&event.code==="Digit0"&&(event.preventDefault(),commit(emptyLayout()),persistView(homeView));
   if(!editing||typing)return;
   event.code==="Space"&&!toolNode(node)&&(event.preventDefault(),space.current=event.type==="keydown");
   if(event.type!=="keydown"||toolNode(node))return;
   arrows[event.key]&&(event.preventDefault(),nudge(arrows[event.key],event.altKey,event.shiftKey));
   modified&&event.code==="KeyZ"&&(event.preventDefault(),setHistory(h=>{const next=event.shiftKey?redo(h):undo(h);storage.save(next.present);return next;}));
   modified&&event.code==="KeyC"&&primary&&(event.preventDefault(),setClipboard(captured(primary)));
   modified&&event.code==="KeyV"&&clipboard&&primary&&(event.preventDefault(),change(clipboard));
   ["Enter"," "].includes(event.key)&&(event.preventDefault(),event.stopPropagation());
  };
  window.addEventListener("keydown",key,true);window.addEventListener("keyup",key,true);return()=>{window.removeEventListener("keydown",key,true);window.removeEventListener("keyup",key,true);};
 },[editing,gate,writable,selected,effective,view,session,clipboard,bp,scope]);
 const action=(fn:()=>void)=>{try{fn();setError("");}catch(cause){setError(String(cause));}};
 const resetSelected=()=>{const next={...effective[bp]};selected.forEach(t=>{delete next[keyFor(t)];effective[bp][t.id]!==undefined&&(next[t.key]={dx:0,dy:0,width:null,height:null});});commit({...effective,[bp]:next});};
 const resetPanel=()=>{assertLocal(primary);const owner=targets.filter(t=>t.level==="panel"&&(t.element===primary.element||t.element.contains(primary.element))).sort((a,b)=>b.depth-a.depth)[0]??primary;const next={...effective[bp]};targets.filter(t=>t.element===owner.element||owner.element.contains(t.element)).forEach(t=>{delete next[t.key];t.instanceKey&&delete next[t.instanceKey];effective[bp][t.id]!==undefined&&(next[t.key]={dx:0,dy:0,width:null,height:null});});commit({...effective,[bp]:next});};
 const resetCurrent=()=>{const next=resetScreen(effective,bp,screen),shadows=Object.fromEntries(targets.filter(t=>effective[bp][t.id]!==undefined).map(t=>[t.key,{dx:0,dy:0,width:null,height:null}]));commit({...next,[bp]:{...next[bp],...shadows}});};
 const group=(remove=false)=>{const id=`g-${crypto.randomUUID()}`,values=selected.filter(t=>t.promotable).map(t=>{const {group:_old,...value}=captured(t);return [keyFor(t),remove?value:{...value,group:id}];});commit({...effective,[bp]:{...effective[bp],...Object.fromEntries(values)}});};
 const layer=(forward:boolean)=>{
  const layers=[...Object.values(effective[bp]).map(v=>v.canvas?.layer??0),...targets.map(t=>t.depth)],value=forward?Math.max(0,...layers)+1:Math.min(0,...layers)-1;
  const values=selected.filter(t=>t.promotable).map(t=>{const v=captured(t);return [keyFor(t),{...v,canvas:{...v.canvas!,layer:value}}];});
  commit({...effective,[bp]:{...effective[bp],...Object.fromEntries(values)}});
 };
 const align=(index:number)=>{
  const world=selected.filter(t=>t.promotable).map(t=>({t,value:captured(t)})),rect=groupBounds(world.map(({value})=>value.canvas!));
  const frame=world.length>1?rect:{x:0,y:0,width:innerWidth,height:innerHeight};
  const entries=world.map(({t,value})=>{const c=value.canvas!;return [keyFor(t),{...value,canvas:{...c,...(index<3?{x:[frame.x,frame.x+(frame.width-c.width)/2,frame.x+frame.width-c.width][index]}:{y:[frame.y,frame.y+(frame.height-c.height)/2,frame.y+frame.height-c.height][index-3]})}}];});
  commit({...effective,[bp]:{...effective[bp],...Object.fromEntries(entries)}});
 };
 const reveal=(items:CanvasTarget[])=>{const world=items.map(t=>{const r=boxOf(t.element),p=worldPoint(r,projection);return {...p,width:r.width/projection.zoom,height:r.height/projection.zoom};});persistView(fitCanvas(world.length?groupBounds(world):{x:0,y:0,width:innerWidth,height:innerHeight},{width:innerWidth-260,height:innerHeight}));};
 const activeTargets=targets.filter(t=>t.element.checkVisibility({visibilityProperty:true})||targetOverride(t,effective,bp)?.visible===false);
 const filtered=activeTargets.filter(t=>(level==="all"||t.level===level)&&`${t.name} ${t.id}`.toLowerCase().includes(search.toLowerCase()));
 const savedControls=<details open className="layout-section" data-saved-layouts><summary>Saved Layouts</summary>    <div className="freeform-toolbar"><button type="button" onClick={()=>action(()=>{archiveStore.save(effective);checkpoints.save(effective,true);setSnapshots(archiveStore.list());})}>Save Layout</button><button type="button" onClick={()=>action(()=>commit(checkpoints.saved()))}>Restore Last Saved Layout</button><button type="button" onClick={()=>action(()=>commit(checkpoints.good()))}>Restore Last Known Good Layout</button></div>
    <details><summary>Previous layout checkpoints</summary><button type="button" onClick={()=>action(()=>setSnapshots(archiveStore.list()))}>Previous layout checkpoints</button><select aria-label="Previous layout checkpoints" value="" onChange={e=>{const row=snapshots.find(row=>row.id===e.currentTarget.value);row&&commit(row.layout);}}><option value="">Previous layout checkpoints</option>{snapshots.map(row=><option key={row.id} value={row.id}>{new Date(row.at).toLocaleString()} / {row.id.slice(0,8)}</option>)}</select></details>
    <details><summary>Export Layout / Import Layout</summary><button type="button" onClick={()=>action(()=>setSpec(JSON.stringify({...JSON.parse(layoutCheckpoints(requireAccess,profile).export(layoutStorage(requireAccess,profile).load())),variants:{visible:canvasCheckpoints(requireAccess,variantStore(profile,"visible")).list(),hidden:canvasCheckpoints(requireAccess,variantStore(profile,"hidden")).list()}},null,2)))}>Export Layout Spec</button><textarea aria-label="Export Layout Spec" value={spec} onChange={e=>setSpec(e.currentTarget.value)} rows={3}/><button type="button" disabled={!spec} onClick={()=>action(()=>{const parsed=JSON.parse(spec),rows=parsed.variants??{[variant]:parsed.checkpoints??[]};importLayout(spec);assertLocal(rows!==null&&typeof rows==="object"&&Object.keys(rows).every(key=>["visible","hidden"].includes(key)));Object.values(rows).forEach(validateCheckpoints);archiveVariantImport(requireAccess,profile);layoutCheckpoints(requireAccess,profile).import(spec);initializeVariants(requireAccess,profile,variant);commit(selectVariant(layoutStorage(requireAccess,profile).load(),variant));Object.entries(rows).forEach(([key,value])=>canvasCheckpoints(requireAccess,variantStore(profile,key as LayoutVariant)).restore(value));setSnapshots(archiveStore.list());})}>Import Layout Spec</button></details>
</details>;
 // TODO: human review; English control labels are specification-provided or reused. New auxiliary copy is Latin.
 return <>
  {devVisible&&!gate&&!editing&&createPortal(<DevToolbar mode="compact" className="dev-layout dev-layout-recovery dev-layout-entry"><button type="button" disabled={!writable} aria-pressed={editing} title="Ctrl+Shift+L" onClick={toggle}>Edit Layout</button><details className="dev-toolbar-menu"><summary aria-label="Dev Features: ON / OFF">⋯</summary><div><button type="button" onClick={()=>devPresentation.setEnabled(false)}>Preview Production Layout</button><button type="button" disabled={!writable} onClick={()=>{commit(emptyLayout());persistView(homeView);}}>Restore Default Layout</button><button type="button" onClick={()=>devPresentation.tests(true)}>Dev Break Wallet Test State</button></div></details>{warnings.length>0&&<details className="layout-notices" open={!writable}><summary>Layout</summary><output className="layout-recovery" role="status">{warnings.join(" ")}</output></details>}{!supported&&<output role="status">This browser does not support the layout editor.</output>}</DevToolbar>,document.body)}
  {editing&&createPortal(<div ref={overlay} className="dev-layout freeform-overlay" data-layout-screen={screen} data-layout-variant={variant} data-canvas-zoom={view.zoom}>
   <DevToolbar mode="editor" className="dev-layout-tools freeform-tools">
    {/* TODO: human review of English variant, preview and gesture instructions. */}
    <div className="freeform-toolbar freeform-sticky"><strong>Editing: {screen.startsWith("main/")?"Main Screen":screen==="settings"?"Settings":"Focus Mode"}</strong><button type="button" aria-label="Finish layout editing" onClick={toggle}>Done</button></div>
    <div className="freeform-toolbar"><label>Layout<select aria-label="Layout variant" disabled={!screen.startsWith("main/")} value={variant} onChange={e=>{gesture.current&&commit(latest.current);setLayoutPreview(e.currentTarget.value as LayoutVariant);}}><option value="visible">Salah Visible</option><option value="hidden">Salah Hidden</option></select></label><span>{screen.startsWith("main/")?variant!==actual?"Preview only; prayer settings unchanged":"Uses your prayer header setting":"Shared layout; prayer header does not affect this screen"}</span></div>
    <div className="freeform-toolbar"><button type="button" aria-pressed={panMode} onClick={()=>setPanMode(!panMode)}>Pan mode</button><span>Wheel: pan; Ctrl+wheel: zoom; Space+drag: pan</span></div>
    <details><summary>Copy layout from other variant</summary><button type="button" disabled={!screen.startsWith("main/")} onClick={()=>setCopyPending(true)}>Copy layout from other variant</button>{copyPending&&<div role="group" aria-label="Confirm layout copy"><p>Replace this screen at this breakpoint with the other variant? Your current layout will be checkpointed first.</p><button type="button" onClick={()=>action(()=>{archiveStore.save(effective);const source=layoutStorage(requireAccess,variantStore(profile,otherVariant(variant))).load(),prefix=screen.replace("/","-")+"--";commit({...effective,[bp]:{...Object.fromEntries(Object.entries(effective[bp]).filter(([id])=>!id.startsWith(prefix))),...Object.fromEntries(Object.entries(source[bp]).filter(([id])=>id.startsWith(prefix)))}});setCopyPending(false);})}>Confirm copy</button><button type="button" onClick={()=>setCopyPending(false)}>Cancel copy</button></div>}</details>
    <div className="freeform-toolbar"><strong>Freeform canvas</strong><button type="button" aria-pressed={navigating} onClick={()=>setNavigating(!navigating)}>Navigate</button><button type="button" onClick={()=>setHierarchy(!hierarchy)}>Element hierarchy</button><button type="button" onClick={()=>setInspector(!inspector)}>Inspector</button></div>
    <div className="freeform-toolbar"><select aria-label="Region detail level" value={level} onChange={e=>setLevel(e.currentTarget.value)}><option value="all">All</option><option value="screen">Screen</option><option value="panel">Panel</option><option value="section">Internal Sections</option><option value="element">Individual Elements</option></select><label>Breakpoint<select aria-label="Layout breakpoint" value={bp} onChange={e=>{const next=e.currentTarget.value as Breakpoint;setBp(next);setSession(old=>{const value={...old,breakpoint:next};sessionStore.save(value);return value;});}}>{["narrow","desktop","wide"].map(value=><option key={value} value={value}>{({narrow:"Narrow Desktop",desktop:"Normal Desktop",wide:"Wide Desktop"})[value as Breakpoint]}</option>)}</select></label><LayoutNumber label="Zoom" unit="%" value={view.zoom*100} change={number=>action(()=>persistView({...view,zoom:number/100}))}/></div>
    <div className="freeform-toolbar"><button type="button" onClick={()=>persistView(homeView)}>100%</button><button type="button" onClick={()=>reveal(activeTargets)}>Fit all elements</button><button type="button" disabled={!selected.length} onClick={()=>reveal(selected)}>Fit selected elements</button><button type="button" disabled={!lastPoint.current} onClick={()=>{const p=lastPoint.current!;const options=hits(p.x,p.y),i=options.findIndex(t=>selection.includes(t.ref));options.length&&choose(options[(i+1)%options.length],false,true);}}>Cycle selection</button></div>
    <div className="freeform-toolbar"><label><input type="checkbox" checked={snap} onChange={e=>setSnap(e.currentTarget.checked)}/>Snap to grid</label><label><input type="checkbox" checked={neighbor} onChange={e=>setNeighbor(e.currentTarget.checked)}/>Snap to neighboring elements</label><label><input type="checkbox" checked={scaleContents} onChange={e=>setScaleContents(e.currentTarget.checked)}/>{scaleContents?"Scale container and contents":"Resize container only"}</label></div>
    <div className="freeform-toolbar"><button type="button" disabled={!history.past.length} onClick={()=>{setHistory(h=>{const next=undo(h);storage.save(next.present);return next;});}}>Undo</button><button type="button" disabled={!history.future.length} onClick={()=>{setHistory(h=>{const next=redo(h);storage.save(next.present);return next;});}}>Redo</button><button type="button" disabled={!primary} onClick={resetSelected}>Reset Selected Element</button><button type="button" onClick={resetCurrent}>Reset current screen</button><button type="button" onClick={()=>{commit(emptyLayout());persistView(homeView);}}>Restore Default Layout</button></div>
    {!primary&&savedControls}
    {warnings.length>0&&<details className="layout-notices" open={!writable}><summary>Layout</summary><output className="layout-recovery" role="status">{warnings.join(" ")}</output></details>}{error&&<output role="alert">{error}</output>}
   </DevToolbar>
   {hierarchy&&<aside className="freeform-hierarchy"><input aria-label="Element hierarchy" type="search" value={search} onChange={e=>setSearch(e.currentTarget.value)}/><select aria-label="Edit regions" value={primary?.ref??""} onChange={e=>{const t=targets.find(t=>t.ref===e.currentTarget.value);t&&choose(t,false,true);}}><option value="">Element hierarchy</option>{filtered.map(t=><option key={t.ref} value={t.ref}>{t.name}</option>)}</select><div role="tree" aria-label="Element hierarchy">{filtered.map(t=><button role="treeitem" type="button" key={t.ref} data-region={t.id} data-source={t.element.dataset.layoutId} aria-selected={selection.includes(t.ref)} style={{paddingInlineStart:Math.min(80,t.depth*6)}} onClick={e=>choose(t,e.shiftKey,e.altKey)}>{t.name}{!t.promotable&&" / SVG"}</button>)}</div></aside>}
   {inspector&&!hierarchy&&primary&&<aside className="freeform-inspector" data-inspector-side={inspectorSide} style={{top:Math.min(innerHeight*.4+8,Math.max(8,(bounds?.y??0)+(bounds?.height??0)+28)),...(inspectorSide==="left"||inspectorSide==="auto"&&bounds&&bounds.x+bounds.width/2>innerWidth/2?{left:8,right:"auto"}:{})}}><div className="freeform-toolbar freeform-sticky"><strong>{primary.name}</strong><button type="button" aria-label="Move inspector" onClick={()=>setInspectorSide(old=>old==="left"?"right":"left")}>Move inspector</button><button type="button" aria-label="Close inspector" onClick={()=>setInspector(false)}>&#xD7;</button><button type="button" onClick={resetSelected}>Reset Selected Element</button></div>{primaryValue?<><select aria-label="Template or instance" value={primary.instanceKey?scope:"template"} onChange={e=>setScope(e.currentTarget.value)}><option value="template">Template</option><option value="instance" disabled={!primary.instanceKey}>Instance</option></select><LayoutInspector key={primary.ref} value={primaryValue} typography={primary.typography} graphic={primary.graphic} change={patch=>action(()=>change(patch))} canvasChange={patch=>action(()=>change({},patch))} resetPanel={resetPanel}/>{savedControls}<div className="freeform-toolbar"><button type="button" disabled={selected.length<2} onClick={()=>group()}>Group</button><button type="button" onClick={()=>group(true)}>Ungroup</button><button type="button" onClick={()=>layer(true)}>Bring forward</button><button type="button" onClick={()=>layer(false)}>Send backward</button><button type="button" onClick={()=>{const {group:_old,...value}=primaryValue;setClipboard(value);}}>Copy layout properties</button><button type="button" disabled={!clipboard} onClick={()=>clipboard&&action(()=>change(clipboard))}>Paste layout properties</button></div><div className="freeform-toolbar">{["Left","Center","Right","Top","Middle","Bottom"].map((name,index)=><button key={name} type="button" onClick={()=>align(index)}>{name}</button>)}</div></>:<p>Move this SVG through its containing element.<button type="button" onClick={()=>{const parent=targets.find(t=>t.element===primary.parent);parent&&choose(parent,false,true);}}>Parent element</button></p>}</aside>}
   {!navigating&&selected.map(t=>{const r=boxOf(t.element);return <div key={t.ref} className="dev-layout-outline" data-region={t.id} data-layout-source={t.element.dataset.layoutId??t.id} data-layout-selected="true" style={{left:r.x,top:r.y,width:r.width,height:r.height}}><button type="button" className="dev-layout-drag freeform-move-grip" style={moveGrip(r,{width:innerWidth,height:innerHeight})} aria-label={`Move: ${t.name}`} onPointerDown={e=>start(e,"move")} onKeyDown={e=>{arrows[e.key]&&(e.preventDefault(),nudge(arrows[e.key],false,e.shiftKey));}}/></div>;})}
   {!navigating&&bounds&&<div className="dev-layout-handles">{RESIZE_EDGES.map(edge=>{const x=edge.includes("w")?bounds.x:edge.includes("e")?bounds.x+bounds.width:bounds.x+bounds.width/2,y=edge.includes("n")?bounds.y:edge.includes("s")?bounds.y+bounds.height:bounds.y+bounds.height/2;return <button type="button" key={edge} data-edge={edge} className="dev-layout-resize" style={{left:x,top:y}} aria-label={`Resize ${edge}`} onPointerDown={e=>start(e,"resize",edge)} onKeyDown={e=>{arrows[e.key]&&(e.preventDefault(),nudge(arrows[e.key],true,e.shiftKey));}}/>;})}{primary?.typography&&<button type="button" className="freeform-font-handle" aria-label="Scale typography" style={{left:bounds.x+bounds.width+18,top:bounds.y+bounds.height}} onPointerDown={e=>start(e,"font")}>T</button>}</div>}
   {guides.map((g,i)=><div key={i} className="dev-layout-guide" data-axis={g.axis} style={g.axis==="x"?{left:g.value*view.zoom+view.x}:{top:g.value*view.zoom+view.y}}/>)}
  </div>,document.body)}
 </>;
}
