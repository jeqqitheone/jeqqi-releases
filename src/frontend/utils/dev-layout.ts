import type { CanvasPose,CanvasView } from "./freeform-model.ts";
import { assertLocal } from "./local-records.ts";

export type Breakpoint = "narrow" | "desktop" | "wide";
export interface Size { width: number; height: number }
export interface Rect extends Size { x: number; y: number }
export const overlapArea=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
export const withoutNewOverlap=(candidate:Rect,origin:Rect,neighbors:Rect[]):Rect=>neighbors.every(neighbor=>overlapArea(candidate,neighbor)<=overlapArea(origin,neighbor))?candidate:origin;
export interface Override { canvas?:CanvasPose;aspectLock?:boolean;wrap?:"wrap"|"nowrap"|"pre-wrap";visible?:boolean;group?:string;rotation?:number;iconSize?:number; dx: number; dy: number; width: number | null; height: number | null; scale?:number; locked?:boolean; overlap?:boolean; order?:number; gap?:number; padding?:number; margin?:number; fontSize?:number; fontWeight?:number; textAlign?:"left"|"center"|"right"; reference?:Size; alignX?:"start"|"center"|"end"|"stretch"; alignY?:"start"|"center"|"end"|"stretch"; anchor?:Anchor }
export type Anchor="flow"|"top-left"|"top"|"top-right"|"left"|"center"|"right"|"bottom-left"|"bottom"|"bottom-right";
export interface Layout { version: 1; narrow: Record<string, Override>; desktop: Record<string, Override>; wide: Record<string, Override> }
export interface Guide { axis: "x" | "y"; value: number; kind: "edge" | "gap" }
export interface History { past: Layout[]; present: Layout; future: Layout[] }
export const LAYOUT_KEY = "jeqqi.dev.layout.v1";
export const breakpoint = (width: number): Breakpoint => width < 960 ? "narrow" : width < 1600 ? "desktop" : "wide";
export const emptyLayout = (): Layout => ({ version: 1, narrow: {}, desktop: {}, wide: {} });
export const initialHistory = (present: Layout): History => ({ past: [], present, future: [] });
export const remember = (h: History, next: Layout): History => JSON.stringify(next) === JSON.stringify(h.present) ? h : { past: [...h.past, h.present], present: next, future: [] };
export const undo = (h: History): History => h.past.length === 0 ? h : { past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future] };
export const redo = (h: History): History => h.future.length === 0 ? h : { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
export function bounded(r: Rect, view: Size): Rect {
  const width = Math.min(r.width, view.width), height = Math.min(r.height, view.height);
  return { width, height, x: clamp(r.x, 0, view.width - width), y: clamp(r.y, 0, view.height - height) };
}
export function constrained(r: Rect, area: Rect): Rect {
  const fitted = bounded({ ...r, x: r.x - area.x, y: r.y - area.y }, area);
  return { ...fitted, x: fitted.x + area.x, y: fitted.y + area.y };
}
export function guided(r: Rect, others: Rect[], view: Size, snap: boolean, neighborSnap=true): { rect: Rect; guides: Guide[] } {
  let rect = { ...r, x: snap ? Math.round(r.x / 8) * 8 : r.x, y: snap ? Math.round(r.y / 8) * 8 : r.y };
  const guides: Guide[] = [];
  for (const axis of ["x", "y"] as const) {
    const extent = axis === "x" ? "width" : "height", cross = axis === "x" ? "y" : "x", across = axis === "x" ? "height" : "width";
    const edges = [0, view[extent] / 2, view[extent], ...others.flatMap(n => [n[axis], n[axis] + n[extent] / 2, n[axis] + n[extent]])];
    const gaps = others.flatMap(a => others.filter(b => b[axis] > a[axis] + a[extent] && b[axis] - a[axis] - a[extent] <= 128 && b[cross] < a[cross] + a[across] && a[cross] < b[cross] + b[across]).map(b => b[axis] - a[axis] - a[extent]));
    const candidates = [
      ...edges.flatMap(value => [0, rect[extent] / 2, rect[extent]].map(offset => ({ delta: value - rect[axis] - offset, value, kind: "edge" as const }))),
      ...gaps.flatMap(gap => others.flatMap(n => [n[axis] + n[extent] + gap, n[axis] - gap - rect[extent]].map(value => ({ delta: value - rect[axis], value, kind: "gap" as const })))),
    ].filter(c => neighborSnap && Math.abs(c.delta) <= 6).sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta));
    const best = candidates[0];
    rect = { ...rect, [axis]: rect[axis] + (best?.delta ?? 0) };
    guides.push(...candidates.slice(0, 1).map(c => ({ axis, value: c.value, kind: c.kind })));
  }
  return { rect: bounded(rect, view), guides };
}
export function validateLayout(value: unknown): asserts value is Layout {
  assertLocal(value !== null && typeof value === "object");
  const layout = value as Layout;
  assertLocal(layout.version === 1 && Object.keys(layout).sort().join() === "desktop,narrow,version,wide");
  for (const key of ["narrow", "desktop", "wide"] as const) {
    assertLocal(layout[key] !== null && typeof layout[key] === "object" && !Array.isArray(layout[key]));
    for (const [id, item] of Object.entries(layout[key])) {
      assertLocal(/^(?:(?:sv|sh)--)?[a-z][a-z0-9-]{0,63}$/.test(id) && item !== null && typeof item === "object");
      assertLocal(Object.keys(item).every(key=>["dx","dy","height","width","scale","locked","overlap","order","gap","padding","margin","fontSize","fontWeight","textAlign","reference","alignX","alignY","anchor","canvas","aspectLock","wrap","visible","group","rotation","iconSize"].includes(key)));
      assertLocal(item.scale===undefined||Number.isFinite(item.scale)&&item.scale>=.5&&item.scale<=3);
      assertLocal(item.fontSize===undefined||Number.isFinite(item.fontSize)&&item.fontSize>0);
      assertLocal(item.canvas===undefined||item.canvas!==null&&typeof item.canvas==="object"&&Object.keys(item.canvas).sort().join()==="basisHeight,basisWidth,frameHeight,frameWidth,height,layer,originX,originY,scaleX,scaleY,space,width,x,y"&&[item.canvas.x,item.canvas.y,item.canvas.originX,item.canvas.originY].every(Number.isFinite)&&[item.canvas.width,item.canvas.height,item.canvas.basisWidth,item.canvas.basisHeight,item.canvas.frameWidth,item.canvas.frameHeight,item.canvas.scaleX,item.canvas.scaleY].every(n=>Number.isFinite(n)&&n>0)&&Number.isSafeInteger(item.canvas.layer)&&["canvas","template"].includes(item.canvas.space));
      assertLocal([item.aspectLock,item.visible].every(v=>v===undefined||typeof v==="boolean"));
      assertLocal(item.wrap===undefined||["wrap","nowrap","pre-wrap"].includes(item.wrap));
      assertLocal(item.group===undefined||typeof item.group==="string"&&/^[a-z][a-z0-9-]{0,63}$/.test(item.group));
      assertLocal(item.rotation===undefined||Number.isFinite(item.rotation));
      assertLocal(item.iconSize===undefined||Number.isFinite(item.iconSize)&&item.iconSize>0);
      assertLocal(item.fontWeight===undefined||Number.isInteger(item.fontWeight)&&item.fontWeight>=100&&item.fontWeight<=900);
      assertLocal(item.textAlign===undefined||["left","center","right"].includes(item.textAlign));
      assertLocal(item.reference===undefined||item.reference!==null&&typeof item.reference==="object"&&Object.keys(item.reference).sort().join()==="height,width"&&[item.reference.width,item.reference.height].every(n=>Number.isFinite(n)&&n>=8&&n<=16384));
      assertLocal([item.locked,item.overlap].every(v=>v===undefined||typeof v==="boolean"));
      assertLocal(item.order===undefined||Number.isInteger(item.order)&&item.order>=0&&item.order<=1000);
      assertLocal([item.gap,item.padding,item.margin].every(v=>v===undefined||Number.isFinite(v)&&v>=0&&(item.canvas!==undefined||v<=32)));
      assertLocal([item.alignX,item.alignY].every(v=>v===undefined||["start","center","end","stretch"].includes(v)));
      assertLocal(item.anchor===undefined||ANCHORS.includes(item.anchor));
      assertLocal([item.dx, item.dy].every(n => Number.isFinite(n) && Math.abs(n) <= 16384));
      assertLocal([item.width, item.height].every(n => n === null || Number.isFinite(n) && n >= 8 && n <= 16384));
    }
  }
}
export function layoutStorage(requireAccess: () => void, storage: Pick<Storage, "getItem" | "setItem">) {
  return {
    read(): {layout:Layout;warnings:string[]} { requireAccess(); return recoverLayout(storage.getItem(LAYOUT_KEY)); },
    load(): Layout { requireAccess(); return recoverLayout(storage.getItem(LAYOUT_KEY)).layout; },
    save(value: Layout) { requireAccess(); validateLayout(value); storage.setItem(LAYOUT_KEY, JSON.stringify(value)); },
  };
}
export interface RegionSpec extends Rect { id: string; name: string; parent: string; display: string; gap: string; alignment: string }
// Offsets supplement coded Grid/Flex flow; the export records measured geometry, not production defaults.
export const exportLayout = (layout: Layout, current: Breakpoint, viewport: Size, regions: RegionSpec[], screen: Screen = "main/tasks") => JSON.stringify({ version: 1, screen, breakpoint: current, viewport,
  regions: regions.map(r => ({ ...r, xPercent: Math.round(r.x / viewport.width * 10000) / 100, yPercent: Math.round(r.y / viewport.height * 10000) / 100, widthPercent: Math.round(r.width / viewport.width * 10000) / 100, heightPercent: Math.round(r.height / viewport.height * 10000) / 100 })), overrides: layout }, null, 2);

