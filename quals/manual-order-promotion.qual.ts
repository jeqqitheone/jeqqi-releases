import {expect,test} from "vitest";
import {manualTransition,restoreManualOrder} from "../src/frontend/utils/task-order.ts";
import {browserDefaults,queryTasks,saveBrowser,loadBrowser} from "../src/frontend/utils/task-browser.ts";
import {productivity,T0} from "./fixtures.ts";
import {saveProductivity,loadProductivity} from "../src/frontend/utils/productivity.ts";
import {createFullBackup,restoreFullBackup} from "../src/frontend/utils/data-backup.ts";
import {cloudSnapshot} from "../src/frontend/utils/cloud-sync.ts";

function fixture(){const store=productivity();store.tasks=["a","hidden","b","c"].map((id,i)=>({...store.tasks[0],id,title:id,manualOrder:i}));store.activeTaskId="a";return store;}
test("automatic reordering preserves the visible baseline, hidden slots, prior manual order and all accounting",()=>{
 const store=fixture(),preferences={...browserDefaults(),sort:["due-soon","effort-high"] as const};
 const result=manualTransition(store,{...preferences,sort:[...preferences.sort]},["c","a","b"],["a","c","b"],T0);
 expect(result.preferences.sort).toEqual(["manual"]);expect(result.preferences.manualOrders).toEqual([{at:T0,ids:["a","hidden","b","c"]}]);
 expect(queryTasks(result.store,{...browserDefaults(),sort:["manual"]},T0).map(t=>t.id)).toEqual(["a","hidden","c","b"]);
 expect(result.store.tasks.map(({manualOrder,...task})=>task)).toEqual(store.tasks.map(({manualOrder,...task})=>task));
 expect({...result.store,tasks:[]}).toEqual({...store,tasks:[]});
});
test("continued Manual moves do not replace the previous archived order",()=>{
 const first=manualTransition(fixture(),browserDefaults(),["c","b","a"],["b","c","a"],T0);
 const second=manualTransition(first.store,first.preferences,["b","c","a"],["b","a","c"],T0+1);
 expect(second.preferences.manualOrders).toEqual(first.preferences.manualOrders);
});
test("archive and current order survive full backup/restore, with deleted/new task identities handled on explicit restore",()=>{
 const first=manualTransition(fixture(),browserDefaults(),["c","b","a"],["b","c","a"],T0);saveProductivity(first.store);saveBrowser(first.preferences);
 const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));expect(loadBrowser().preferences.manualOrders).toEqual(first.preferences.manualOrders);
 expect(JSON.parse(cloudSnapshot().localStorage["jeqqi.taskBrowser"]!).manualOrders).toEqual(first.preferences.manualOrders);
 const edited=loadProductivity();edited.tasks=edited.tasks.filter(t=>t.id!=="b");edited.tasks.push({...edited.tasks[0],id:"new",title:"new"});
 const restored=restoreManualOrder(edited,loadBrowser().preferences,0,T0+1);
 expect(queryTasks(restored.store,{...browserDefaults(),sort:["manual"]},T0).map(t=>t.id)).toEqual(["a","hidden","c","new"]);
 expect(restored.preferences.manualOrders).toHaveLength(2);
});
