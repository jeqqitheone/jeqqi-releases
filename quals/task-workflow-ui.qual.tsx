import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,expect,test,vi } from "vitest";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { TaskBrowserControls } from "../src/frontend/components/TaskBrowserControls.tsx";
import { TaskElapsed } from "../src/frontend/components/TaskElapsed.tsx";
import { beginFocus, type ProductivityStore } from "../src/frontend/utils/productivity.ts";
import { useTaskDuty, useSettingsTaskDuty } from "../src/frontend/hooks/useTaskDuty.ts";
import { browserDefaults,saveBrowser } from "../src/frontend/utils/task-browser.ts";
import { taskElapsedScenario } from "../src/frontend/utils/dev-task-elapsed.ts";
import { taskElapsed,taskTurnaround } from "../src/frontend/utils/task-elapsed.ts";
import { analyzeData } from "../src/frontend/utils/data-analysis.ts";
import { validateProductivity } from "../src/frontend/utils/accounting-validation.ts";
import { createFullBackup,restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { saveProductivity,loadProductivity } from "../src/frontend/utils/productivity.ts";
import { T0,productivity,timer } from "./fixtures.ts";
import type { TimerState } from "../src/shared/types.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
let r:ReactTestRenderer;afterEach(()=>act(()=>r?.unmount()));
function mount(initial:ProductivityStore,mode:TimerState["mode"]="off_duty") {
 let saved=initial;let change:(value:TimerState["mode"])=>void;
 function Harness(){const [store,setStore]=React.useState(initial),[m,setMode]=React.useState(mode);saved=store;change=setMode;useTaskDuty(m,false,setStore);return <ProductivityHub store={store} setStore={setStore} timerState={timer({mode:m})} breakBalance={0}/>;}
 act(()=>{r=create(<Harness/>);});return {store:()=>saved,mode:(m:TimerState["mode"])=>act(()=>change(m))};
}
const click=(label:string)=>act(()=>r.root.findAllByType("button").find(b=>b.props.children===label||b.props["aria-label"]===label)!.props.onClick({preventDefault:vi.fn(),stopPropagation:vi.fn()}));
const rows=()=>r.root.findAllByProps({className:"task-row-heading"}).map(n=>n.findByType("strong").props.children);
test("All groups dates; period changes retain filter/sort and never change active task or data",()=>{
 vi.setSystemTime(new Date(2026,9,14,12));
 const store=productivity({tasks:[{...productivity().tasks[0],id:"today",title:"Today task",dueDate:"2026-10-14"},{...productivity().tasks[0],id:"low",title:"Low",category:"School",expectedEffort:2,dueDate:"2026-10-16"},{...productivity().tasks[0],id:"high",title:"High",category:"School",expectedEffort:9,dueDate:"2026-10-16"}]});
 const p=browserDefaults();p.sort=["effort-high"];saveBrowser(p);const app=mount(store);
 expect(rows()).toEqual(["Today task","High","Low"]);expect(r.root.findAllByProps({className:"task-period-heading"})).toHaveLength(2);
 click("This Week");expect(rows()).toEqual(["High","Today task","Low"]);
 const controls=r.root.findByType(TaskBrowserControls);act(()=>controls.props.onChange({...p,filters:{...p.filters,categories:["School"]}}));
 click("All");expect(rows()).toEqual(["High","Low"]);click("Today");expect(rows()).toEqual([]);click("This Week");expect(rows()).toEqual(["High","Low"]);
 expect(app.store()).toEqual(store);expect(r.root.findByType(TaskBrowserControls).props.preferences.sort).toEqual(["effort-high"]);
});
test("actual task UI completes and freezes the same Elapsed clock without adding a wallet reward",()=>{
 let store=beginFocus(productivity({tasks:[{...productivity().tasks[0],actualFocusMinutes:0}]}),T0,timer({mode:"working"}));
 const p=browserDefaults();p.filters.completion=["open","completed"];saveBrowser(p);const app=mount(store,"working");
 act(()=>vi.advanceTimersByTime(20000));expect(taskElapsed(app.store(),app.store().tasks[0],Date.now()).minutes).toBeCloseTo(1/3);
 click("Complete");const done=app.store().tasks[0];expect(done.taskClock!.runs[0].minutes).toBeCloseTo(1/3);
 expect(done.taskClock!.runs[0].focusedMinutes).toBeCloseTo(1/3);expect(app.store().economy!.grants.reduce((n,g)=>n+g.granted,0)).toBe(0);
 act(()=>vi.advanceTimersByTime(20000));expect(taskElapsed(app.store(),app.store().tasks[0],Date.now()).minutes).toBeCloseTo(1/3);
 expect(r.root.findAllByType(TaskElapsed)).not.toHaveLength(0);click("Task history");expect(JSON.stringify(r.toJSON())).toContain("Committed estimate");
});
test("live duty integration counts Break/Away/Pause, freezes Off Duty, and resumes without remounting",()=>{
 const app=mount(beginFocus(productivity(),T0,timer({mode:"working"})),"working");
 for(const mode of ["working","breaking","paused","tracking_paused"] as const){app.mode(mode);act(()=>vi.advanceTimersByTime(10000));}
 expect(taskElapsed(app.store(),app.store().tasks[0],Date.now()).minutes).toBeCloseTo(40/60);
 app.mode("off_duty");act(()=>vi.advanceTimersByTime(60000));expect(taskElapsed(app.store(),app.store().tasks[0],Date.now()).minutes).toBeCloseTo(40/60);
 app.mode("working");act(()=>vi.advanceTimersByTime(10000));expect(taskElapsed(app.store(),app.store().tasks[0],Date.now()).minutes).toBeCloseTo(50/60);
});
test("backup restores completed provenance and malformed elapsed fields fail loudly",()=>{
 const fixture=taskElapsedScenario("Task Elapsed Test");saveProductivity(fixture.store);const backup=JSON.stringify(createFullBackup());localStorage.clear();restoreFullBackup(backup);
 expect(loadProductivity().tasks[0].taskClock).toEqual(fixture.store.tasks[0].taskClock);
 const broken=structuredClone(fixture.store);broken.tasks[0].taskClock!.runs[0].minutes=-1;expect(()=>validateProductivity(broken)).toThrow();
});
test("Elapsed analysis is neutral, bounded to completed runs, and requires five supported samples",()=>{
 const fixture=taskElapsedScenario("Task Elapsed Test");let store={...fixture.store,tasks:Array.from({length:4},(_,i)=>({...fixture.store.tasks[0],id:String(i)}))};
 expect(analyzeData(store,"all",fixture.at).findings.some(f=>f.id==="task-turnaround")).toBe(false);
 store.tasks.push({...fixture.store.tasks[0],id:"fifth"});const finding=analyzeData(store,"all",fixture.at).findings.find(f=>f.id==="task-turnaround")!;
 expect(finding.sample).toBe(5);expect(finding.tone).toBe("neutral");expect(finding.suggestion).toBeUndefined();expect(taskTurnaround(store,null,fixture.at).focusedShare).toBeCloseTo(50/95);
});

test("repeated runs of one task cannot masquerade as five independent tasks in analysis",()=>{
 const f=taskElapsedScenario("Task Elapsed Test"),run=f.store.tasks[0].taskClock!.runs[0];
 f.store.tasks[0].taskClock!.runs=Array.from({length:5},(_,i)=>({...run,startedAt:run.startedAt+i,completedAt:run.completedAt!+i}));
 expect(analyzeData(f.store,"all",f.at+10).findings.some(f=>f.id==="task-turnaround")).toBe(false);
});

test("Settings keeps the same persisted active-duty heartbeat without adding normal history",async()=>{
 saveProductivity(beginFocus(productivity(),T0,timer({mode:"working"})));
 localStorage.setItem("jeqqi.timerState",JSON.stringify(timer({mode:"working",workStartTime:T0})));
 const before=loadProductivity();function Settings(){useSettingsTaskDuty();return <span>Settings</span>;}
 await act(async()=>{r=create(<Settings/>);});await act(async()=>vi.advanceTimersByTimeAsync(20000));
 const after=loadProductivity();expect(taskElapsed(after,after.tasks[0],Date.now()).minutes).toBeCloseTo(1/3);
 expect(after.timelineEvents).toEqual(before.timelineEvents);expect(after.segments).toEqual(before.segments);expect(after.economy).toEqual(before.economy);
});