export type Screen = "main/tasks" | "main/dashboard" | "main/analytics" | "main/history" | "main/task-history" | "main/timeline" | "focus" | "settings";
export const SCREEN_NAMES: Record<Screen, string> = {
  "main/tasks": "Main · Tasks", "main/dashboard": "Main · Dashboard", "main/analytics": "Main · Analytics",
  "main/history": "Main · History", "main/task-history": "Main · Task history", "main/timeline": "Main · Timeline", focus: "Focus Mode", settings: "Settings",
};
export const regionKey = (screen: Screen, id: string, shared = false) => shared ? id : screen.replace("/", "-") + "--" + id;
export const resetScreen = (layout: Layout, current: Breakpoint, screen: Screen): Layout => ({ ...layout, [current]: Object.fromEntries(Object.entries(layout[current]).filter(([key]) => !key.startsWith(screen.replace("/", "-") + "--"))) });
const legacyKeys = Object.fromEntries([
  ["task-workspace", "main/tasks"], ["dashboard", "main/dashboard"],
  ...["analytics-glance", "analytics-work", "analytics-break", "analytics-tasks"].map(id => [id, "main/analytics"]),
  ...["settings-timer", "settings-notifications", "settings-personalization", "settings-updates", "settings-data", "settings-profile", "settings-advanced", "settings-cold-turkey"].map(id => [id, "settings"]),
].map(([id, screen]) => [id, regionKey(screen as Screen, id)]));
const migrateRegion=(id:string)=>(legacyKeys[id]??id).replace(/^settings--settings-advanced$/,"settings--settings-focus");
export const migrateLayout = (layout: Layout): Layout => ({ version: 1, ...Object.fromEntries((["narrow", "desktop", "wide"] as const).map(bp => {
  const entries = Object.entries(layout[bp]).map(([id, value]) => [migrateRegion(id), value] as const);
  assertLocal(new Set(entries.map(([id]) => id)).size === entries.length);
  return [bp, Object.fromEntries(entries)];
})) } as Layout);
export interface EditorSession { editing: boolean; expanded: boolean; position: { x: number; y: number } | null;view?:CanvasView;breakpoint?:Breakpoint }
export const EDITOR_SESSION_KEY = "jeqqi.dev.layout.session.v1";
export function editorSessionStorage(requireAccess: () => void, storage: Pick<Storage, "getItem" | "setItem">) {
  const validate = (s: EditorSession) => {
    assertLocal(s !== null && typeof s === "object" && ["editing","expanded","position"].every(k=>Object.hasOwn(s,k))&&Object.keys(s).every(k=>["editing","expanded","position","view","breakpoint"].includes(k)));
    assertLocal(s.view===undefined||s.view!==null&&typeof s.view==="object"&&Object.keys(s.view).sort().join()==="x,y,zoom"&&[s.view.x,s.view.y,s.view.zoom].every(Number.isFinite)&&s.view.zoom>0);
    assertLocal(s.breakpoint===undefined||["narrow","desktop","wide"].includes(s.breakpoint));
    assertLocal(typeof s.editing === "boolean" && typeof s.expanded === "boolean");
    assertLocal(s.position === null || typeof s.position === "object" && Object.keys(s.position).sort().join() === "x,y" && [s.position.x, s.position.y].every(Number.isFinite));
  };
  return {
    load(): EditorSession { requireAccess(); const raw = storage.getItem(EDITOR_SESSION_KEY), value = raw === null ? { editing: false, expanded: true, position: null } : JSON.parse(raw); validate(value); return value; },
    save(value: EditorSession) { requireAccess(); validate(value); storage.setItem(EDITOR_SESSION_KEY, JSON.stringify(value)); },
  };
}

