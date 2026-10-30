import {expect,test,vi} from "vitest";
import {productivity,timer,T0} from "./fixtures.ts";
import {beginFocus,commitFocus} from "../src/frontend/utils/productivity.ts";
import {manualWalletBalance} from "../src/frontend/utils/manual-accounting.ts";
import {breakBalanceAt} from "../src/frontend/utils/behavior-session.ts";
import {configureRecovery,recoveryDefaults,projectRecovery,claimRecovery,renewRecovery,reconcileRecovery,recoveryLedgerBalance,recoveryDailyUsage,validateRecovery} from "../src/frontend/utils/debt-recovery.ts";
import {applyTimeAdjustment} from "../src/frontend/utils/work-adjustments.ts";
import {correctSession} from "../src/frontend/utils/session-corrections.ts";
import {createFullBackup,restoreFullBackup} from "../src/frontend/utils/data-backup.ts";
import {saveProductivity,loadProductivity} from "../src/frontend/utils/productivity.ts";
import {behaviorDate} from "../src/frontend/utils/behavior-days.ts";

const minute=60000;
const policy=()=>({...recoveryDefaults(),momentumEnabled:true,milestonesEnabled:true});
function start(debt=100,settings=policy()) {
 vi.setSystemTime(T0);
 const state=timer({mode:"working",workStartTime:T0,runStartedAt:T0,sessionStartedAt:T0,sessionId:"recovery-qual",savedBreakMinutes:-debt,breakFraction:1/3});
 const store=beginFocus(configureRecovery(productivity(),settings,T0),T0,state);
 return {state,store};
}
test("recovery is absent and disabled by default, preserving the exact ordinary wallet",()=>{
 const state=timer({mode:"working",workStartTime:T0,savedBreakMinutes:-100});const store=beginFocus(productivity(),T0,state);
 expect(recoveryDefaults()).toMatchObject({momentumEnabled:false,milestonesEnabled:false,combinedCap:1.5});
 expect(projectRecovery(store,state,T0+60*minute)).toBe(store);expect(manualWalletBalance(store,breakBalanceAt(state,T0+60*minute))).toBe(-80);
});
test("genuine Work earns its normal credit once and a separate debt-only supplement",()=>{
 const {state,store}=start();const at=T0+60*minute;
 const projected=projectRecovery(store,state,at),closed=commitFocus(store,at);
 expect(recoveryLedgerBalance(closed)).toBeGreaterThan(0);expect(recoveryLedgerBalance(closed)).toBeCloseTo(recoveryLedgerBalance(projected),10);
 expect(manualWalletBalance(closed,breakBalanceAt(state,at))).toBeCloseTo(-80+recoveryLedgerBalance(closed),10);
 expect(closed.tasks[0].actualFocusMinutes).toBe(store.tasks[0].actualFocusMinutes+60);expect(store.economy?.recovery?.claims).toHaveLength(0);validateRecovery(closed);
});
test("a recovery bonus cannot cross zero into spendable Break credit",()=>{
 const {state,store}=start(1,{...policy(),momentum:[1.5,1.5,1.5],milestones:[1.5,1.5,1.5]});
 const at=T0+3*minute,projected=projectRecovery(store,state,at);
 expect(manualWalletBalance(projected,breakBalanceAt(state,at))).toBeGreaterThanOrEqual(0);
 for(const part of projected.economy!.recovery!.claims[0].parts){expect(part.multiplier).toBeLessThanOrEqual(1.5);expect(part.bonus).toBeLessThanOrEqual(Math.max(0,-part.walletBefore-part.workMinutes/3)+1e-8);}
 const baseSurplus=Math.max(0,breakBalanceAt(state,at));expect(manualWalletBalance(projected,breakBalanceAt(state,at))).toBeCloseTo(baseSurplus+recoveryLedgerBalance(projected),10);
});
test("claims and reload-style replays are idempotent",()=>{
 const {store}=start(),at=T0+60*minute;const first=claimRecovery(store,at),again=claimRecovery(structuredClone(first),at);
 expect(again).toEqual(first);expect(first.economy!.recovery!.claims).toHaveLength(1);expect(new Set(first.economy!.recovery!.claims.map(row=>row.id)).size).toBe(1);
});
test("untracked and manually supplied Focus cannot acquire recovery provenance",()=>{
 const {store,state}=start();const missing={...store,economy:{...store.economy!,open:null}};
 expect(projectRecovery(missing,state,T0+90*minute)).toBe(missing);expect(recoveryLedgerBalance(missing)).toBe(0);
});
test("daily recovery limits and the 1.50 combined ceiling are enforced",()=>{
 const {store}=start(1000,{...policy(),dailyCap:1,momentum:[1.5,1.5,1.5],milestones:[1.5,1.5,1.5]});
 const next=claimRecovery(store,T0+240*minute);expect(recoveryLedgerBalance(next)).toBeCloseTo(1,10);expect(next.economy!.recovery!.claims[0].parts.every(row=>row.multiplier<=1.5)).toBe(true);
 expect(()=>configureRecovery(productivity(),{...policy(),combinedCap:1.51},T0)).toThrow("Invalid local data");
});
test("settling and reopening the same Work interval cannot amplify earnings",()=>{
 const {store,state}=start(),half=T0+30*minute,end=T0+90*minute;
 const uninterrupted=claimRecovery(store,end),split=claimRecovery(renewRecovery(claimRecovery(store,half),half,state),end);
 expect(recoveryLedgerBalance(split)).toBeCloseTo(recoveryLedgerBalance(uninterrupted),8);expect(split.economy!.recovery!.checkpoint!.paid).toBeCloseTo(uninterrupted.economy!.recovery!.checkpoint!.paid,8);
});
test("additional borrowing never enlarges the eligible principal or its total supplement",()=>{
 const {store,state}=start(20),end=T0+360*minute;
 const unchanged=claimRecovery(store,end);
 const borrowed=applyTimeAdjustment(store,state,{action:"add",id:"extra-borrow",entryId:"extra-borrow",data:{kind:"wallet_adjustment",delta:-1000,date:behaviorDate(T0),note:"Synthetic additional borrowing"}},T0+10*minute);
 const paid=claimRecovery(borrowed.store,end);
 expect(paid.economy!.recovery!.checkpoint!.principal).toBe(20);expect(recoveryLedgerBalance(paid)).toBeCloseTo(recoveryLedgerBalance(unchanged),8);expect(paid.economy!.recovery!.checkpoint!.walletAfter).toBeLessThan(0);
 const again=claimRecovery(renewRecovery(paid,end,borrowed.state),end+60*minute);expect(recoveryLedgerBalance(again)).toBeCloseTo(recoveryLedgerBalance(paid),8);
});
test("manual Work credits affect the wallet once and never earn recovery bonuses",()=>{
 const {store,state}=start();const changed=applyTimeAdjustment(store,state,{action:"add",id:"manual-work",entryId:"manual-work",data:{kind:"work",minutes:120,ratio:3,date:behaviorDate(T0),taskId:null,taskTitle:null,note:"Synthetic manual Work"}},T0+5*minute);
 expect(recoveryLedgerBalance(changed.store)).toBe(0);expect(changed.store.economy!.recovery!.checkpoint!.momentum).toBe(5);
 expect(manualWalletBalance(changed.store,breakBalanceAt(changed.state,T0+5*minute))).toBeCloseTo(-100+5/3+40,8);
});
test("removing early Work revokes dependent Momentum without freeing gross daily cap",()=>{
 const {store,state}=start(100,{...policy(),milestonesEnabled:false}),end=T0+60*minute;
 const stopped=commitFocus(store,end),original=structuredClone(stopped.economy!.recovery!.claims);
 const corrected={...stopped,sessionCorrections:[{id:"remove-early",sessionId:"recovery-qual",sessionStartedAt:T0,at:end,kind:"work" as const,slices:[{start:T0,end:T0+30*minute,taskId:store.activeTaskId,fraction:1/3}]}]};
 const next=reconcileRecovery(corrected,end);
 expect(next.economy!.recovery!.claims).toEqual(original);expect(recoveryLedgerBalance(next)).toBeLessThan(recoveryLedgerBalance(stopped));expect(next.economy!.recovery!.checkpoint!.momentum).toBeCloseTo(30);
 expect(recoveryDailyUsage(next,behaviorDate(T0))).toBe(recoveryDailyUsage(stopped,behaviorDate(T0)));expect(reconcileRecovery(next,end)).toEqual(next);validateRecovery(next);
});
test("a correction before the first bonus still corrects Momentum and milestone progress",()=>{
 const {store}=start(100,{...policy(),milestonesEnabled:false}),end=T0+20*minute,closed=commitFocus(store,end);
 const corrected={...closed,sessionCorrections:[{id:"remove-tail",sessionId:"recovery-qual",sessionStartedAt:T0,at:end,kind:"work" as const,slices:[{start:T0+10*minute,end,taskId:store.activeTaskId,fraction:1/3}]}]};
 const next=reconcileRecovery(corrected,end);expect(recoveryLedgerBalance(next)).toBe(0);expect(next.economy!.recovery!.checkpoint!.paid).toBeCloseTo(10/3);expect(next.economy!.recovery!.checkpoint!.momentum).toBe(0);
});
test("Salah excludes every paused minute and preserves earned Momentum across the pause",()=>{
 const {store,state}=start(100,{...policy(),milestonesEnabled:false});const first=commitFocus(store,T0+30*minute);
 const paused={...first,timelineEvents:[...first.timelineEvents,{id:"salah-start",type:"salah_started" as const,timestamp:new Date(T0+30*minute).toISOString(),metadata:{occurrenceKey:"synthetic"}}]};
 const resumedState={...state,savedBreakMinutes:-90,workStartTime:T0+50*minute};
 const resumed=beginFocus(paused,T0+50*minute,resumedState),completed={...resumed,timelineEvents:[...resumed.timelineEvents,{id:"salah-end",type:"salah_completed" as const,timestamp:new Date(T0+50*minute).toISOString(),metadata:{occurrenceKey:"synthetic"}}]};
 const result=claimRecovery(completed,T0+60*minute);expect(result.economy!.recovery!.checkpoint!.momentum).toBeCloseTo(40);expect(result.economy!.recovery!.claims.at(-1)!.parts.reduce((s,p)=>s+p.workMinutes,0)).toBeCloseTo(10);
 expect(projectRecovery(paused,{...state,mode:"tracking_paused",trackingPausedAt:T0+30*minute},T0+50*minute)).toBe(paused);
});
test("a new policy never reprices old claims or grants a retrospective activation bonus",()=>{
 const {store}=start(),end=T0+40*minute,closed=commitFocus(store,end),claims=structuredClone(closed.economy!.recovery!.claims);
 const changed=configureRecovery(closed,{...policy(),momentum:[1.5,1.5,1.5]},end);expect(changed.economy!.recovery!.claims).toEqual(claims);expect(recoveryLedgerBalance(changed)).toBe(recoveryLedgerBalance(closed));
});
test("restart serialization and full backup restore preserve claims and their eligibility ceiling",()=>{
 const {store}=start(),closed=commitFocus(store,T0+90*minute);saveProductivity(closed);const expected=loadProductivity(),backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));const restored=loadProductivity();
 expect(restored).toEqual(expected);
 expect(restored.economy!.recovery).toEqual(closed.economy!.recovery);expect(recoveryLedgerBalance(restored)).toBe(recoveryLedgerBalance(closed));validateRecovery(restored);
});
