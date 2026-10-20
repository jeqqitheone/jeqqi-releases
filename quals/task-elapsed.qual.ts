import { expect,test } from "vitest";
import { beginFocus,commitFocus,createTask,saveProductivity,loadProductivity,switchTask } from "../src/frontend/utils/productivity.ts";
import { cutTaskDuty,sampleTaskDuty,taskElapsed,captureTaskCompletion,migrateTaskClocks,validateTaskClocks } from "../src/frontend/utils/task-elapsed.ts";
import { taskElapsedScenario } from "../src/frontend/utils/dev-task-elapsed.ts";
import { T0,MINUTE,productivity,timer } from "./fixtures.ts";
test("creation, editing and selection alone never start Elapsed",()=>{
 const store=productivity({tasks:[createTask("One","Work",60)]});expect(taskElapsed(store,store.tasks[0],T0).minutes).toBeNull();
 expect(taskElapsed({...store,tasks:[{...store.tasks[0],estimateMinutes:20}]},store.tasks[0],T0).startedAt).toBeNull();
});
test("the deterministic mode scenario counts 95m active duty and only 50m Focused",()=>{
 const {store,at,taskId}=taskElapsedScenario("Task Elapsed Test");
 const task=store.tasks.find(t=>t.id===taskId)!;expect(task.actualFocusMinutes).toBe(50);expect(taskElapsed(store,task,at).minutes).toBe(95);
 expect(taskElapsed(store,task,at+100*MINUTE).minutes).toBe(95);expect(task.estimateMinutes).toBe(120);
 expect(store.economy?.grants??[]).toEqual([]);validateTaskClocks(store);
});
test("switching leaves A Elapsed running without attributing B Work to A",()=>{
 const {store,at,taskId}=taskElapsedScenario("Task Switching Test");const task=store.tasks.find(t=>t.id===taskId)!;
 expect(taskElapsed(store,task,at).minutes).toBe(30);expect(task.actualFocusMinutes).toBe(20);
});
test("reload preserves clocks and snapshots; unsupported restart gaps limit only their unknown portion",()=>{
 const done=taskElapsedScenario("Task Elapsed Test");saveProductivity(done.store);const restored=loadProductivity();
 expect(taskElapsed(restored,restored.tasks[0],done.at).minutes).toBe(95);
 let store=beginFocus(productivity(),T0,timer({mode:"working"}));store=sampleTaskDuty(store,"working",T0+1000);
 const restart=sampleTaskDuty(store,"working",T0+MINUTE,"different-runtime");expect(taskElapsed(restart,restart.tasks[0],T0+MINUTE)).toMatchObject({minutes:1/60,incomplete:true});
 const sleep=sampleTaskDuty(store,"working",T0+10*MINUTE);expect(taskElapsed(sleep,sleep.tasks[0],T0+10*MINUTE)).toMatchObject({minutes:1/60,incomplete:true});
});
test("reopening retains the first completion; estimate edits and reward state remain independent",()=>{
 const fixture=taskElapsedScenario("Task Elapsed Test");const first=JSON.stringify(fixture.store.tasks[0].taskClock);
 const open={...fixture.store,tasks:fixture.store.tasks.map(t=>({...t,status:"open" as const,estimateMinutes:30}))};
 const continued=beginFocus(open,fixture.at+MINUTE,timer({mode:"working"}));
 expect(continued.tasks[0].taskClock!.runs[0]).toEqual(JSON.parse(first).runs[0]);expect(continued.tasks[0].taskClock!.runs).toHaveLength(2);
 expect(open.economy).toEqual(fixture.store.economy);
});
test("reliable native history derives start and closed active duty, never task creation",()=>{
 const events=([['focus_started',0],['off_duty_started',10],['focus_started',20],['task_completed',30]] as const).map(([type,m],i)=>({id:String(i),type,timestamp:new Date(T0+m*MINUTE).toISOString(),metadata:{behaviorVersion:1,balanceMinutes:0,taskId:'task-1'}}));
 const store=productivity({timelineEvents:events,tasks:[{...productivity().tasks[0],status:"completed",completedAt:new Date(T0+30*MINUTE).toISOString()}]});
 const migrated=migrateTaskClocks(store);expect(taskElapsed(migrated,migrated.tasks[0],T0+100*MINUTE).minutes).toBe(20);
 const unsupported=migrateTaskClocks(productivity({tasks:store.tasks,segments:[{taskId:'task-1',startedAt:new Date(T0).toISOString(),endedAt:new Date(T0+MINUTE).toISOString()}]}));
 expect(taskElapsed(unsupported,unsupported.tasks[0],T0+100*MINUTE).minutes).toBeNull();
});
test("midnight does not reset known active-duty intervals",()=>{
 const at=+new Date(2026,9,14,23,59,55);let store=beginFocus(productivity(),at,timer({mode:"working"}));store=sampleTaskDuty(store,"working",at+10000);
 expect(taskElapsed(store,store.tasks[0],at+15000).minutes).toBe(.25);
});

test("a backdated native Off Duty cutoff removes only its retrospectively excluded tail",()=>{
 let store=beginFocus(productivity(),T0,timer({mode:"working"}));
 for(let i=1;i<=12;i++) store=sampleTaskDuty(store,"working",T0+i*10000);
 store=cutTaskDuty(store,T0+30000,T0+120000);
 expect(taskElapsed(store,store.tasks[0],T0+120000).minutes).toBe(.5);
 store=sampleTaskDuty(store,"working",T0+180000);
 expect(taskElapsed(store,store.tasks[0],T0+190000).minutes).toBeCloseTo(2/3);
});
test("confirmed intervals survive a same-runtime reload; Off Duty restart has no ambiguous active tail",()=>{
 let store=beginFocus(productivity(),T0,timer({mode:"working"}));store=sampleTaskDuty(store,"off_duty",T0+10000);
 const restored=sampleTaskDuty(JSON.parse(JSON.stringify(store)),"working",T0+60*MINUTE,"new-runtime");
 expect(taskElapsed(restored,restored.tasks[0],T0+60*MINUTE).minutes).toBeCloseTo(1/6);
});

test("a later run preserves prior completion and snapshots only its own additional Focused Work",()=>{
 const f=taskElapsedScenario("Task Elapsed Test");let store={...f.store,tasks:f.store.tasks.map(t=>({...t,status:"open" as const}))};
 store=sampleTaskDuty(store,"off_duty",f.at);store=beginFocus(store,f.at+10000,timer({mode:"working"}));
 store=sampleTaskDuty(store,"working",f.at+20000);store=commitFocus(store,f.at+20000);store=captureTaskCompletion(store,f.taskId,f.at+20000);
 expect(store.tasks[0].taskClock!.runs[0]).toEqual(f.store.tasks[0].taskClock!.runs[0]);
 expect(store.tasks[0].taskClock!.runs[1].focusedMinutes).toBeCloseTo(1/6);
 expect(taskElapsed(store,store.tasks[0],f.at+20000).minutes).toBeCloseTo(95+1/6);
});