export const ANCHORS:Anchor[]=["flow","top-left","top","top-right","left","center","right","bottom-left","bottom","bottom-right"];
export const RESIZE_EDGES=["n","ne","e","se","s","sw","w","nw"] as const;
export type ResizeEdge=typeof RESIZE_EDGES[number];
export const resetPanel=(layout:Layout,current:Breakpoint,keys:string[]):Layout=>({...layout,[current]:Object.fromEntries(Object.entries(layout[current]).filter(([key])=>!keys.includes(key)))});
export function importLayout(text:string):Layout {
 const parsed=JSON.parse(text),layout=parsed.overrides??parsed;
 validateLayout(layout);return migrateLayout(layout);
}
// Stored layouts can outlive approved UI regions. Recovery drops only invalid records
// and returns explicit notices; strict imports never partially apply invalid input.
export function recoverLayout(raw:string|null,fallback:Layout=emptyLayout()):{layout:Layout;warnings:string[]} {
 // TODO: human review of the visible recovery diagnostic.
 try {
  const envelope=raw===null?emptyLayout():JSON.parse(raw),parsed=envelope?.overrides??envelope;
  assertLocal(envelope!==null&&envelope.version===1&&parsed!==null&&parsed.version===1&&Object.keys(parsed).every(key=>["desktop","narrow","version","wide"].includes(key)));
  const warnings:string[]=[];
  const layout={version:1,...Object.fromEntries((["narrow","desktop","wide"] as const).map(bp=>{
   try {
    const records=parsed[bp]??{};
    assertLocal(parsed[bp]!==null&&typeof records==="object"&&!Array.isArray(records));
    const entries=Object.entries(records).flatMap(([id,item])=>{
     try {validateLayout({...emptyLayout(),[bp]:{[id]:item}});return Object.entries(migrateLayout({...emptyLayout(),[bp]:{[id]:item}})[bp]);}
     catch {warnings.push(`${bp}: ${id}`);return Object.entries(fallback[bp]).filter(([key])=>key===migrateRegion(id));}
    });
    return [bp,Object.fromEntries(entries.filter(([id,item])=>{const unique=entries.filter(([key])=>key===id).length===1,keep=unique||item===(records as Record<string,unknown>)[id];unique||warnings.push(`${bp}: ${id}`);return keep;}))];
   } catch {warnings.push(bp);return [bp,fallback[bp]];}
  }))} as Layout;
  return {layout:migrateLayout(layout),warnings};
 } catch {return {layout:fallback,warnings:["Layout format could not be recovered."]};}
}
export function resizeRect(origin:Rect,dx:number,dy:number,edge:ResizeEdge,min:Size,view:Size):Rect {
 const west=edge.includes("w"),east=edge.includes("e"),north=edge.includes("n"),south=edge.includes("s");
 const left=west?clamp(origin.x+dx,0,origin.x+origin.width-min.width):origin.x;
 const top=north?clamp(origin.y+dy,0,origin.y+origin.height-min.height):origin.y;
 const right=east?clamp(origin.x+origin.width+dx,origin.x+min.width,view.width):origin.x+origin.width;
 const bottom=south?clamp(origin.y+origin.height+dy,origin.y+min.height,view.height):origin.y+origin.height;
 return bounded({x:left,y:top,width:right-left,height:bottom-top},view);
}
export function anchorRect(item:Rect,area:Rect,anchor:Anchor):Rect {
 const horizontal=anchor.includes("left")?0:anchor.includes("right")?1:.5;
 const vertical=anchor.includes("top")?0:anchor.includes("bottom")?1:.5;
 return anchor==="flow"?item:constrained({...item,x:area.x+(area.width-item.width)*horizontal,y:area.y+(area.height-item.height)*vertical},area);
}
export function orderSections(layout:Layout,current:Breakpoint,ids:string[],source:string,delta:-1|1):Layout {
 const ordered=[...ids].sort((a,b)=>(layout[current][a]?.order??ids.indexOf(a))-(layout[current][b]?.order??ids.indexOf(b)));
 const from=ordered.indexOf(source),to=from+delta;assertLocal(from>=0&&to>=0&&to<ids.length);
 assertLocal(!layout[current][source]?.locked&&!layout[current][ordered[to]]?.locked);
 [ordered[from],ordered[to]]=[ordered[to],ordered[from]];
 return {...layout,[current]:{...layout[current],...Object.fromEntries(ordered.map((id,order)=>[id,{...(layout[current][id]??{dx:0,dy:0,width:null,height:null}),order}]))}};
}

export const windowBreakpoint=(width:number,height:number):Breakpoint=>height<700?"narrow":breakpoint(width);

export function projectOverride(value:Override,area:Size):Override {
 const x=area.width/(value.reference?.width??area.width),y=x;
 return {...value,dx:value.dx*x,dy:value.dy*y,width:value.width===null?null:value.width*x,height:value.height===null?null:value.height*y};
}
