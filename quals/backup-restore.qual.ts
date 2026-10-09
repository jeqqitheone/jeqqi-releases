import { activateRewards } from "../src/frontend/utils/rewards.ts";
﻿import { describe, expect, test, vi } from "vitest";
import { createFullBackup, exportFullBackup, restoreFullBackup, wipeAllData } from "../src/frontend/utils/data-management.ts";
import { loadLocalTimerState } from "../src/frontend/utils/local-startup.ts";
import { loadProductivity } from "../src/frontend/utils/productivity.ts";
import { T0, productivity, timer } from "./fixtures.ts";

const iso = new Date(T0).toISOString();
const state = timer({ mode: "off_duty", savedBreakMinutes: -7, totalWorkTime: 12, totalBreakTime: 11, sessionStartedAt: T0 });
const store = { ...productivity(), appearance: "dark", checkInDates: ["2026-10-01"], checkpointMinutes: [15, 42], futureField: { kept: true },
  tasks: productivity().tasks.map(task => ({ ...task, dueDate: "2026-10-03", dueTime: "16:30", completedAt: iso, status: "completed", subtasks: [{ id: "sub-1", title: "Pars", completed: true, order: 0 }] })),
  segments: [{ taskId: "task-1", startedAt: iso, endedAt: iso, focusRating: 4, tags: ["focus"] }],
  timelineEvents: [{ id: "event-1", type: "away_started", timestamp: iso, metadata: { reason: "Food", future: { kept: true } } }],
  timerEvents: [{ id: "timer-1", eventType: "break_started", timestamp: T0, metadata: { future: true } }],
  sessionHistory: [{ id: "session-1", intent: null, workTime: 12, breakTime: 11, awayTime: 6, startedAt: iso, endedAt: iso }],
};
const records: Record<string, string> = {
  "jeqqi.timerState": JSON.stringify(state), "jeqqi.timerStateVersion": "7", "thirdtimer_productivity_v1": JSON.stringify(store),
  "jeqqi.preferences": JSON.stringify({ focus_mode_config: "sections:\n  stats: true\n", futurePreference: "kept", beeminder_token: "SECRET" }),
  "jeqqi.onboarding": JSON.stringify({ started_timer: { completedAt: iso, tipDismissed: true } }),
  "thirdtimer_local_profile_v1": JSON.stringify({ id: "local-1", displayName: "Nomen", createdAt: iso }),
  "thirdtimer_notification_preferences_v1": JSON.stringify({ focusCheckpoint: false }), "thirdtimer_help_seen": "1",
  notifications_enabled: "true", notification_threshold_hours: "2", tagtime_enabled: "true", tagtime_gap: "2700",
  focus_mode_enabled: "false", focus_mode_config: "sections:\n  stats: true\n", timer_display_name: "Nomen",
};
function seed() { for (const [key, value] of Object.entries(records)) localStorage.setItem(key, value); }
function snapshot() { return Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).sort().map(key => [key, localStorage.getItem(key)])); }

