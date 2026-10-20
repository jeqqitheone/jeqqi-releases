import { expect,test } from "vitest";
import { emptyLayout,validateLayout } from "../src/frontend/utils/dev-layout.ts";
import { resizeCanvas,snapCanvas,screenPoint,worldPoint,fitCanvas,groupBounds } from "../src/frontend/utils/freeform-model.ts";
import { canvasCheckpoints } from "../src/frontend/utils/canvas-checkpoints.ts";
import { recoverLayout } from "../src/frontend/utils/dev-layout.ts";
import { repairDevLayout } from "../src/frontend/utils/layout-recovery.ts";
import { sourceIdentity,discoverElements } from "../src/frontend/utils/layout-elements.ts";
import { vi } from "vitest";
import { readFileSync } from "node:fs";
import { CanvasPainter,type CanvasTarget } from "../src/frontend/utils/freeform-dom.ts";
const box={x:50,y:40,width:100,height:60};

test("canvas motion and every resize edge are independent of viewport and parent bounds",()=>{
 expect(resizeCanvas(box,50000,30000,"se",false)).toEqual({x:50,y:40,width:50100,height:30060});
 expect(resizeCanvas(box,-900,-800,"nw",false)).toEqual({x:-850,y:-760,width:1000,height:860});
 expect(resizeCanvas(box,25,30,"e",false)).toEqual({...box,width:125});
 expect(resizeCanvas(box,25,30,"s",false)).toEqual({...box,height:90});
 for(const edge of ["n","ne","e","se","s","sw","w","nw"] as const)expect(resizeCanvas(box,20,10,edge,false).width).toBeGreaterThan(0);
});
test("aspect lock is optional and typography/scale have no prior tiny maxima",()=>{
 const r=resizeCanvas(box,100,5,"se",true);expect(r.width/r.height).toBeCloseTo(100/60);
 const canvas={...box,scaleX:12,scaleY:4,layer:8,originX:50,originY:40,basisWidth:100,basisHeight:60,frameWidth:1000,frameHeight:760,space:"canvas" as const};
 expect(()=>validateLayout({...emptyLayout(),desktop:{title:{dx:0,dy:0,width:null,height:null,canvas,fontSize:500,aspectLock:false,wrap:"wrap",rotation:90}}})).not.toThrow();
 expect(()=>validateLayout({...emptyLayout(),desktop:{title:{dx:0,dy:0,width:null,height:null,canvas:{...canvas,width:Infinity}}}})).toThrow();
});
test("pan/zoom are reversible and fit reaches negative and distant canvas coordinates",()=>{
 const view={x:-800,y:300,zoom:.25},point={x:4000,y:-1000};expect(worldPoint(screenPoint(point,view),view)).toEqual(point);
 const bounds=groupBounds([box,{x:30000,y:-10000,width:1000,height:800}]),fit=fitCanvas(bounds,{width:1000,height:760});
 const p=screenPoint({x:bounds.x,y:bounds.y},fit);expect(p.x).toBeGreaterThanOrEqual(0);expect(p.y).toBeGreaterThanOrEqual(0);
 expect(bounds.width*fit.zoom).toBeLessThan(1000);
});
test("snapping never clamps the canvas position or size",()=>{
 expect(snapCanvas({...box,x:-10003,y:90003},[],true,false).rect).toMatchObject({x:-10000,y:90000,width:100,height:60});
 expect(snapCanvas({...box,x:50000},[],false,false).rect.x).toBe(50000);
});

test("explicit canvas checkpoints retain earlier saves and require native authorization",()=>{
 const store=canvasCheckpoints(()=>{},localStorage),first=emptyLayout(),second={...first,desktop:{title:{dx:0,dy:0,width:null,height:null,fontSize:500}}};
 store.save(first);store.save(second);expect(store.list().map(row=>row.layout)).toEqual([first,second]);
 expect(()=>canvasCheckpoints(()=>{throw new Error("Denied");},localStorage).save(first)).toThrow("Denied");
 const bundle=JSON.stringify(store.list());localStorage.clear();store.restore(JSON.parse(bundle));expect(store.list()).toEqual(JSON.parse(bundle));
});

