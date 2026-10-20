import { expect,test } from "vitest";
import { emptyLayout,validateLayout,layoutStorage,LAYOUT_KEY,projectOverride,guided } from "../src/frontend/utils/dev-layout.ts";
import { repairDevLayout,layoutCheckpoints,LAYOUT_ARCHIVE_KEY,recoverEditorSession } from "../src/frontend/utils/layout-recovery.ts";
import { EDITOR_SESSION_KEY } from "../src/frontend/utils/dev-layout.ts";
import saved from "./fixtures-dev-layout-before-restoration.json";
const zero={dx:0,dy:0,width:null,height:null};

test("invalid editor sessions are archived with an explicit recovery notice",()=>{
 localStorage.setItem(EDITOR_SESSION_KEY,"{invalid");
 const recovered=recoverEditorSession(()=>{},localStorage);
 expect(recovered.session).toEqual({editing:false,expanded:true,position:null});
 expect(recovered.warnings.join()).toContain("archived");
 expect(localStorage.getItem(`${EDITOR_SESSION_KEY}.invalid`)).toBe("{invalid");
 expect(recoverEditorSession(()=>{},localStorage).warnings).toEqual([]);
});

test("repair archives the exact saved Dev layout before removing its nine problematic overrides",()=>{
 const raw=JSON.stringify(saved),other={...zero,dx:4};
 const original={...saved,wide:{"settings--settings-timer":other}};
 localStorage.setItem(LAYOUT_KEY,JSON.stringify(original));
 const result=repairDevLayout(()=>{},localStorage);
 expect(result.layout.desktop).toEqual({});expect(result.layout.wide).toEqual(original.wide);
 expect(JSON.parse(localStorage.getItem(LAYOUT_ARCHIVE_KEY)!).layout).toBe(JSON.stringify(original));
 expect(result.warnings.join(" ")).toContain("9");
 layoutStorage(()=>{},localStorage).save({...emptyLayout(),desktop:{"main-tasks--timer-value":{...zero,dx:8}}});
 expect(repairDevLayout(()=>{},localStorage).layout.desktop["main-tasks--timer-value"].dx).toBe(8);
 expect(raw).toContain('"height":196.47033309936523');
});

test("repair cannot read or write storage without isolated Dev access",()=>{
 const raw=JSON.stringify(saved);localStorage.setItem(LAYOUT_KEY,raw);
 expect(()=>repairDevLayout(()=>{throw new Error("No Dev access");},localStorage)).toThrow("No Dev access");
 expect(localStorage.getItem(LAYOUT_KEY)).toBe(raw);expect(localStorage.getItem(LAYOUT_ARCHIVE_KEY)).toBeNull();
});

test("font, icon scale, spacing and responsive parent reference validate independently",()=>{
 const value={...zero,scale:.75,fontSize:32,fontWeight:700,textAlign:"center" as const,margin:4,reference:{width:400,height:200}};
 expect(()=>validateLayout({...emptyLayout(),desktop:{element:value}})).not.toThrow();
 expect(()=>validateLayout({...emptyLayout(),desktop:{element:{...value,fontSize:NaN}}})).toThrow();
 expect(()=>validateLayout({...emptyLayout(),desktop:{element:{...value,reference:{width:0,height:200}}}})).toThrow();
 expect(projectOverride({...value,dx:40,dy:20,width:100,height:50},{width:800,height:400})).toMatchObject({dx:80,dy:40,width:200,height:100,fontSize:32,scale:.75});
 expect(projectOverride({...value,dx:40,dy:20,width:100,height:50},{width:400,height:600})).toMatchObject({dx:40,dy:20,width:100,height:50});
});

test("explicit saved and good snapshots survive working edits and serialize with portable recovery",()=>{
 const store=layoutStorage(()=>{},localStorage),checkpoints=layoutCheckpoints(()=>{},localStorage);
 const approved={...emptyLayout(),desktop:{element:{...zero,fontSize:24}}};
 store.save(approved);checkpoints.save(approved,true);
 store.save({...emptyLayout(),desktop:{element:{...zero,fontSize:40}}});
 expect(checkpoints.saved()).toEqual(approved);expect(checkpoints.good()).toEqual(approved);
 const bundle=checkpoints.export(store.load());localStorage.clear();const restored=checkpoints.import(bundle);
 expect(restored.desktop.element.fontSize).toBe(40);expect(checkpoints.saved()).toEqual(approved);
 expect(()=>checkpoints.import('{"overrides":{"version":99}}')).toThrow();
});

test("neighbor snapping can be disabled while grid snapping remains independent",()=>{
 const r={x:97,y:202,width:100,height:80},neighbors=[{x:100,y:100,width:200,height:100}],view={width:1000,height:760};
 expect(guided(r,neighbors,view,false,false)).toEqual({rect:r,guides:[]});
 expect(guided(r,neighbors,view,false,true).guides.length).toBeGreaterThan(0);
});
