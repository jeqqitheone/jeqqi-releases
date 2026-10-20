import { expect,test } from "vitest";
import { emptyLayout,LAYOUT_KEY,EDITOR_SESSION_KEY,recoverLayout } from "../src/frontend/utils/dev-layout.ts";
import { repairDevLayout,STARTUP_ARCHIVE_KEY } from "../src/frontend/utils/layout-recovery.ts";
import legacy from "./fixtures-legacy-layout-validator.json";
import saved from "./fixtures-dev-layout-before-restoration.json";
const zero={dx:0,dy:0,width:null,height:null};
const memory=()=>{
 const values=new Map<string,string>(),writes:string[]=[];
 return {values,writes,getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);writes.push(key);}};
};

test("the observed older binary rejects the first anchor-bearing saved region",()=>{
 let assertion=0;
 const validate=Function("n",`return (${legacy.validator})`)((condition:boolean)=>{assertion++;expect(condition,`assertion ${assertion}`).toBe(true);});
 expect(()=>validate(saved)).toThrow("assertion 6");
 expect(Object.keys(saved.desktop["main-tasks--branding"]).sort().join()).toBe("anchor,dx,dy,height,width");
 expect(recoverLayout(JSON.stringify(saved)).warnings).toEqual([]);
});

test("startup archives raw state before repair even after the old revision marker",()=>{
 const store=memory(),session=memory();store.values.set(LAYOUT_KEY,"{truncated");store.values.set("jeqqi.dev.layout.revision","element-1");session.values.set(EDITOR_SESSION_KEY,"{invalid");
 const result=repairDevLayout(()=>{},store,session);
 expect(result.layout).toEqual(emptyLayout());expect(result.session.editing).toBe(false);
 const archives=[...store.values].filter(([key])=>key.startsWith(`${STARTUP_ARCHIVE_KEY}.`)&&key!==`${STARTUP_ARCHIVE_KEY}.last`);
 expect(archives).toHaveLength(1);
 expect(JSON.parse(archives[0][1])).toMatchObject({layout:"{truncated",session:"{invalid",revision:"element-1"});
 expect(store.writes[0]).toBe(archives[0][0]);
 expect(store.writes.indexOf(LAYOUT_KEY)).toBeGreaterThan(0);
 expect(result.warnings.length).toBeGreaterThan(0);
});

test("an invalid region recovers from the good checkpoint without replacing other regions or checkpoints",()=>{
 const store=memory(),good={...emptyLayout(),desktop:{bad:{...zero,dx:5}}},current={...emptyLayout(),desktop:{bad:{...zero,scale:99},valid:{...zero,dx:7}}};
 store.values.set(LAYOUT_KEY,JSON.stringify(current));store.values.set("jeqqi.dev.layout.good.v1",JSON.stringify(good));store.values.set("jeqqi.dev.layout.saved.v1",JSON.stringify(good));store.values.set("jeqqi.dev.layout.revision","element-1");
 store.values.set("thirdtimer_productivity_v1","untouched-task-bytes");
 const result=repairDevLayout(()=>{},store);
 expect(result.layout.desktop).toEqual({bad:{...zero,dx:5},valid:{...zero,dx:7}});
 expect(store.getItem("jeqqi.dev.layout.good.v1")).toBe(JSON.stringify(good));expect(store.getItem("jeqqi.dev.layout.saved.v1")).toBe(JSON.stringify(good));
 expect(store.getItem("thirdtimer_productivity_v1")).toBe("untouched-task-bytes");
 const archive=[...store.values].filter(([key])=>key.startsWith(`${STARTUP_ARCHIVE_KEY}.`)&&key!==`${STARTUP_ARCHIVE_KEY}.last`)[0];
 store.values.set(LAYOUT_KEY,"{second failure");repairDevLayout(()=>{},store);
 expect(store.getItem(archive[0])).toBe(archive[1]);
});

test("supported export wrappers and legacy identifiers migrate without discarding valid records",()=>{
 const layout={version:1,desktop:{"settings-advanced":zero,valid:{...zero,dx:9}}};
 const result=recoverLayout(JSON.stringify({version:1,overrides:layout}));
 expect(result.layout.desktop["settings--settings-focus"]).toEqual(zero);expect(result.layout.desktop.valid.dx).toBe(9);
});

test("a canonical region survives an obsolete alias pointing to the same region",()=>{
 const layout={...emptyLayout(),desktop:{"settings-advanced":zero,"settings--settings-focus":{...zero,dx:8}}};
 const result=recoverLayout(JSON.stringify(layout));
 expect(result.layout.desktop["settings--settings-focus"].dx).toBe(8);expect(result.warnings.length).toBeGreaterThan(0);
});

test("an invalid legacy alias restores its canonical good region",()=>{
 const good={...emptyLayout(),desktop:{"settings--settings-focus":{...zero,dx:8}}};
 const result=recoverLayout(JSON.stringify({...emptyLayout(),desktop:{"settings-advanced":{...zero,height:0}}}),good);
 expect(result.layout.desktop["settings--settings-focus"].dx).toBe(8);
});

test("bad breakpoints, dimensions, scaling and records are isolated",()=>{
 const layout={...emptyLayout(),narrow:[],desktop:{valid:zero,bad:{...zero,width:2},scale:{...zero,scale:4},old:{...zero,obsolete:true}},wide:{valid:{...zero,dx:6}}};
 const result=recoverLayout(JSON.stringify(layout));
 expect(result.layout.desktop).toEqual({valid:zero});expect(result.layout.wide.valid.dx).toBe(6);expect(result.warnings).toHaveLength(4);
});

test("unsupported root versions and malformed JSON use the good layout without guessing a new schema",()=>{
 const good={...emptyLayout(),wide:{valid:zero}};
 expect(recoverLayout('{"version":99}',good).layout).toEqual(good);
 expect(recoverLayout('{invalid',good).layout).toEqual(good);
});

test("a backup storage failure starts with readable defaults and leaves original bytes unchanged",()=>{
 const store=memory();store.values.set(LAYOUT_KEY,"{invalid");
 const denied={getItem:store.getItem,setItem:()=>{throw new DOMException("Full","QuotaExceededError");}};
 const result=repairDevLayout(()=>{},denied);
 expect(result.layout).toEqual(emptyLayout());expect(result.writable).toBe(false);expect(result.warnings.length).toBeGreaterThan(0);expect(store.getItem(LAYOUT_KEY)).toBe("{invalid");
});

test("startup recovery never writes unrelated application or Dev records",()=>{
 const store=memory(),keys=["thirdtimer_productivity_v1","jeqqi.timerState","jeqqi.timerStateVersion","jeqqi.accountingTransaction","jeqqi.salah","jeqqi.calendarNotes","jeqqi.checkIn","jeqqi.personalization","jeqqi.integrations","jeqqi.dev.salah","unrelated.future.data"];
 keys.forEach(key=>store.values.set(key,`  {"qualificationOnly":true,"key":"${key}"}  `));
 const before=keys.map(key=>[key,store.getItem(key)]);
 store.values.set(LAYOUT_KEY,"{invalid");repairDevLayout(()=>{},store);
 expect(keys.map(key=>[key,store.getItem(key)])).toEqual(before);
 expect(store.writes.every(key=>key.startsWith("jeqqi.dev.layout"))).toBe(true);
});
