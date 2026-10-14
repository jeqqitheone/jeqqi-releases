import { expect, test } from "vitest";
import { makeResetSchedule, resetBoundary, configureWalletReset, applyWalletReset, validateWalletReset, carryoverPolicy } from "../src/frontend/utils/wallet-reset.ts";
import { timer, productivity } from "./fixtures.ts";
import { manualWalletBalance, clearManualWallet, applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import { beginFocus, commitFocus, createTask } from "../src/frontend/utils/productivity.ts";
import { activateRewards, grantReward, rewardBalance } from "../src/frontend/utils/rewards.ts";
import { clearBreakWallet } from "../src/frontend/utils/timer-actions.ts";
import { analyzeData } from "../src/frontend/utils/data-analysis.ts";
import { breakBalanceAt } from "../src/frontend/utils/behavior-session.ts";
import { breakBudget, canResetWallet } from "../src/frontend/utils/timer-policy.ts";
import { settleSession } from "../src/frontend/utils/session-corrections.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { persistAccounting } from "../src/frontend/utils/accounting-persistence.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
const at=+new Date(2026,9,11,12),stamp=(year:number,month:number,day:number,hour=0,minute=0)=>+new Date(year,month-1,day,hour,minute);
const configured=(type="daily",balance=30)=>({store:configureWalletReset(productivity(),makeResetSchedule(type as "daily",at),at,carryoverPolicy("off")),state:timer({mode:"off_duty",savedBreakMinutes:balance})});
test.each([["never",null],["daily",stamp(2026,10,12)],["weekly",stamp(2026,10,12)],["biweekly",stamp(2026,10,19)],["monthly",stamp(2026,11,1)]])("%s chooses a future local boundary",(type,expected)=>{
 const s=makeResetSchedule(type as "daily",at);expect(resetBoundary(s,at)).toBe(expected);
});
test("custom uses a persistent civil anchor and schedule changes never expire immediately",()=>{
 const s=makeResetSchedule("custom",at,{amount:3,unit:"days",time:"00:00"});expect(resetBoundary(s,at)).toBe(stamp(2026,10,14));
 const store=configureWalletReset(productivity(),s,at);const later=JSON.parse(JSON.stringify(store));
 expect(later.walletReset.nextReset).toBe(store.walletReset!.nextReset);
 const next=configureWalletReset(later,makeResetSchedule("weekly",at,{weekday:3,time:"09:30"}),at);
 expect(+new Date(next.walletReset!.nextReset!)).toBe(stamp(2026,10,14,9,30));expect(next.walletReset!.events).toEqual([]);
});
test.each([[30,0,1],[0,0,0],[-30,-30,0]])("scheduled expiration handles wallet %s without debt forgiveness",(balance,expected,count)=>{
 const {store,state}=configured("daily",balance),now=stamp(2026,10,12);const result=applyWalletReset(store,state,now);
 expect(manualWalletBalance(result.store,breakBalanceAt(result.state,now))).toBe(expected);
 expect(result.store.walletReset!.events).toHaveLength(count);expect(result.store.manualEntries??[]).toEqual(store.manualEntries??[]);
 expect(result.state.totalWorkTime).toBe(state.totalWorkTime);expect(result.state.totalBreakTime).toBe(state.totalBreakTime);
 expect(applyWalletReset(result.store,result.state,now)).toEqual(result);validateWalletReset(result.store);
});
test("Never and a future boundary do nothing",()=>{
 for(const type of ["never","daily"]){const {store,state}=configured(type);const r=applyWalletReset(store,state,at);expect(r.store).toBe(store);expect(r.state).toBe(state);}
});
test("restart after four missed days expires once, advances the anchor, and reload cannot replay",()=>{
 const {store,state}=configured();const now=stamp(2026,10,16,12);const r=applyWalletReset(JSON.parse(JSON.stringify(store)),state,now);
 expect(r.store.walletReset!.events).toHaveLength(1);expect(r.store.walletReset!.nextReset).toBe("2026-10-17T00:00");
 expect(applyWalletReset(JSON.parse(JSON.stringify(r.store)),JSON.parse(JSON.stringify(r.state)),now).store.walletReset!.events).toHaveLength(1);
 expect(r.store.walletReset!.events[0]).toMatchObject({before:30,after:0,expired:30,boundary:"2026-10-12T00:00",at:now,schedule:"daily"});
});
test("custom calendar months clamp the anchor day without drifting",()=>{
 const start=stamp(2028,1,31,12),s=makeResetSchedule("custom",start,{amount:1,unit:"months",time:"00:00"});
 expect(resetBoundary(s,start)).toBe(stamp(2028,2,29));expect(resetBoundary(s,stamp(2028,2,29))).toBe(stamp(2028,3,31));
 expect(resetBoundary(makeResetSchedule("monthly",stamp(2026,12,31,12)),stamp(2026,12,31,12))).toBe(stamp(2027,1,1));
});
test("local calendar days retain the requested wall time across DST",()=>{
 for(const start of [stamp(2026,3,7,12),stamp(2026,10,31,12)]){
  const s=makeResetSchedule("daily",start,{time:"03:30"}),next=resetBoundary(s,start)!;
  expect(new Date(next).getHours()).toBe(3);expect(new Date(next).getMinutes()).toBe(30);
  expect(resetBoundary(s,next)!-next).toBe(24*3600000);
 }
});
test.each([[2026,3,6],[2026,10,30]])("calendar stepping crosses DST without a fixed 24-hour interval: %s-%s-%s",(y,m,d)=>{
 const start=stamp(y,m,d,12),s=makeResetSchedule("daily",start,{time:"03:30"}),first=resetBoundary(s,start)!,next=resetBoundary(s,first)!;
 expect(new Date(first).getHours()).toBe(3);expect(new Date(next).getHours()).toBe(3);
 const offset=new Date(next).getTimezoneOffset()-new Date(first).getTimezoneOffset();expect(next-first).toBe(86400000+offset*60000);
});
test.each([0,366,1.5,NaN])("invalid custom interval %s fails loudly",amount=>{
 expect(()=>makeResetSchedule("custom",at,{amount,unit:"days",time:"00:00"})).toThrow();
});
test("reset during Break settles elapsed time once and starts the existing nonretroactive grace",()=>{
 const {store}=configured(),now=stamp(2026,10,12),start=now-60000;
 const state=timer({mode:"breaking",savedBreakMinutes:30,workStartTime:null,breakStartTime:start,runStartedAt:start,sessionStartedAt:start-60000,breakDebtGraceSeconds:60,...breakBudget(30,30,0,start,60)});
 const r=applyWalletReset(store,state,now);
 expect(r.state.mode).toBe("breaking");expect(r.state.totalBreakTime).toBe(state.totalBreakTime+1);expect(r.store.activeTaskId).toBe(store.activeTaskId);
 expect(manualWalletBalance(r.store,breakBalanceAt(r.state,now+59000))).toBe(0);
 expect(manualWalletBalance(r.store,breakBalanceAt(r.state,now+61000))).toBeCloseTo(-1/60);
 const again=applyWalletReset(r.store,r.state,now+45000);expect(again.state.breakGraceEndsAt).toBe(now+60000);
});
test("a previously consumed continuous-Break grace is never renewed",()=>{
 const {store}=configured(),now=stamp(2026,10,12),start=now-10000;
 const state=timer({mode:"breaking",workStartTime:null,savedBreakMinutes:30,breakStartTime:start,breakLimitAt:start+30*60000,breakGraceUsed:true,breakGraceEndsAt:start-60000,breakBudgetMinutes:30,breakEndBalance:0});
 const r=applyWalletReset(store,state,now);expect(r.state.breakGraceUsed).toBe(true);
 expect(manualWalletBalance(r.store,breakBalanceAt(r.state,now+1000))).toBeCloseTo(-1/60);
});

test("Break analytics retain elapsed rest while expiration and grace create no artificial overrun",()=>{
 const {store}=configured(),now=stamp(2026,10,12),start=now-60000;
 const state=timer({mode:"breaking",savedBreakMinutes:30,workStartTime:null,breakStartTime:start,runStartedAt:start,sessionStartedAt:start-60000,breakDebtGraceSeconds:60,...breakBudget(30,30,0,start,60)});
 const r=applyWalletReset(store,state,now),end=now+61000,closed=settleSession(r.store,r.state,end);
 const a=buildAnalyticsSummary(closed.store,now,end).debt;
 expect(a.expiredCreditMinutes).toBe(29);expect(a.breakTakenMinutes).toBeCloseTo(61/60);
 expect(a.breakOverrunMinutes).toBeCloseTo(1/60);expect(a.timeBelowZeroMinutes).toBeCloseTo(1/60);expect(a.correctionMinutes).toBe(0);
});
test("Work and new rewards continue earning after reset; reset is not a manual Clear",()=>{
 const {store,state}=configured();const now=stamp(2026,10,12),r=applyWalletReset(store,state,now);
 const work={...r.state,mode:"working" as const,workStartTime:now,runStartedAt:now,sessionStartedAt:now};
 expect(manualWalletBalance(r.store,breakBalanceAt(work,now+24*60000))).toBe(8);
 expect(canResetWallet(now)).toBe(false);expect(canResetWallet(stamp(2026,10,17))).toBe(true);
});
test("expiration is separate from Break, debt and manual corrections in analytics",()=>{
 const {store,state}=configured(),now=stamp(2026,10,12),r=applyWalletReset(store,state,now);
 const a=buildAnalyticsSummary(r.store,null,now+1);expect(a.debt.expiredCreditMinutes).toBe(30);
 expect(a.tracked.breakMinutes).toBe(0);expect(a.debt.breakOverrunMinutes).toBe(0);expect(a.debt.correctionMinutes).toBe(0);
 expect(r.store.timelineEvents.filter(e=>e.type==="wallet_auto_reset")).toHaveLength(1);
});
test("backup/restore preserves settings, anchor, cursors and expiration provenance",()=>{
 const {store,state}=configured(),r=applyWalletReset(store,state,stamp(2026,10,12));persistAccounting(r.store,r.state);
 const backup=createFullBackup(r.state);localStorage.clear();restoreFullBackup(JSON.stringify(backup));
 expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).walletReset).toEqual(r.store.walletReset);
});
test("expiration includes task bonuses without altering entitlements or inventing analytical debt",()=>{
 const origin=stamp(2026,10,1,12);let s=productivity();s.tasks[0]={...s.tasks[0],estimateMinutes:null,actualFocusMinutes:0};s=activateRewards(s,origin);
 const earn=(store:typeof s,start:number)=>commitFocus(beginFocus(store,start,timer({mode:"working",workStartTime:start,sessionStartedAt:start,sessionId:String(start)})),start+60*60000);
 s=earn(s,origin);s.tasks[0]={...s.tasks[0],status:"completed",completedAt:new Date(origin+61*60000).toISOString()};s=grantReward(s,s.tasks[0].id,origin+61*60000,0);
 const earned=rewardBalance(s);expect(earned).toBeGreaterThan(0);s=configureWalletReset(s,makeResetSchedule("daily",at),at,carryoverPolicy("off"));
 const now=stamp(2026,10,12),r=applyWalletReset(s,timer({mode:"off_duty"}),now);expect(manualWalletBalance(r.store,0)).toBe(0);expect(rewardBalance(r.store)).toBe(earned);
 expect(buildAnalyticsSummary(r.store,null,now+1).debt.deepestDebtMinutes).toBe(0);
 const task=createTask("second","Work",null);let later={...r.store,tasks:[...r.store.tasks,task],activeTaskId:task.id};later=earn(later,now+60000);
 later.tasks=later.tasks.map(t=>t.id===task.id?{...t,status:"completed",completedAt:new Date(now+62*60000).toISOString()}:t);later=grantReward(later,task.id,now+62*60000,0);
 expect(manualWalletBalance(later,0)).toBeGreaterThan(0);
});
test("weekend Clear and manual reset do not deduct expired credit a second time",()=>{
 const {store,state}=configured(),r=applyWalletReset(store,state,stamp(2026,10,12)),weekend=stamp(2026,10,17);
 const cleared=clearManualWallet(r.store),clearedState=clearBreakWallet(r.state,weekend).newState;expect(manualWalletBalance(cleared,clearedState.savedBreakMinutes)).toBe(0);
 const manual=applyManualCommand(cleared,{id:"reset",entryId:"reset",action:"add",data:{kind:"wallet_reset",balanceBefore:8,date:"2026-10-17",note:""}},weekend,8);
 expect(manualWalletBalance(manual,8)).toBe(0);expect(manualWalletBalance(manual,16)).toBe(8);
});
test("analysis explains material expiration neutrally and clips it to the requested period",()=>{
 const {store,state}=configured(),now=stamp(2026,10,12),r=applyWalletReset(store,state,now);
 expect(JSON.stringify(analyzeData(r.store,"today",now+1000))).toContain("expired through scheduled resets");
 expect(buildAnalyticsSummary(r.store,now+1,now+1000).debt.expiredCreditMinutes).toBe(0);
});
