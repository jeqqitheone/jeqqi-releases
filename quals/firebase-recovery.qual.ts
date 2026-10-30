import {beforeEach,expect,test,vi} from "vitest";
import {cloudSnapshot,restoreCloud,cloudConsent,uploadCloud,CLOUD_KEY} from "../src/frontend/utils/cloud-sync.ts";
import {createFullBackup} from "../src/frontend/utils/data-backup.ts";
import {productivity,timer,T0} from "./fixtures.ts";
import {beginSalah,salahDefaults} from "../src/frontend/utils/salah.ts";
import {loadProductivity} from "../src/frontend/utils/productivity.ts";
import type {TaskRecord} from "../src/shared/types.ts";
import {invoke} from "@tauri-apps/api/core";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
const entries=()=>Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)!).map(k=>[k,localStorage.getItem(k)]));
beforeEach(()=>{
 vi.stubGlobal("window",new EventTarget());
 localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify(productivity()));
 localStorage.setItem("jeqqi.timerState",JSON.stringify(timer({mode:"tracking_paused",trackingPausedAt:T0,savedBreakMinutes:42})));
 localStorage.setItem("thirdtimer_local_profile_v1",JSON.stringify({id:"synthetic-profile",displayName:"Synthetic",createdAt:new Date(T0).toISOString(),google:{subject:"synthetic-google",name:"Synthetic",email:"synthetic@example.invalid"}}));
 localStorage.setItem("jeqqi.salah",JSON.stringify(salahDefaults()));vi.mocked(invoke).mockReset();
});

test("malformed cloud records fail before any local write, including unknown settings and unsafe object keys",()=>{
 const backup=createFullBackup(),before=entries();
 for(const value of ["truncated {",JSON.stringify({...backup,version:2}),JSON.stringify({...backup,localStorage:{...backup.localStorage,unknown:"unsafe"}}),JSON.stringify({...backup,productivity:{tasks:[]}}),'{"__proto__":{"polluted":true}}']){
  expect(()=>restoreCloud(value)).toThrow();expect(entries()).toEqual(before);
 }
});

test("failure to retain the before-restore backup blocks the restore without changing any existing record",()=>{
 const backup=cloudSnapshot();const tasks=backup.productivity.tasks as Array<{title:string}>;tasks[0].title="Synthetic remote title";
 const before=entries();vi.spyOn(localStorage,"setItem").mockImplementation(key=>{expect(key.startsWith("jeqqi.cloud.before-restore.")).toBe(true);throw new Error("Synthetic quota failure");});
 expect(()=>restoreCloud(JSON.stringify(backup))).toThrow("Synthetic quota failure");expect(entries()).toEqual(before);
});

test("a failed restore write rolls all existing records back and retains a recoverable original snapshot",()=>{
 const backup=cloudSnapshot(),before=entries();(backup.productivity.tasks as Array<{title:string}>)[0].title="Synthetic remote title";
 const set=localStorage.setItem.bind(localStorage);let remaining=1;
 vi.spyOn(localStorage,"setItem").mockImplementation((key,value)=>{const fail=key==="thirdtimer_productivity_v1"&&remaining-->0;expect(fail&&value===before[key]).toBe(false);return fail?(()=>{throw new Error("Synthetic write failure");})():set(key,value);});
 expect(()=>restoreCloud(JSON.stringify(backup))).toThrow("Synthetic write failure");
 for(const [key,value] of Object.entries(before))expect(localStorage.getItem(key)).toBe(value);
 const rollback=Object.keys(entries()).find(k=>k.startsWith("jeqqi.cloud.before-restore."))!;expect(rollback).toBeDefined();expect(JSON.parse(localStorage.getItem(rollback)!).productivity.tasks).toEqual(productivity().tasks);
});

test("active Work, Break, Salah and a pending accounting transaction cannot initiate a cloud upload",async()=>{
 cloudConsent("synthetic-google");const paused=localStorage.getItem("jeqqi.timerState")!;
 for(const mode of ["working","breaking"]){localStorage.setItem("jeqqi.timerState",JSON.stringify(timer({mode:mode as "working"|"breaking",workStartTime:T0,sessionStartedAt:T0})));await expect(uploadCloud("synthetic-google")).rejects.toThrow();}
 localStorage.setItem("jeqqi.timerState",paused);localStorage.setItem("jeqqi.accountingTransaction","pending");await expect(uploadCloud("synthetic-google")).rejects.toThrow();
 localStorage.removeItem("jeqqi.accountingTransaction");localStorage.setItem("jeqqi.salah",JSON.stringify(beginSalah(salahDefaults(),productivity(),timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0)));await expect(uploadCloud("synthetic-google")).rejects.toThrow();
 expect(invoke).not.toHaveBeenCalled();expect(JSON.parse(localStorage.getItem(CLOUD_KEY)!)).toMatchObject({lastHash:null,lastBackupAt:null});
});

test("a cloud snapshot containing an active Salah lock cannot replace a locally inactive profile",()=>{
 const backup=cloudSnapshot(),before=entries();backup.localStorage["jeqqi.salah"]=JSON.stringify(beginSalah(salahDefaults(),productivity(),timer(),{key:"2026-10-01:Asr",name:"Asr",date:"2026-10-01",at:T0},T0));
 expect(()=>restoreCloud(JSON.stringify(backup))).toThrow();expect(entries()).toEqual(before);
});

test("legacy completed-task cloud restore derives its missing clock once without changing Focus or history",()=>{
 const backup=cloudSnapshot(),task=(backup.productivity.tasks as TaskRecord[])[0];task.status="completed";task.completedAt=new Date(T0+420000).toISOString();
 backup.productivity.segments=[{taskId:task.id,startedAt:new Date(T0).toISOString(),endedAt:task.completedAt,earning:{version:1,source:"tracked",sessionId:"synthetic-session",taskId:task.id,start:T0,fraction:1/3}}];
 restoreCloud(JSON.stringify(backup));expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).tasks).toEqual(backup.productivity.tasks);
 const loaded=loadProductivity(),{taskClock,...preserved}=loaded.tasks[0];expect(taskClock?.runs).toHaveLength(1);expect(preserved).toEqual(task);
 expect(loaded.segments).toEqual(backup.productivity.segments);expect(loaded.tasks[0].actualFocusMinutes).toBe(7);
 localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify(loaded));expect(loadProductivity()).toEqual(loaded);
});