test("a malformed canvas record recovers only that region while retaining valid freeform siblings",()=>{
 const canvas={...box,scaleX:1,scaleY:1,layer:0,originX:50,originY:40,basisWidth:100,basisHeight:60,frameWidth:1000,frameHeight:760,space:"canvas" as const};
 const good={...emptyLayout(),desktop:{title:{dx:0,dy:0,width:null,height:null,canvas,fontSize:500}}};
 const damaged={...good,desktop:{...good.desktop,bad:{dx:0,dy:0,width:null,height:null,canvas:{...canvas,width:-1}}}};
 const recovered=recoverLayout(JSON.stringify(damaged),good);expect(recovered.layout).toEqual(good);expect(recovered.warnings).toEqual(["desktop: bad"]);
});

test("a portable canvas layout survives first startup without an old editor revision marker",()=>{
 const canvas={...box,scaleX:1,scaleY:1,layer:0,originX:50,originY:40,basisWidth:100,basisHeight:60,frameWidth:1000,frameHeight:760,space:"canvas" as const};
 const layout={...emptyLayout(),desktop:{"main-tasks--branding":{dx:0,dy:0,width:null,height:null,canvas},"main-tasks--streak":{dx:0,dy:0,width:null,height:null,fontSize:500}}};
 localStorage.setItem("jeqqi.dev.layout.v1",JSON.stringify(layout));
 expect(repairDevLayout(()=>{},localStorage).layout).toEqual(layout);
});

test("HTML icon frames retain the old SVG identity and remain individual elements",()=>{
 const source=readFileSync("src/frontend/components/PrayerMute.tsx","utf8");
 const frameId=source.match(/LayoutGraphic layoutId="([^"]+)"/)![1],svgId=source.match(/data-layout-id=\{layoutEditingBuild \? "(prayer-mute-svg-[^"]+)"/)![1];
 expect(frameId).toBe(svgId);
 const node=(id:string)=>({getAttribute:(name:string)=>name==="data-layout-id"?id:null,parentElement:null,closest:()=>null});
 expect(sourceIdentity(node(frameId) as unknown as HTMLElement)).toBe(sourceIdentity(node(svgId) as unknown as HTMLElement));
 const wrapper={...node(frameId),matches:(selector:string)=>selector.includes("[data-layout-graphic]"),closest:()=>null,querySelector:()=>null,children:[{hasAttribute:()=>true}],childNodes:[],textContent:"",innerText:""};
 vi.stubGlobal("getComputedStyle",()=>({borderTopWidth:"0",borderRightWidth:"0",borderBottomWidth:"0",borderLeftWidth:"0"}));
 const root={querySelectorAll:()=>[wrapper]} as unknown as ParentNode;
 expect(discoverElements(new Set(),root)[0].level).toBe("element");
});

test("converting a template pose to an instance keeps that instance's visible position",()=>{
 const element={parentElement:null,getBoundingClientRect:()=>({x:100,y:200,width:100,height:60})} as unknown as HTMLElement;
 const target={element,promotable:true,key:"title",depth:1} as CanvasTarget;
 const canvas={...box,scaleX:1,scaleY:1,layer:0,originX:50,originY:40,basisWidth:100,basisHeight:60,frameWidth:1000,frameHeight:760,space:"template" as const};
 const layout={...emptyLayout(),desktop:{title:{dx:0,dy:0,width:null,height:null,canvas}}};
 vi.stubGlobal("innerWidth",1000);vi.stubGlobal("innerHeight",760);
 vi.stubGlobal("getComputedStyle",()=>({fontSize:"16px",fontWeight:"400",textAlign:"left",whiteSpace:"normal",zoom:"1"}));
 expect(new CanvasPainter().capture(target,{x:0,y:0,zoom:1},layout,"desktop",false).canvas).toMatchObject({x:100,y:200,space:"canvas"});
});
