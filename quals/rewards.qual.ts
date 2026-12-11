import { describe, expect, it } from "vitest";
import { productivity, timer, T0, MINUTE, TASK_ID } from "./fixtures.ts";
import { activateRewards, grantReward, rewardBalance, rewardBasis, dailySpecialUsage, reconcileRewards, streakRate, validateEconomy, assertRewardRestore } from "../src/frontend/utils/rewards.ts";
import { beginFocus, commitFocus, switchTask, type ProductivityStore } from "../src/frontend/utils/productivity.ts";
import { manualWalletBalance, clearManualWallet, applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import { behaviorDate } from "../src/frontend/utils/behavior-days.ts";

function fresh(estimate: number | null = 120) {
  const store = productivity();
  store.tasks[0] = { ...store.tasks[0], actualFocusMinutes: 0, estimateMinutes: estimate };
  return activateRewards(store, T0);
}
function work(store: ProductivityStore, minutes: number, fraction = 1/3, at = T0) {
  return commitFocus(beginFocus(store, at, timer({ mode: "working", sessionStartedAt: T0, sessionId: "native", breakFraction: fraction })), at + minutes * MINUTE);
}
function complete(store: ProductivityStore, at = T0 + 200*MINUTE, wallet = 0, taskId = TASK_ID) {
  return grantReward({ ...store, tasks: store.tasks.map(task => task.id === taskId ? { ...task, status: "completed", completedAt: new Date(at).toISOString() } : task) }, taskId, at, wallet);
}
describe("immutable task performance rewards", () => {
  it("grants 3/1/1 percent of original credit, then the smooth streak amplifies only that pool", () => {
    let store = work(fresh(), 120);
    store.checkInDates = Array.from({length:21}, (_, index) => { const date = new Date(T0); date.setDate(date.getDate()-index); return behaviorDate(date.getTime()); });
    store = complete(store);
    expect(store.economy!.grants[0]).toMatchObject({ work:120, credit:40, completion:1.2, accuracyBonus:.4, continuityBonus:.4, streak:21, calculated:2*(1+streakRate(21)), granted:2*(1+streakRate(21)) });
    expect(rewardBasis(store, TASK_ID).credit).toBe(40);
    validateEconomy(store);
  });
  it.each([0, 9.999, 10])("has a precise ten-minute eligibility floor: %s", minutes => {
    const store = complete(work(fresh(null), minutes));
    expect(rewardBalance(store)).toBeCloseTo(minutes >= 10 ? minutes / 3 * .04 : 0, 12);
  });
  it("exact millisecond Work stays eligible when split into many short tracked segments", () => {
    let store = fresh(null);
    for (let index = 0; index < 300; index++) store = work(store, 2 / 60, 1 / 3, T0 + index * 2000);
    expect(rewardBasis(store, TASK_ID).work).toBe(10);
    expect(complete(store).economy!.grants[0].completion).toBeCloseTo(.1, 12);
  });
  it.each([[102,true],[138,true],[101.999,false],[138.001,false]])("qualifies inclusive accuracy boundary at %s", (minutes, accuracy) => {
    expect(complete(work(fresh(), minutes)).economy!.grants[0].accuracy).toBe(accuracy);
  });
  it.each([null, 240, 60])("later estimate/effort edits cannot manufacture accuracy: %s", original => {
    let store = work(fresh(original), 120);
    store.tasks[0] = { ...store.tasks[0], estimateMinutes: 120, expectedEffort: 10 };
    const grant = complete(store).economy!.grants[0];
    expect(grant.estimateMinutes).toBe(original);
    expect(grant.accuracy).toBe(false);
    expect(grant.granted).toBe(1.6);
  });
  it("freezes each ratio and excludes ambiguous/imported/manual Work", () => {
    let store = work(fresh(null), 60, 1/3);
    store = work(store, 60, 1/4, T0+60*MINUTE);
    store.manualEntries = [{id:"manual",source:"manual",version:1,createdAt:new Date(T0).toISOString(),updatedAt:new Date(T0).toISOString(),revision:0,operationIds:["op"],deleted:false,kind:"work",date:behaviorDate(T0),note:"",minutes:300,ratio:1,taskId:TASK_ID,taskTitle:"Opus"}];
    store.segments.push({taskId:TASK_ID,startedAt:new Date(T0-600*MINUTE).toISOString(),endedAt:new Date(T0).toISOString()});
    expect(rewardBasis(store,TASK_ID)).toEqual({work:120,credit:35});
    expect(complete(store).economy!.grants[0].granted).toBeCloseTo(1.4,12);
  });
  it.each([null,"other"])("switching to %s forfeits continuity permanently", id => {
    let store = work(fresh(null), 30);
    store = switchTask(store,id,T0+31*MINUTE,false);
    store = switchTask(store,TASK_ID,T0+32*MINUTE,false);
    store = work(store,30,1/3,T0+33*MINUTE);
    expect(complete(store).economy!.grants[0]).toMatchObject({continuity:false,continuityBonus:0,granted:.6});
  });
  it("Break, Pause, Away, session stop/restart, reload and viewing preserve continuity", () => {
    let store = work(fresh(null),30);
    for (const mode of ["breaking","tracking_paused","paused","off_duty"] as const) {
      store = structuredClone(store);
      expect(timer({mode}).mode).toBe(mode);
      store = work(store,10,1/3,T0+(40+store.segments.length*10)*MINUTE);
    }
    expect(complete(store).economy!.grants[0].continuity).toBe(true);
  });
  it("completion's switch to No Task is not a continuity forfeit and cannot reward twice", () => {
    let store = complete(work(fresh(null),60));
    store = switchTask(store,null,T0+201*MINUTE,false);
    expect(store.economy!.plans[0].continuity).toBe(true);
    const initial = rewardBalance(store);
    store.tasks[0].status="open";
    store = complete(structuredClone(store));
    expect(rewardBalance(store)).toBe(initial);
    expect(store.economy!.grants).toHaveLength(1);
  });
  it.each([0,2,3,6,7,13,14,20,21,29,30,44,45,59,60,200])("smooth streak at %s", days => expect(streakRate(days)).toBeCloseTo(.5*(1-Math.exp(-Math.pow(days/500,2))),12));
  it.each([[-18,-16.4,1.6,0],[-1.6,0,1.6,0],[-.6,1,.6,1]])("settles rewards debt-first from %s", (wallet, after, debt, positive) => {
    const store=complete(work(fresh(null),120),undefined,wallet);
    expect(store.economy!.grants[0]).toMatchObject({walletAfter:after,debtRepaid:debt,positiveAdded:positive});
    expect(manualWalletBalance(store,wallet)).toBe(after);
  });
  it("caps precisely, persists usage, and local midnight selects a fresh allowance without carry", () => {
    let store=complete(work(fresh(null),360),T0+370*MINUTE);
    expect(rewardBalance(store)).toBeCloseTo(4.8, 12);
    const second={...store.tasks[0],id:"second",status:"open" as const,actualFocusMinutes:0};
    store={...structuredClone(store),tasks:[...store.tasks,second],activeTaskId:second.id};
    store=complete(work(store,90,1/3,T0+380*MINUTE),T0+480*MINUTE,4.8,second.id);
    expect(store.economy!.grants[1].calculated).toBe(1.2);
    expect(store.economy!.grants[1].granted).toBeCloseTo(.2, 12);
    expect(store.economy!.grants[1].capReduction).toBeCloseTo(1, 12);
    expect(dailySpecialUsage(store,behaviorDate(T0))).toBe(5);
    const midnight=new Date(T0);midnight.setHours(24,0,0,0);
    expect(dailySpecialUsage(structuredClone(store),behaviorDate(midnight.getTime()))).toBe(0);
    expect(dailySpecialUsage(store,behaviorDate(midnight.getTime()))).toBe(0);
  });
  it("corrections reduce entitlement before completion and reverse excess afterward idempotently", () => {
    let store=work(fresh(null),120);
    store.sessionCorrections=[{id:"cut",sessionId:"native",sessionStartedAt:T0,at:T0+200*MINUTE,kind:"work",slices:[{start:T0,end:T0+60*MINUTE,taskId:TASK_ID,fraction:1/3}]}];
    store=complete(store);
    expect(rewardBalance(store)).toBe(.8);
    store.sessionCorrections.push({id:"cut2",sessionId:"native",sessionStartedAt:T0,at:T0+210*MINUTE,kind:"work",slices:[{start:T0+60*MINUTE,end:T0+90*MINUTE,taskId:TASK_ID,fraction:1/3}]});
    store=reconcileRewards(store,T0+211*MINUTE);
    expect(rewardBalance(store)).toBe(.4);
    expect(dailySpecialUsage(store,behaviorDate(T0))).toBe(.4);
    expect(reconcileRewards(store,T0+212*MINUTE).economy!.reversals).toHaveLength(1);
    validateEconomy(store);
  });
  it("correction changing inaccurate Work to accurate cannot mint value", () => {
    let store=complete(work(fresh(),160));
    store.sessionCorrections=[{id:"cut",sessionId:"native",sessionStartedAt:T0,at:T0+210*MINUTE,kind:"work",slices:[{start:T0+120*MINUTE,end:T0+160*MINUTE,taskId:TASK_ID,fraction:1/3}]}];
    store=reconcileRewards(store,T0+211*MINUTE);
    expect(rewardBalance(store)).toBe(1.6);
    expect(store.economy!.grants[0].accuracy).toBe(false);
  });
  it("migration excludes old Work/completed tasks and does not invent historical continuity", () => {
    const old=productivity(); old.tasks.push({...old.tasks[0],id:"old",status:"completed"});
    let store=activateRewards(old,T0);
    store=work(store,60);
    expect(complete(store).economy!.grants[0].continuity).toBe(false);
    expect(rewardBalance(complete(store,undefined,0,"old"))).toBe(0);
    expect(rewardBasis(store,TASK_ID).work).toBe(60);
  });
  it("native Clear and weekend manual reset clear spendable rewards without resetting daily usage", () => {
    const store=complete(work(fresh(null),120));
    const cleared=clearManualWallet(store);
    expect(manualWalletBalance(cleared,0)).toBe(0);
    expect(dailySpecialUsage(cleared,behaviorDate(T0))).toBe(1.6);
    const saturday=new Date(2026,9,3,12).getTime();
    const reset=applyManualCommand(store,{id:"clear",entryId:"reset",action:"add",data:{kind:"wallet_reset",date:behaviorDate(saturday),note:"",balanceBefore:52}},saturday,40);
    expect(manualWalletBalance(reset,40)).toBe(0);
  });
  it("a full cap grants zero further special value, with no carry into the next local date", () => {
    let store=complete(work(fresh(null),375),T0+376*MINUTE);
    expect(rewardBalance(store)).toBe(5);
    const addTask=(id:string) => { store={...store,activeTaskId:id,tasks:[...store.tasks,{...store.tasks[0],id,status:"open",actualFocusMinutes:0}]}; };
    addTask("capped");store=complete(work(store,30,1/3,T0+380*MINUTE),T0+411*MINUTE,5,"capped");
    expect(store.economy!.grants[1]).toMatchObject({granted:0,capReduction:.4});
    const tomorrow=new Date(T0);tomorrow.setDate(tomorrow.getDate()+1);tomorrow.setHours(10,0,0,0);
    addTask("tomorrow");store=complete(work(store,30,1/3,tomorrow.getTime()),tomorrow.getTime()+31*MINUTE,5,"tomorrow");
    expect(store.economy!.grants[2].granted).toBe(.4);
    expect(dailySpecialUsage(store,behaviorDate(tomorrow.getTime()))).toBe(.4);
  });
  it("ratio changes after reload and check-ins after completion do not recalculate the old grant", () => {
    const store=complete(work(fresh(),120));const frozen=structuredClone(store.economy!.grants[0]);
    const reloaded=structuredClone(store);reloaded.checkInDates=[behaviorDate(T0)];reloaded.tasks[0].expectedEffort=1;
    expect(reconcileRewards(reloaded,T0+201*MINUTE).economy!.grants[0]).toEqual(frozen);
  });
  it("stale restore cannot reset a grant/cap, correction, committed estimate or continuity forfeit", () => {
    const old=work(fresh(),120);const rewarded=complete(old);
    expect(()=>assertRewardRestore(rewarded,old)).toThrow();
    const forfeited=switchTask(old,null,T0+121*MINUTE,false);
    expect(()=>assertRewardRestore(forfeited,old)).toThrow();
    expect(()=>assertRewardRestore(rewarded,structuredClone(rewarded))).not.toThrow();
    const cut={id:"cut",sessionId:"native",sessionStartedAt:T0,at:T0+211*MINUTE,kind:"work" as const,slices:[{start:T0,end:T0+60*MINUTE,taskId:TASK_ID,fraction:1/3}]};
    const corrected=reconcileRewards({...rewarded,sessionCorrections:[cut]},T0+212*MINUTE);
    expect(()=>assertRewardRestore(corrected,rewarded)).toThrow();
  });
  it("a migration during already-running Work rewards only post-feature milliseconds", () => {
    const store=productivity({openTaskStartedAt:T0-MINUTE});
    const activated=activateRewards(store,T0+MINUTE);
    const restarted=commitFocus(beginFocus(activated,T0-MINUTE,timer({mode:"working"})),T0+11*MINUTE);
    expect(rewardBasis(restarted,TASK_ID).work).toBe(10);
    expect(rewardBasis(restarted,TASK_ID).credit).toBeCloseTo(10/3,12);
    expect(restarted.tasks[0].actualFocusMinutes).toBe(19);
  });
});