describe("Full local backup and restore", () => {
  test("exports complete current state without auth/integration secrets or unrelated cache", () => {
    seed(); for (const key of ["timer_owner_token", "beeminder_token", "toggl_api_token", "admin_token", "unrelated_cache"]) localStorage.setItem(key, "SECRET");
    const backup = createFullBackup();
    expect(backup.productivity).toEqual(store); expect(backup.timerState).toEqual(state);
    for (const [key, value] of Object.entries(records).filter(([key]) => !["jeqqi.timerState", "thirdtimer_productivity_v1", "jeqqi.preferences"].includes(key))) expect(backup.localStorage[key]).toEqual(value);
    expect(JSON.parse(backup.localStorage["jeqqi.preferences"]!)).toEqual({ focus_mode_config: "sections:\n  stats: true\n", futurePreference: "kept" });
    expect(JSON.stringify(backup)).not.toContain("SECRET");
  });
  test("download uses the complete backup and a live timer snapshot rather than a stale debounced save", async () => {
    seed(); const blobs: Blob[] = [];const click = vi.fn();
    vi.spyOn(URL, "createObjectURL").mockImplementation(blob => { blobs.push(blob as Blob); return "blob:qual"; });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.stubGlobal("document", { createElement: () => ({ click, href: "", download: "" }) });
    await exportFullBackup({ ...state, savedBreakMinutes: -9 });
    const backup = JSON.parse(await blobs[0].text());expect(backup.timerState.savedBreakMinutes).toBe(-9);expect(backup.localStorage["jeqqi.onboarding"]).toEqual(records["jeqqi.onboarding"]);expect(click).toHaveBeenCalledOnce();
  });
  test("wipe resets local data, including actual notification/focus keys and optional records", async () => {
    seed();localStorage.setItem("timer_owner_token", "SECRET"); await wipeAllData({ keepAppearance: false });
    expect(await loadLocalTimerState()).toEqual(timer());expect(loadProductivity().tasks).toEqual([]);expect(loadProductivity().appearance).toBe("system");
    for (const key of Object.keys(records).filter(key => key !== "thirdtimer_productivity_v1")) expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem("timer_owner_token")).toBeNull();expect(loadProductivity().timerEvents ?? []).toEqual([]);expect(loadProductivity().sessionHistory ?? []).toEqual([]);
  });
  test("wipe can preserve only appearance", async () => { seed(); await wipeAllData({ keepAppearance: true });expect(loadProductivity().appearance).toBe("dark");expect(loadProductivity().tasks).toEqual([]); });
  test("full export restores onto a clean local profile with original debt and all records", async () => {
    seed(); const backup = JSON.stringify(createFullBackup());await wipeAllData({ keepAppearance: false });restoreFullBackup(backup);
    expect(await loadLocalTimerState()).toEqual(state);expect(loadProductivity()).toEqual(activateRewards(store, Date.now()));
    for (const [key, value] of Object.entries(records).filter(([key]) => key !== "jeqqi.preferences")) expect(localStorage.getItem(key)).toEqual(value);
    expect(JSON.parse(localStorage.getItem("jeqqi.preferences")!)).toEqual({ focus_mode_config: "sections:\n  stats: true\n", futurePreference: "kept" });
  });
  test("restore replaces history instead of merging it with the destination", () => {
    seed();const backup=JSON.stringify(createFullBackup());localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify({ ...store, timerEvents: [...store.timerEvents,{ eventType:"work_started",timestamp:T0+1 }], futureField:{ kept:false } }));restoreFullBackup(backup);expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!)).toEqual(store);
  });
  test("older exports without new optional collections/settings remain compatible", async () => {
    const old=productivity() as Record<string,unknown>;delete old.timelineEvents;delete old.checkpointMinutes;delete old.pendingCategoryMigrationIds;
    restoreFullBackup(JSON.stringify({ productivity:old,timerState:state }));expect(await loadLocalTimerState()).toEqual(state);expect(loadProductivity().tasks).toEqual(productivity().tasks);expect(loadProductivity().timelineEvents).toEqual([]);expect(loadProductivity().timerEvents ?? []).toEqual([]);
  });
  test("old productivity-only exports preserve an existing timer and load onto an empty profile", async () => {
    seed(); restoreFullBackup(JSON.stringify(productivity()));expect(await loadLocalTimerState()).toEqual(state);localStorage.clear();restoreFullBackup(JSON.stringify(productivity()));expect(await loadLocalTimerState()).toEqual(timer());
  });
  test("a clean backup clears destination keys absent from its source", () => {
    const backup=JSON.stringify(createFullBackup());seed();restoreFullBackup(backup);expect(localStorage.getItem("jeqqi.timerState")).toBeNull();expect(localStorage.getItem("jeqqi.preferences")).toBeNull();expect(loadProductivity().tasks).toEqual([]);
  });
  test("unknown optional record fields survive subsequent app saves", async () => {
    seed();restoreFullBackup(JSON.stringify(createFullBackup()));const {saveProductivity}=await import("../src/frontend/utils/productivity.ts");saveProductivity(loadProductivity());expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).futureField).toEqual({kept:true});
  });
  test.each([
    "{", "null", "[]", "{}", JSON.stringify({productivity:{tasks:[],segments:"bad",dailyGoalMinutes:120}}),
    JSON.stringify({productivity:{...store,tasks:[{...store.tasks[0],actualFocusMinutes:"bad"}]},timerState:state}),
    JSON.stringify({productivity:{...store,segments:[{taskId:null,startedAt:"bad",endedAt:iso}]},timerState:state}),
    JSON.stringify({productivity:{...store,timerEvents:[{eventType:"break_started",timestamp:"bad"}]},timerState:state}),
    JSON.stringify({productivity:{...store,sessionHistory:[{...store.sessionHistory[0],breakTime:"bad"}]},timerState:state}),
    JSON.stringify({productivity:store,timerState:{...state,savedBreakMinutes:"bad"}}),
    JSON.stringify({productivity:store,timerState:{...state,mode:"working",workStartTime:null}}),
    JSON.stringify({productivity:store,timerState:{...state,mode:["working"]}}),
    JSON.stringify({productivity:store,timerState:{...state,sessionStartedAt:1e100}}),
    JSON.stringify({productivity:{...store,appearance:["dark"]},timerState:state}),
    JSON.stringify({productivity:{...store,tasks:[{...store.tasks[0],status:["completed"]}]},timerState:state}),
    JSON.stringify({productivity:store,timerState:state,version:999,localStorage:{}}),
    JSON.stringify({productivity:{...store,timerEvents:null},timerState:state}),
    JSON.stringify({productivity:{...store,timerEvents:[{eventType:"work_started",timestamp:1e100}]},timerState:state}),
    JSON.stringify({productivity:{...store,sessionHistory:null},timerState:state}),
    JSON.stringify({productivity:store,timerState:state,version:1,localStorage:{"thirdtimer_notification_preferences_v1":JSON.stringify({focusCheckpoint:"yes"})}}),
    JSON.stringify({productivity:store,timerState:state,version:1,localStorage:{"thirdtimer_local_profile_v1":JSON.stringify({id:"local",createdAt:"bad"})}}),
    JSON.stringify({productivity:store,timerState:state,version:1,localStorage:{"jeqqi.preferences":"{"}}),
    JSON.stringify({productivity:store,timerState:state,version:1,localStorage:{notifications_enabled:"maybe"}}),
    JSON.stringify({productivity:store,timerState:state,version:1,localStorage:{"jeqqi.onboarding":JSON.stringify({started_timer:{completedAt:iso,tipDismissed:"bad"}})}}),
    JSON.stringify({productivity:store,timerState:state,version:1,localStorage:{timer_owner_token:"SECRET"}}),
  ])("malformed backup %#: rejects before changing current data", raw => { expect(restoreFullBackup).toBeTypeOf("function");seed();const before=snapshot();expect(()=>restoreFullBackup(raw)).toThrow();expect(snapshot()).toEqual(before); });
  test("a storage write failure rolls back already applied changes", () => {
    seed();const backup=JSON.stringify(createFullBackup());localStorage.setItem("jeqqi.timerState",JSON.stringify({...state,savedBreakMinutes:20}));localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify(productivity()));const before=snapshot();
    const original=localStorage.setItem.bind(localStorage);let calls=0;vi.spyOn(localStorage,"setItem").mockImplementation((key,value)=>{calls++;if(calls===2)throw new Error("Quota");original(key,value);});
    expect(()=>restoreFullBackup(backup)).toThrow("Quota");expect(snapshot()).toEqual(before);
  });
  test("corrupt persisted state fails export instead of silently losing records", () => { seed();localStorage.setItem("thirdtimer_productivity_v1","{");expect(()=>createFullBackup()).toThrow(); });
  test.each([
    {mode:"working",workStartTime:T0-9*60000,savedBreakMinutes:-7},
    {mode:"breaking",breakStartTime:T0-5*60000,savedBreakMinutes:4},
    {mode:"paused",savedBreakMinutes:-3},
  ] as const)("active timestamp state survives round-trip: $mode", async overrides => {
    seed();const active=timer(overrides);localStorage.setItem("jeqqi.timerState",JSON.stringify(active));const backup=JSON.stringify(createFullBackup());localStorage.clear();restoreFullBackup(backup);
    vi.resetModules();const {loadLocalTimerState:reconstructed}=await import("../src/frontend/utils/local-startup.ts");expect(await reconstructed()).toEqual(active);
  });
});
