import { expect, test } from "vitest";
import { T0, MINUTE, productivity, timer } from "./fixtures.ts";
import { createTask, beginFocus, commitFocus, saveProductivity, loadProductivity } from "../src/frontend/utils/productivity.ts";
import { activateRewards, grantReward, rewardBalance, effortRate, previewReward, reconcileRewards } from "../src/frontend/utils/rewards.ts";
import { migrateTaskEffort } from "../src/frontend/utils/task-effort.ts";

test.each([[1,0],[3,0],[4,.025],[5,.025],[6,.05],[7,.05],[8,.075],[9,.075],[10,.1]])("original effort %s selects rate %s", (value, rate) => {
  expect(effortRate(value)).toBe(rate);
});
function completed(effort = 8, minutes = 60) {
  const task = createTask("Opus", "Work", minutes, { expectedEffort: effort as 8 });
  let store = activateRewards(productivity({ tasks: [task], activeTaskId: task.id }), T0);
  store = commitFocus(beginFocus(store, T0, timer({ mode: "working", breakFraction: 1/3 })), T0 + minutes * MINUTE);
  store.tasks[0] = { ...store.tasks[0], expectedEffort: 2, status: "completed" };
  return grantReward(store, task.id, T0 + minutes * MINUTE, 0);
}
test("creation effort remains authoritative after editing and reload", () => {
  const store = completed();
  expect(store.tasks[0]).toMatchObject({ originalExpectedEffort: 8, expectedEffort: 2 });
  expect(store.economy!.grants[0]).toMatchObject({ originalExpectedEffort: 8, effortRate: .075, effortBonus: 1.5 });
  saveProductivity(store);
  expect(loadProductivity().tasks[0].originalExpectedEffort).toBe(8);
});
test("migration marks old effort unavailable and never invents effort rewards", () => {
  const legacy = migrateTaskEffort(productivity());
  expect(legacy.tasks[0].originalExpectedEffort).toBeNull();
});
test("effort stays below the same ten-minute eligibility floor", () => {
  expect(completed(10,9).economy!.grants[0].effortBonus).toBe(0);
});
test("maximum expanded pool is fifty percent, streak and cap use the same pool", () => {
  expect(previewReward({ work:60, credit:20, originalExpectedEffort:10, currentExpectedEffort:1, completionEligible:true, accuracy:true, continuity:true, streak:21, used:0 })).toMatchObject({ effortBonus:2, calculated:12, granted:12 });
  expect(previewReward({ work:60, credit:20, originalExpectedEffort:8, currentExpectedEffort:10, completionEligible:true, accuracy:true, continuity:true, streak:60, used:29 })).toMatchObject({ granted:1 });
});
test("effort is once-only and historical removal reverses it without minting", () => {
  const store = completed(); const grant = store.economy!.grants[0];
  expect(grantReward(structuredClone(store), grant.taskId, T0+70*MINUTE,0).economy!.grants).toHaveLength(1);
  store.sessionCorrections = [{ id:"cut", sessionId:"native", sessionStartedAt:T0, at:T0+70*MINUTE, kind:"work", slices:[{ start:T0+30*MINUTE,end:T0+60*MINUTE,taskId:grant.taskId,fraction:1/3 }] }];
  const next = reconcileRewards(store,T0+70*MINUTE);
  expect(rewardBalance(next)).toBeLessThan(rewardBalance(store));
  expect(next.economy!.grants[0].originalExpectedEffort).toBe(8);
  expect(next.economy!.reversals).toHaveLength(1);
});

test("editing upward cannot increase the original tier, and preview has no storage effects", () => {
  const store = completed(4); expect(store.economy!.grants[0].effortBonus).toBe(.5);
  const a = previewReward({ work:60,credit:20,originalExpectedEffort:4,currentExpectedEffort:10,completionEligible:true,accuracy:true,continuity:true,streak:0,used:0 });
  const b = previewReward({ work:60,credit:20,originalExpectedEffort:4,currentExpectedEffort:1,completionEligible:true,accuracy:true,continuity:true,streak:0,used:0 });
  expect(a).toEqual(b);
  expect(previewReward({work:60,credit:20,originalExpectedEffort:10,currentExpectedEffort:10,completionEligible:false,accuracy:true,continuity:true,streak:60,used:0}).granted).toBe(0);
});
test("unsupported old task and manual/imported Work carry no effort reward", () => {
  const store=completed(); const grant=store.economy!.grants[0]; store.economy!.grants=[];
  delete store.tasks[0].originalExpectedEffort;
  expect(grantReward(store,grant.taskId,T0+60*MINUTE,0).economy!.grants[0].effortBonus).toBe(0);
  store.tasks[0].originalExpectedEffort=8; store.economy!.grants=[];
  store.segments=store.segments.map(segment=>({...segment,earning:undefined}));
  expect(grantReward(store,grant.taskId,T0+60*MINUTE,0).economy!.grants[0].effortBonus).toBe(0);
});
test("legacy grants never gain effort entitlement through reload or correction", () => {
  const store=completed(); const grant=store.economy!.grants[0];
  delete grant.originalExpectedEffort; delete grant.effortRate; delete grant.effortBonus;
  const next=reconcileRewards(store,T0+70*MINUTE);
  expect(rewardBalance(next)).toBeLessThan(rewardBalance(store));
  saveProductivity(next); expect(loadProductivity().economy!.grants[0].originalExpectedEffort).toBeUndefined();
});

test("backup preserves original effort, rejects rewritten provenance, and ratio changes preserve credit basis",async()=>{
  const {createFullBackup,restoreFullBackup}=await import("../src/frontend/utils/data-backup.ts");
  const store=completed();saveProductivity(store);const backup=createFullBackup();
  restoreFullBackup(JSON.stringify(backup));expect(loadProductivity().tasks[0]).toMatchObject({originalExpectedEffort:8,expectedEffort:2});
  const tampered=structuredClone(backup);(tampered.productivity.tasks as typeof store.tasks)[0].originalExpectedEffort=10;
  expect(()=>restoreFullBackup(JSON.stringify(tampered))).toThrow();
  expect(loadProductivity().economy!.grants[0]).toMatchObject({credit:20,effortBonus:1.5});
  const removed=structuredClone(store);removed.tasks[0].status="open";removed.tasks[0].expectedEffort=10;
  expect(grantReward({...removed,tasks:removed.tasks.map(task=>({...task,status:"completed" as const}))},store.tasks[0].id,T0+80*MINUTE,0).economy!.grants).toHaveLength(1);
});
test("truly missing creation provenance migrates to null without adopting displayed effort",()=>{
  const old=productivity();delete old.tasks[0].originalExpectedEffort;old.tasks[0].expectedEffort=10;
  expect(migrateTaskEffort(old).tasks[0].originalExpectedEffort).toBeNull();
});
