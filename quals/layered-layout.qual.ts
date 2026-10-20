import { expect,test } from "vitest";
import { emptyLayout,layoutStorage,LAYOUT_KEY,validateLayout,importLayout,resetPanel,resizeRect,anchorRect,orderSections,windowBreakpoint } from "../src/frontend/utils/dev-layout.ts";
const base={dx:0,dy:0,width:null,height:null};
test("structured options validate, persist and remain isolated by screen and window class",()=>{
 const layout=emptyLayout();layout.desktop["main-tasks--timer-session"]={...base,scale:1.25,locked:true,gap:8,padding:12,alignX:"center",alignY:"end",anchor:"bottom-right",overlap:false,order:2};
 validateLayout(layout);const store=layoutStorage(()=>{},localStorage);store.save(layout);expect(store.load()).toEqual(layout);expect(store.load().narrow).toEqual({});expect(store.load().desktop["main-dashboard--timer-session"]).toBeUndefined();
 expect(windowBreakpoint(1000,600)).toBe("narrow");expect(windowBreakpoint(1000,760)).toBe("desktop");
});
test.each([{scale:.49},{scale:3.01},{padding:99},{gap:-1},{locked:"yes"},{anchor:"anywhere"},{order:1.5},{unknown:true}])("invalid structured option %j is rejected",change=>{
 expect(()=>validateLayout({...emptyLayout(),desktop:{timer:{...base,...change}}})).toThrow();
});
test("all eight resize handles retain the opposite edge and bounded dimensions",()=>{
 const origin={x:100,y:80,width:200,height:120};
 expect(resizeRect(origin,-20,-10,"nw",{width:160,height:90},{width:600,height:400})).toEqual({x:80,y:70,width:220,height:130});
 expect(resizeRect(origin,500,0,"e",{width:160,height:90},{width:600,height:400})).toEqual({x:100,y:80,width:500,height:120});
 expect(resizeRect(origin,300,0,"w",{width:160,height:90},{width:600,height:400})).toEqual({x:140,y:80,width:160,height:120});
});
test("anchor presets stay inside the bounded parent",()=>{
 const area={x:20,y:30,width:400,height:300},item={x:50,y:60,width:100,height:80};
 expect(anchorRect(item,area,"bottom-right")).toEqual({x:320,y:250,width:100,height:80});expect(anchorRect(item,area,"center")).toEqual({x:170,y:140,width:100,height:80});expect(anchorRect(item,area,"flow")).toEqual(item);
});
test("section order uses one persisted permutation and panel reset leaves other panels intact",()=>{
 const ids=["main-tasks--wallet-title","main-tasks--wallet-balance","main-tasks--wallet-actions"];
 const layout=orderSections(emptyLayout(),"desktop",ids,ids[2],-1);
 expect(ids.map(id=>layout.desktop[id].order)).toEqual([0,2,1]);
 const withOther={...layout,desktop:{...layout.desktop,other:{...base,scale:1.1}}};expect(resetPanel(withOther,"desktop",ids).desktop).toEqual({other:{...base,scale:1.1}});
});
test("invalid saved region recovers locally with a visible reason and preserves other screens",()=>{
 const raw={...emptyLayout(),desktop:{"main-tasks--timer-session":{...base,scale:9},"settings--settings-timer":{...base,padding:8}}};localStorage.setItem(LAYOUT_KEY,JSON.stringify(raw));
 const result=layoutStorage(()=>{},localStorage).read();expect(result.layout.desktop).toEqual({"settings--settings-timer":{...base,padding:8}});expect(result.warnings.join(" ")).toContain("main-tasks--timer-session");
 expect(localStorage.getItem(LAYOUT_KEY)).toBe(JSON.stringify(raw));
});
test("import accepts the existing export wrapper and rejects invalid input before persistence",()=>{
 const layout={...emptyLayout(),wide:{timer:{...base,scale:1.2}}};expect(importLayout(JSON.stringify({version:1,overrides:layout}))).toEqual(layout);expect(importLayout(JSON.stringify(layout))).toEqual(layout);
 expect(()=>importLayout(JSON.stringify({version:99}))).toThrow();
});

test("corruption of one window class cannot discard another class's valid layout",()=>{
 localStorage.setItem(LAYOUT_KEY,JSON.stringify({...emptyLayout(),narrow:null,wide:{timer:{...base,scale:1.2}}}));
 const result=layoutStorage(()=>{},localStorage).read();expect(result.layout.wide.timer.scale).toBe(1.2);expect(result.layout.narrow).toEqual({});expect(result.warnings).toContain("narrow");
});
