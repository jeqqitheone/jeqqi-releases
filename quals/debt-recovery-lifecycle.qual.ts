import {expect,test,vi} from "vitest";
import {productivity,timer,T0,MINUTE as M} from "./fixtures.ts";
import {beginFocus,commitFocus,saveProductivity,loadProductivity} from "../src/frontend/utils/productivity.ts";
import {configureRecovery,recoveryDefaults,claimRecovery,recoveryLedgerBalance,recoveryOutlook,validateRecovery,recoveryDailyUsage} from "../src/frontend/utils/debt-recovery.ts";
import {changeRecoveryPolicy} from "../src/frontend/utils/recovery-policy.ts";
import {manualWalletBalance,clearManualWallet} from "../src/frontend/utils/manual-accounting.ts";
import {breakBalanceAt} from "../src/frontend/utils/behavior-session.ts";
import {dailySpecialUsage,grantReward,assertRewardRestore,validateEconomy} from "../src/frontend/utils/rewards.ts";
import {applyWalletReset,configureWalletReset,makeResetSchedule,carryoverPolicy} from "../src/frontend/utils/wallet-reset.ts";
import {salahDefaults,beginSalah,completeSalah,validateSalah} from "../src/frontend/utils/salah.ts";
import {prayerDay,prayerDate} from "../src/frontend/utils/prayer-times.ts";
import {prepareBreakHistory,summarizeBreakHistory} from "../src/frontend/utils/break-analytics.ts";
import {behaviorDate} from "../src/frontend/utils/behavior-days.ts";
import {applyTimeAdjustment} from "../src/frontend/utils/work-adjustments.ts";
import {renewRecovery,reconcileRecovery} from "../src/frontend/utils/debt-recovery.ts";
const settings=()=>({...recoveryDefaults(),momentumEnabled:true,milestonesEnabled:true,momentum:[1.5,1.5,1.5] as [number,number,number],milestones:[1.5,1.5,1.5] as [number,number,number]});
function start(debt=1000,at=T0) {
 vi.setSystemTime(at);
 const state=timer({mode:"working",sessionId:"lifecycle",sessionStartedAt:at,workStartTime:at,runStartedAt:at,savedBreakMinutes:-debt});
 const store=beginFocus(configureRecovery(productivity(),settings(),at),at,state);
 return {store,state};
}
test("saving a policy settles old Work once, starts the new policy prospectively, and rejects Salah",()=>{
 const {store,state}=start(),at=T0+60*M;
 const next=changeRecoveryPolicy(store,state,{...settings(),momentumEnabled:false,milestonesEnabled:false},at,false);
 expect(next.state.totalWorkTime).toBeCloseTo(60);expect(next.store.segments).toHaveLength(1);
 expect(claimRecovery(next.store,at+60*M)).toBe(next.store);
 expect(manualWalletBalance(next.store,breakBalanceAt(next.state,at+60*M))).toBeCloseTo(-960+recoveryLedgerBalance(next.store));
 expect(()=>changeRecoveryPolicy(store,state,settings(),at,true)).toThrow("Invalid local data");validateEconomy(next.store);
});
test("completion, effort and streak bonuses share the same cap with recovery",()=>{
 const {store,state}=start(),at=T0+600*M;const closed=commitFocus(store,at);
 const completed={...closed,tasks:closed.tasks.map(t=>({...t,status:"completed" as const,completedAt:new Date(at).toISOString()}))};
 const next=grantReward(completed,store.activeTaskId!,at,manualWalletBalance(closed,breakBalanceAt(state,at)));
 expect(recoveryLedgerBalance(next)).toBeCloseTo(15);expect(dailySpecialUsage(next,behaviorDate(at))).toBeCloseTo(30);expect(next.economy!.grants[0].granted).toBeCloseTo(15);validateEconomy(next);
});
test.each(["2026-10-31T23:30:00-04:00","2026-11-01T00:30:00-04:00"])("caps follow local calendar days across midnight and DST: %s",date=>{
 const at=Date.parse(date),{store}=start(10000,at),next=commitFocus(store,at+30*60*M);
 const dates=new Set(next.economy!.recovery!.claims.flatMap(c=>c.parts.map(p=>p.date)));
 expect(dates.size).toBeGreaterThanOrEqual(2);
 for(const date of dates)expect(recoveryDailyUsage(next,date)).toBeLessThanOrEqual(15+1e-8);
 expect(next.economy!.recovery!.checkpoint!.momentum).toBeCloseTo(1800);validateEconomy(next);
});
test("a real Salah freeze survives serialization without Work or recovery accrual",()=>{
 const {store,state}=start(100),at=T0+30*M,salah=salahDefaults();salah.settings.enabled=true;
 const occurrence=prayerDay(salah.settings,prayerDate(salah.settings,at))[1];
 const paused=beginSalah(salah,store,state,occurrence,at);validateSalah(paused);
 const roundtrip=JSON.parse(JSON.stringify(paused));const before=recoveryLedgerBalance(roundtrip.active.store);
 const resumed=completeSalah(roundtrip,at+20*M);expect(recoveryLedgerBalance(resumed.store)).toBe(before);
 expect(resumed.timer.totalWorkTime).toBe(30);expect(resumed.timer.savedBreakMinutes).toBe(-90);
 const next=commitFocus(resumed.store,at+30*M);expect(next.economy!.recovery!.checkpoint!.momentum).toBeCloseTo(40);validateEconomy(next);
});
test("positive auto-reset retains only configured carryover, never stale recovery credit",()=>{
 const {store,state}=start(10),at=T0+120*M;
 const configured=configureWalletReset(store,makeResetSchedule("daily",T0,{time:new Date(at).toTimeString().slice(0,5)}),T0,carryoverPolicy("balanced"));
 const next=applyWalletReset(configured,state,at,at-1000);
 const before=manualWalletBalance(claimRecovery(store,at),breakBalanceAt(state,at));
 expect(next.store.walletReset!.events).toHaveLength(1);expect(manualWalletBalance(next.store,breakBalanceAt(next.state,at))).toBeCloseTo(Math.min(before*.1,15));
 expect(next.store.walletReset!.events[0].before).toBeCloseTo(before);validateEconomy(next.store);
 const cleared=clearManualWallet(next.store);expect(manualWalletBalance(cleared,0)).toBeCloseTo(0);
});
test("negative wallet debt survives an automatic reset with all recovery eligibility intact",()=>{
 const {store,state}=start(),at=T0+60*M;
 const configured=configureWalletReset(store,makeResetSchedule("daily",T0,{time:new Date(at).toTimeString().slice(0,5)}),T0);
 const result=applyWalletReset(configured,state,at,at-1000);
 expect(result.state).toEqual(state);expect(result.store.walletReset!.events).toHaveLength(0);
 expect(recoveryLedgerBalance(claimRecovery(result.store,at))).toBeCloseTo(recoveryLedgerBalance(claimRecovery(store,at)));
});
test("the focused repayment estimate matches the same capped ledger, with no forecast writes",()=>{
 const {store,state}=start(40),before=JSON.stringify(store),view=recoveryOutlook(store,state,-40,T0);
 expect(view.focusedMinutes).toBeLessThan(120);
 const at=T0+view.focusedMinutes*M,settled=claimRecovery(store,at);
 expect(manualWalletBalance(settled,breakBalanceAt(state,at))).toBeCloseTo(0,6);expect(JSON.stringify(store)).toBe(before);
});
test("recovery repayments are visible in historical traces without duplicate base earnings",()=>{
 const {store,state}=start(100),at=T0+90*M,closed=commitFocus({...store,timelineEvents:[...store.timelineEvents,{id:"native-start",type:"focus_started",timestamp:new Date(T0).toISOString(),metadata:{balanceMinutes:-100,breakFraction:1/3}}]},at);
 closed.timelineEvents.push({id:"native-end",type:"focus_stopped",timestamp:new Date(at).toISOString(),metadata:{balanceMinutes:breakBalanceAt(state,at),breakFraction:1/3}});
 const result=summarizeBreakHistory(prepareBreakHistory(closed),T0,at);
 expect(result.breakEarnedMinutes).toBeCloseTo(30);expect(result.debtRepaidMinutes).toBeCloseTo(30+recoveryLedgerBalance(closed));
});
test("malformed recovery provenance and checkpoint rewind fail before persistence",()=>{
 const {store}=start(),closed=commitFocus(store,T0+60*M);saveProductivity(closed);expect(loadProductivity().economy!.recovery).toEqual(closed.economy!.recovery);
 const forged=structuredClone(closed);forged.segments=[];expect(()=>validateRecovery(forged)).toThrow("Invalid local data");
 const invalid=structuredClone(closed);invalid.economy!.recovery!.claims[0].basis.nativeBefore=NaN;expect(()=>validateRecovery(invalid)).toThrow("Invalid local data");
 expect(()=>assertRewardRestore(closed,store)).toThrow("Invalid local data");
 const rewound=structuredClone(closed);rewound.economy!.recovery!.checkpoint!.paid=0;expect(()=>assertRewardRestore(closed,rewound)).toThrow("Invalid local data");
});
test("manual debt reductions retire eligibility without unlocking milestones before extra borrowing",()=>{
 const {store,state}=start(100),at=T0+5*M;
 const reduced=applyTimeAdjustment(store,state,{action:"add",id:"reduce",entryId:"reduce",data:{kind:"wallet_adjustment",delta:90,date:behaviorDate(at),note:"Synthetic principal retirement"}},at);
 const borrowed=applyTimeAdjustment(reduced.store,reduced.state,{action:"add",id:"borrow",entryId:"borrow",data:{kind:"wallet_adjustment",delta:-1000,date:behaviorDate(at),note:"Synthetic borrowing"}},at);
 const next=commitFocus(borrowed.store,T0+360*M);
 expect(next.economy!.recovery!.checkpoint!.principal).toBe(100);expect(next.economy!.recovery!.checkpoint!.retired).toBeCloseTo(90);
 expect(next.economy!.recovery!.checkpoint!.paid).toBeCloseTo(10);expect(recoveryLedgerBalance(next)).toBeLessThanOrEqual(1);
 validateEconomy(next);
});
test("reconciliation cannot resurrect a repaid earlier cycle over a new debt cycle",()=>{
 const {store}=start(1),paid=commitFocus(store,T0+30*M);
 const nextState=timer({mode:"working",sessionId:"later-cycle",sessionStartedAt:T0+60*M,workStartTime:T0+60*M,savedBreakMinutes:-8});
 const observedClear=renewRecovery(beginFocus(paid,T0+40*M,{...nextState,workStartTime:T0+40*M,savedBreakMinutes:1}),T0+40*M,{...nextState,workStartTime:T0+40*M,savedBreakMinutes:1});
 const next=beginFocus(commitFocus(observedClear,T0+41*M),T0+60*M,nextState),id=next.economy!.recovery!.checkpoint!.cycleId;
 const reconciled=reconcileRecovery(next,T0+60*M);
 expect(reconciled.economy!.recovery!.checkpoint!.cycleId).toBe(id);expect(reconciled.economy!.recovery!.checkpoint!.principal).toBeCloseTo(-manualWalletBalance(next,-8));
});
