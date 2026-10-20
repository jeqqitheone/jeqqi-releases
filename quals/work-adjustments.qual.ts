import { expect,test,vi } from "vitest";
import { applyTimeAdjustment,planWorkAdjustment,rawSessionTotals,recordedModes,canReverseWork } from "../src/frontend/utils/work-adjustments.ts";
import { actualFocusMinutes,appendProductivityEvent,loadProductivity,saveProductivity,switchTask,type ProductivityStore } from "../src/frontend/utils/productivity.ts";
import { recordBehaviorBoundary,breakBalanceAt } from "../src/frontend/utils/behavior-session.ts";
import { transitionTracking,startWork } from "../src/frontend/utils/timer-actions.ts";
import { sampleTaskDuty,taskElapsed,captureTaskCompletion,taskTurnaround,projectedTaskRuns } from "../src/frontend/utils/task-elapsed.ts";
import { manualWalletBalance,manualSessionTotals,type ManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { taskSchedule } from "../src/frontend/utils/task-schedule.ts";
import { headlineStats,timerStats } from "../src/frontend/utils/headline-stats.ts";
import { persistAccounting,recoverAccounting } from "../src/frontend/utils/accounting-persistence.ts";
import { loadLocalTimerState } from "../src/frontend/utils/local-startup.ts";
import { createFullBackup,restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { persistSession,localSessions,localAggregate } from "../src/frontend/utils/local-history.ts";
import { beginSalah,completeSalah,salahDefaults } from "../src/frontend/utils/salah.ts";
import { prepareBreakHistory,summarizeBreakHistory } from "../src/frontend/utils/break-analytics.ts";
import { breakMetadata } from "../src/frontend/utils/timer-policy.ts";
import { MINUTE,T0,TASK_ID,productivity,timer } from "./fixtures.ts";
import type { TimerState } from "../src/shared/types.ts";
function fixture() {
 let at=T0,state=startWork(timer()).newState,store=productivity();store.tasks[0].actualFocusMinutes=0;store=recordBehaviorBoundary(store,state,"start",at);
 const advance=(minutes:number)=>{for(let i=0;i<minutes*6;i++){at+=10000;store=sampleTaskDuty(store,state.mode,at);}};
 const mode=(next:"working"|"tracking_paused"|"paused"|"breaking")=>{
  const old=state;store=old.mode==="working"?recordBehaviorBoundary(store,old,"stop",at,"tracking_paused"):old.mode==="breaking"?appendProductivityEvent(store,"break_ended",at,{balanceAtEnd:breakBalanceAt(old,at)}):store;
  state=transitionTracking(old,next,at,b=>manualWalletBalance(store,b)).newState;
  store=next==="working"?recordBehaviorBoundary(store,state,"start",at):appendProductivityEvent(store,{tracking_paused:"tracking_paused",paused:"away_started",breaking:"break_started"}[next],at,{balanceAtStart:state.savedBreakMinutes,...(next==="breaking"?breakMetadata(state):{})});store=sampleTaskDuty(store,next,at);
 };
 const add=(minutes:number,options:Parameters<typeof planWorkAdjustment>[4]={})=>{
  const data=planWorkAdjustment(store,state,{kind:"work",date:"2026-10-01",note:"user adjustment",minutes,ratio:3,taskId:TASK_ID,taskTitle:"Opus"},at,options),command:ManualCommand={action:"add",id:crypto.randomUUID(),entryId:crypto.randomUUID(),data};
  const result=applyTimeAdjustment(store,state,command,at);store=result.store;state=result.state;return command;
 };
 const replace=(next:{store:ProductivityStore;state:TimerState})=>{store=next.store;state=next.state;};
 return {advance,mode,add,replace,get store(){return store;},get state(){return state;},get at(){return at;}};
}
test("25 Work + 25 Pause reclassifies to 50 Work / 50 Elapsed, remains paused, then resumes to 55",()=>{
 const f=fixture();f.advance(25);f.mode("tracking_paused");f.advance(25);expect(buildAnalyticsSummary(f.store,null,f.at).pauses.totalMinutes).toBe(25);const raw=structuredClone(f.store.timelineEvents);f.add(25);
 expect(timerStats(f.state,f.at).workTime).toBe(50);expect(actualFocusMinutes(f.store,TASK_ID,f.at)).toBe(50);expect(taskElapsed(f.store,f.store.tasks[0],f.at)).toMatchObject({minutes:50});expect(f.state.mode).toBe("tracking_paused");
 expect(f.store.timelineEvents.slice(0,raw.length)).toEqual(raw);expect(buildAnalyticsSummary(f.store,null,f.at).pauses.totalMinutes).toBe(0);expect(f.store.economy?.grants??[]).toEqual([]);
 f.mode("working");f.advance(5);expect(timerStats(f.state,f.at).workTime).toBe(55);expect(actualFocusMinutes(f.store,TASK_ID,f.at)).toBe(55);expect(taskElapsed(f.store,f.store.tasks[0],f.at).minutes).toBe(55);
});
test("an active Work correction preserves the live segment and accumulates from the corrected total",()=>{
 const f=fixture();f.advance(35);const start=f.state.workStartTime;f.add(15,{treatment:"additional"});expect(timerStats(f.state,f.at).workTime).toBe(50);expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(50/3);expect(f.state.workStartTime).toBe(start);f.advance(10);expect(timerStats(f.state,f.at).workTime).toBe(60);expect(actualFocusMinutes(f.store,TASK_ID,f.at)).toBe(60);expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(20);expect(taskElapsed(f.store,f.store.tasks[0],f.at).minutes).toBe(45);
});
test.each(["paused","breaking"] as const)("reclassification after %s corrects durations, credit/debt and keeps the current mode",mode=>{
 const f=fixture();f.advance(25);f.mode(mode);f.advance(25);f.add(25);expect(f.state.mode).toBe(mode);expect(timerStats(f.state,f.at).workTime).toBe(50);expect(timerStats(f.state,f.at).breakTime).toBe(0);expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(50/3);
 const summary=buildAnalyticsSummary(f.store,null,f.at);expect(summary.focus.totalMinutes).toBe(50);expect(summary.away.totalMinutes).toBe(0);expect(summary.tracked.breakMinutes).toBe(0);expect(taskElapsed(f.store,f.store.tasks[0],f.at).minutes).toBe(50);
 const debt=summarizeBreakHistory(prepareBreakHistory(f.store),null,f.at);expect(debt.breakEarnedMinutes).toBeCloseTo(50/3);expect(debt.breakTakenMinutes).toBe(0);expect(debt.breakOverrunMinutes).toBe(0);expect(debt.deepestDebtMinutes).toBe(0);
});
test("delete reverses once with no drift and preserves raw chronology",()=>{
 const f=fixture();f.advance(25);f.mode("breaking");f.advance(25);const before={work:timerStats(f.state,f.at),wallet:manualWalletBalance(f.store,breakBalanceAt(f.state,f.at)),elapsed:taskElapsed(f.store,f.store.tasks[0],f.at).minutes};const command=f.add(25);
 const deletion:ManualCommand={action:"delete",id:"undo",entryId:command.entryId,revision:0};f.replace(applyTimeAdjustment(f.store,f.state,deletion,f.at));expect(timerStats(f.state,f.at)).toEqual(before.work);expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(before.wallet);expect(taskElapsed(f.store,f.store.tasks[0],f.at).minutes).toBe(before.elapsed);
 expect(applyTimeAdjustment(f.store,f.state,deletion,f.at)).toEqual({store:f.store,state:f.state});expect(f.store.manualEntries![0].deleted).toBe(true);
});
test("reload, simulated restart and backup restore retain corrected baseline and provenance",async()=>{
 const f=fixture();f.advance(25);f.mode("tracking_paused");f.advance(25);f.add(25);persistAccounting(f.store,f.state);recoverAccounting();expect((await loadLocalTimerState()).totalWorkTime).toBe(50);expect(loadProductivity().manualEntries![0]).toMatchObject({correction:{source:"manual-correction",reason:"user-adjustment"}});
 const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));const state=await loadLocalTimerState(),store=loadProductivity();expect(state.totalWorkTime).toBe(50);const resumed=transitionTracking(state,"working",f.at).newState;expect(timerStats(resumed,f.at+5*MINUTE).workTime).toBe(55);expect(taskElapsed(store,store.tasks[0],f.at).minutes).toBe(50);
});
test("task switching keeps attribution and completion/turnaround uses corrected focused totals without new rewards",()=>{
 const f=fixture();f.advance(25);f.mode("tracking_paused");f.advance(25);f.add(25);const before=taskSchedule(f.store.tasks[0],25,f.state,0,f.at),after=taskSchedule(f.store.tasks[0],50,f.state,0,f.at);expect(after.projected!).toBeLessThan(before.projected!);
 let done=captureTaskCompletion(f.store,TASK_ID,f.at,f.state,actualFocusMinutes(f.store,TASK_ID,f.at));done={...done,tasks:done.tasks.map(task=>({...task,status:"completed",completedAt:new Date(f.at).toISOString()}))};const turn=taskTurnaround(done,null,f.at);expect(turn.focusedShare).toBe(1);expect(turn.elapsedEstimate).toBeCloseTo(50/60);expect(done.economy?.grants??[]).toEqual([]);
 const second={...f.store.tasks[0],id:"other",actualFocusMinutes:0,taskClock:undefined};const switched=switchTask({...f.store,tasks:[...f.store.tasks,second]},"other",f.at,false,f.state);expect(actualFocusMinutes(switched,TASK_ID,f.at)).toBe(50);expect(actualFocusMinutes(switched,"other",f.at)).toBe(0);
});
test("archival and lifetime projections count session corrections exactly once and reversals remain effective",()=>{
 const f=fixture();f.advance(25);f.mode("tracking_paused");f.advance(25);const command=f.add(25);saveProductivity(f.store);persistSession({...rawSessionTotals(f.state),breakFraction:f.state.breakFraction,sessionStartedAt:T0,sessionId:f.state.sessionId,endedAt:f.at});expect(localSessions()[0].workTime).toBe(50);expect(localAggregate().totalWorkTime).toBe(50);expect(headlineStats(f.state,f.store,localSessions(),f.at).lifetime.workTime).toBe(50);
 f.replace(applyTimeAdjustment(f.store,f.state,{action:"delete",id:"undo",entryId:command.entryId,revision:0},f.at));saveProductivity(f.store);expect(localSessions()[0].workTime).toBe(25);expect(localAggregate().totalWorkTime).toBe(25);
});
test("explicit historical work integrates only its actual interval and overlap with native modes is rejected",()=>{
 const f=fixture();f.advance(25);f.add(30,{treatment:"additional",range:{start:T0-30*MINUTE,end:T0}});expect(taskElapsed(f.store,f.store.tasks[0],f.at).minutes).toBe(55);expect(actualFocusMinutes(f.store,TASK_ID,f.at)).toBe(55);
 expect(()=>f.add(10,{treatment:"additional",range:{start:T0,end:T0+10*MINUTE}})).toThrow();
});
test("Salah and Off Duty are never automatic reclassification candidates",()=>{
 const f=fixture();f.advance(25);const before=f.store;const lock=beginSalah(salahDefaults(),before,f.state,{key:"2026-10-01:Asr",date:"2026-10-01",name:"Asr",at:f.at},f.at);const result=completeSalah(lock,f.at+25*MINUTE);const data={kind:"work" as const,date:"2026-10-01",note:"",minutes:25,ratio:3,taskId:TASK_ID,taskTitle:"Opus"};expect(planWorkAdjustment(result.store,result.timer,data,f.at+25*MINUTE).correction!.treatment).toBe("additional");
 const off=appendProductivityEvent(f.store,"off_duty_started",f.at);expect(recordedModes(off,f.at+25*MINUTE).at(-1)!.mode).toBe("off_duty");expect(planWorkAdjustment(off,{...f.state,mode:"off_duty",sessionEndedAt:f.at},data,f.at+25*MINUTE).correction!.slices).toEqual([]);
});
test("legacy manual entries do not invalidate supported elapsed or fabricate a timestamp",()=>{
 const f=fixture();f.advance(10);const legacy={...f.store,manualEntries:[{kind:"work" as const,id:"old",source:"manual" as const,version:1 as const,createdAt:new Date(T0).toISOString(),updatedAt:new Date(T0).toISOString(),revision:0,operationIds:["old"],deleted:false,date:"2026-10-01",note:"legacy",minutes:30,ratio:3,taskId:TASK_ID,taskTitle:"Opus"}]};expect(taskElapsed(legacy,legacy.tasks[0],f.at).minutes).toBe(10);expect(actualFocusMinutes(legacy,TASK_ID,f.at)).toBe(40);expect(manualSessionTotals(legacy,T0).work).toBe(0);
});
test("reclassified Work removes the old Break grace use and the continuing Break receives its correct budget",()=>{
 const f=fixture();f.advance(3);f.mode("breaking");f.advance(3);f.add(3);expect(f.state.breakGraceUsed).toBe(false);f.advance(2.5);expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(0);
});
test.each([false,true])("reversal after further grace consumption, resumed Work=%s, restores the original wallet trajectory",resume=>{
 const f=fixture();f.advance(3);f.mode("breaking");f.advance(3);const original=f.state,command=f.add(3);f.advance(2.5);const end=f.at;
 resume&&f.mode("working");resume&&f.advance(2);
 f.replace(applyTimeAdjustment(f.store,f.state,{action:"delete",id:"undo-later",entryId:command.entryId,revision:0},f.at));
 expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(breakBalanceAt(original,end)+(resume?2/3:0));expect(f.state.mode).toBe(resume?"working":"breaking");
});
test("completion snapshots and focused/elapsed ratios reflect reversal and timed historical additions",()=>{
 const f=fixture();f.advance(25);f.mode("tracking_paused");f.advance(25);const command=f.add(25);let done=captureTaskCompletion(f.store,TASK_ID,f.at,f.state,50);expect(taskTurnaround(done,null,f.at).focusedShare).toBe(1);
 done=applyTimeAdjustment(done,f.state,{action:"delete",id:"undo-completed",entryId:command.entryId,revision:0},f.at).store;expect(projectedTaskRuns(done,done.tasks[0])[0].focusedMinutes).toBe(25);expect(taskTurnaround(done,null,f.at).focusedShare).toBe(.5);
 const g=fixture();g.advance(25);g.add(30,{treatment:"additional",range:{start:T0-30*MINUTE,end:T0}});const historical=captureTaskCompletion(g.store,TASK_ID,g.at,g.state,55);expect(taskTurnaround(historical,null,g.at).average).toBe(55);expect(taskTurnaround(historical,null,g.at).focusedShare).toBe(1);
});
test("historical-only scope and explicit task selection cannot change the current session or another task",()=>{
 const f=fixture();f.advance(25);f.add(10,{scope:"historical",treatment:"additional"});expect(timerStats(f.state,f.at).workTime).toBe(25);expect(actualFocusMinutes(f.store,TASK_ID,f.at)).toBe(35);
 const other={...f.store.tasks[0],id:"other",actualFocusMinutes:0,taskClock:undefined};const store={...f.store,tasks:[...f.store.tasks,other]};const data=planWorkAdjustment(store,f.state,{kind:"work",date:"2026-10-01",note:"",minutes:15,ratio:3,taskId:"other",taskTitle:"Other"},f.at,{treatment:"additional"});const result=applyTimeAdjustment(store,f.state,{action:"add",id:"other",entryId:"other",data},f.at);expect(actualFocusMinutes(result.store,"other",f.at)).toBe(15);expect(actualFocusMinutes(result.store,TASK_ID,f.at)).toBe(35);expect(taskElapsed(result.store,result.store.tasks[0],f.at).minutes).toBe(25);
});
test("dependent Break corrections reverse newest first without duplicated grace compensation",()=>{
 const f=fixture();f.advance(3);f.mode("breaking");f.advance(3);const original=f.state,first=f.add(3);f.advance(3);const second=f.add(3);f.advance(4);
 expect(canReverseWork(f.store,first.entryId)).toBe(false);expect(()=>applyTimeAdjustment(f.store,f.state,{action:"delete",id:"wrong-order",entryId:first.entryId,revision:0},f.at)).toThrow();
 f.replace(applyTimeAdjustment(f.store,f.state,{action:"delete",id:"undo-second",entryId:second.entryId,revision:0},f.at));expect(canReverseWork(f.store,first.entryId)).toBe(true);
 f.replace(applyTimeAdjustment(f.store,f.state,{action:"delete",id:"undo-first",entryId:first.entryId,revision:0},f.at));expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(breakBalanceAt(original,f.at));expect(timerStats(f.state,f.at).workTime).toBe(3);
});
test("confirmation delay preserves the previewed Work interval and reconstructs only the affected Break grace",()=>{
 const f=fixture();f.advance(3);f.mode("breaking");f.advance(3);const data=planWorkAdjustment(f.store,f.state,{kind:"work",date:"2026-10-01",note:"",minutes:3,ratio:3,taskId:TASK_ID,taskTitle:"Opus"},f.at);const original=f.state;f.advance(2.5);
 f.replace(applyTimeAdjustment(f.store,f.state,{action:"add",id:"late",entryId:"late",data},f.at));expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(0);f.advance(1);expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(-.5);
 f.replace(applyTimeAdjustment(f.store,f.state,{action:"delete",id:"undo-late",entryId:"late",revision:0},f.at));expect(manualWalletBalance(f.store,breakBalanceAt(f.state,f.at))).toBeCloseTo(breakBalanceAt(original,f.at));
});
