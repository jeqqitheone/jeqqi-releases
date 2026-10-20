import { expect,test } from "vitest";
import { emptyLayout,LAYOUT_KEY,EDITOR_SESSION_KEY } from "../src/frontend/utils/dev-layout.ts";
import { initializeTemplate,TEMPLATE_KEY,TEMPLATE_REVISION,TEMPLATE_ARCHIVE_KEY } from "../src/frontend/utils/layout-template.ts";
import { CANVAS_CHECKPOINTS_KEY } from "../src/frontend/utils/canvas-checkpoints.ts";
import actual from "./fixtures-template-legacy-layout.json";

const memory=()=>{const values=new Map<string,string>(),writes:string[]=[];return {values,writes,getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);writes.push(k);}};};
const access=()=>{};
const actualShared={...emptyLayout(),narrow:Object.fromEntries(Object.entries(JSON.parse(actual.layout).narrow).filter(([id])=>id.startsWith("settings--")||id.startsWith("focus--")))};
test("actual problematic Dev profile archives exact bytes and isolates both old main variants",()=>{
 const store=memory();for(const [key,raw] of [[LAYOUT_KEY,actual.layout],["jeqqi.dev.layout.saved.v1",actual.saved],["jeqqi.dev.layout.good.v1",actual.good]])raw&&store.values.set(key,raw);
 Object.entries(actual.checkpoints).forEach(([key,raw])=>store.values.set(key,raw));store.values.set("tasks","untouched");initializeTemplate(access,store);
 const archive=JSON.parse(store.getItem(TEMPLATE_ARCHIVE_KEY)!);expect(archive.records[LAYOUT_KEY]).toBe(actual.layout);expect(archive.records["jeqqi.dev.layout.saved.v1"]).toBe(actual.saved);
 Object.entries(actual.checkpoints).forEach(([key,raw])=>{expect(archive.records[key]).toBe(raw);expect(store.getItem(key)).toBe(raw);});
 expect(JSON.parse(store.getItem(LAYOUT_KEY)!)).toEqual(actualShared);expect(store.getItem("tasks")).toBe("untouched");
 expect(store.writes[0]).toBe(TEMPLATE_ARCHIVE_KEY);expect(store.writes.at(-1)).toBe(TEMPLATE_KEY);expect(store.getItem(TEMPLATE_KEY)).toBe(TEMPLATE_REVISION);
});
test("template migration keeps unrelated Settings and Focus customizations and checkpoint history",()=>{
 const store=memory(),v={dx:4,dy:8,width:null,height:null};store.values.set(LAYOUT_KEY,JSON.stringify({...emptyLayout(),desktop:{"sv--main-tasks--branding":v,"sh--main-tasks--branding":v,"settings--settings-timer":v,"focus--timer-session":v}}));store.values.set(`${CANVAS_CHECKPOINTS_KEY}.visible`,"[ ]");
 initializeTemplate(access,store);expect(JSON.parse(store.getItem(LAYOUT_KEY)!).desktop).toEqual({"settings--settings-timer":v,"focus--timer-session":v});expect(store.getItem(`${CANVAS_CHECKPOINTS_KEY}.visible`)).toBe("[ ]");
});
test("new intentional layouts survive restart; original archive is immutable",()=>{
 const store=memory();store.values.set(LAYOUT_KEY,actual.layout);initializeTemplate(access,store);const backup=store.getItem(TEMPLATE_ARCHIVE_KEY);store.values.set(LAYOUT_KEY,actual.layout);store.writes.length=0;initializeTemplate(access,store);
 expect(store.getItem(LAYOUT_KEY)).toBe(actual.layout);expect(store.getItem(TEMPLATE_ARCHIVE_KEY)).toBe(backup);expect(store.writes).toEqual([]);
});
test("failed archival prevents every migration write",()=>{
 const store=memory();store.values.set(LAYOUT_KEY,actual.layout);expect(()=>initializeTemplate(access,{getItem:store.getItem,setItem:()=>{throw new Error("quota");}})).toThrow("quota");expect(store.getItem(LAYOUT_KEY)).toBe(actual.layout);expect(store.getItem(TEMPLATE_KEY)).toBeNull();
});
test("a failed migration can retry without replacing the original raw archive",()=>{
 const store=memory();store.values.set(LAYOUT_KEY,actual.layout);let failed=false;const flaky={getItem:store.getItem,setItem:(k:string,v:string)=>{if(k===LAYOUT_KEY&&!failed){failed=true;throw new Error("quota");}store.setItem(k,v);}};
 expect(()=>initializeTemplate(access,flaky)).toThrow("quota");const original=store.getItem(TEMPLATE_ARCHIVE_KEY);initializeTemplate(access,store);expect(store.getItem(TEMPLATE_ARCHIVE_KEY)).toBe(original);expect(JSON.parse(store.getItem(LAYOUT_KEY)!)).toEqual(actualShared);
});
test("fresh profiles adopt the built-in template without saved geometric overrides",()=>{const store=memory();initializeTemplate(access,store);expect(store.getItem(LAYOUT_KEY)).toBeNull();expect(store.getItem(TEMPLATE_KEY)).toBe(TEMPLATE_REVISION);});
test("stale editor camera is archived and reset before the template revision is committed",()=>{
 const store=memory(),editor=memory(),raw=JSON.stringify({editing:true,expanded:true,position:null,view:{x:50000,y:-10000,zoom:3}});store.values.set(LAYOUT_KEY,actual.layout);editor.values.set(EDITOR_SESSION_KEY,raw);
 expect(()=>initializeTemplate(access,store,{getItem:editor.getItem,setItem:()=>{throw new Error("session quota");}})).toThrow("session quota");expect(store.getItem(TEMPLATE_KEY)).toBeNull();expect(JSON.parse(store.getItem(TEMPLATE_ARCHIVE_KEY)!).session).toBe(raw);
 initializeTemplate(access,store,editor);expect(JSON.parse(editor.getItem(EDITOR_SESSION_KEY)!)).toMatchObject({editing:false,view:{x:0,y:0,zoom:1}});expect(store.writes.at(-1)).toBe(TEMPLATE_KEY);
});
