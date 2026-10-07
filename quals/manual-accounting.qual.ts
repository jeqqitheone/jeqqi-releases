import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { applyManualCommand, clearManualWallet, manualTotals, manualWalletBalance, manualWalletOffset, type ManualCommand, type ManualData } from "../src/frontend/utils/manual-accounting.ts";
import { actualFocusMinutes, loadProductivity, saveProductivity, STORAGE_KEY } from "../src/frontend/utils/productivity.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { behaviorDate, updateBehaviorDays } from "../src/frontend/utils/behavior-days.ts";
import { recordBehaviorBoundary, breakBalanceAt } from "../src/frontend/utils/behavior-session.ts";
import * as actions from "../src/frontend/utils/timer-actions.ts";
import { localAggregate, localSummary, localSessions } from "../src/frontend/utils/local-history.ts";
import { T0 as WEEKDAY_T0, MINUTE, productivity, timer, TASK_ID } from "./fixtures.ts";
// Reset accounting scenarios use an actual Saturday, without bypassing the calendar policy.
const T0 = WEEKDAY_T0 + 2 * 86400000;
beforeEach(() => vi.setSystemTime(T0));

const work = (patch: Partial<Extract<ManualData, { kind: "work" }>> = {}): ManualData => ({ kind: "work", date: "2026-10-03", minutes: 90, ratio: 3, taskId: TASK_ID, taskTitle: "Opus", note: "missed tracking", ...patch });
const rest = (minutes = 45): ManualData => ({ kind: "break", date: "2026-10-03", minutes, note: "missed break" });
const wallet = (delta: number): ManualData => ({ kind: "wallet_adjustment", date: "2026-10-03", delta, note: "correction" });
const add = (data = work(), entryId = "entry"): ManualCommand => ({ action: "add", id: `add:${entryId}`, entryId, data });
const edit = (data: ManualData, revision = 0, entryId = "entry"): ManualCommand => ({ action: "edit", id: `edit:${entryId}:${revision}`, entryId, revision, data });
const remove = (revision = 0, id = "delete", entryId = "entry"): ManualCommand => ({ action: "delete", id, entryId, revision });
const apply = (data = work()) => applyManualCommand(productivity(), add(data), T0);
const summary = (store = apply(), start: number | null = null, end = T0) => buildAnalyticsSummary(store, start, end);
afterEach(() => vi.unstubAllEnvs());

test("A/C/Z: 90m Work at 3:1 projects Focus/task/wallet exactly once, including duplicate confirmation", () => {
  const first = apply(); const repeated = applyManualCommand(first, add(), T0);
  expect(repeated).toBe(first);
  expect(manualTotals(first)).toMatchObject({ focusMinutes: 90, breakMinutes: 0, earnedBreakMinutes: 30 });
  expect(manualWalletOffset(first)).toBe(30);
  expect(actualFocusMinutes(first, TASK_ID)).toBe(97);
  expect(first.tasks[0].actualFocusMinutes).toBe(7);
  expect(summary(first).focus).toMatchObject({ totalMinutes: 90, sessionCount: 0, activeDays: 1 });
  expect(first.segments).toEqual([]);
});

test.each(["2026-09-30", "2026-10-03", "2026-10-07", "2026-12-31"])("B: local day/week/month/year range inclusion for %s", date => {
  const store = apply(work({ date }));
  const end = new Date(2026, 11, 31, 23, 59).getTime();
  const begins = [new Date(`${date}T00:00:00`).getTime(), new Date(2026, 8, 28).getTime(), new Date(2026, 9, 3).getTime(), new Date(2026, 0, 1).getTime(), null];
  for (const start of begins) {
    expect(summary(store, start, end).focus.totalMinutes).toBe(start === null || date >= behaviorDate(start) ? 90 : 0);
  }
  expect(summary(store, new Date(`${date}T00:00:00`).getTime(), new Date(`${date}T23:59:59`).getTime()).focus.totalMinutes).toBe(90);
});

test("D/E/F/H: No task, goal and active-day Focus without check-in or observed sessions", () => {
  const store = apply(work({ taskId: null, taskTitle: null, minutes: 120 }));
  expect(manualTotals(store, "2026-10-03", "2026-10-03").focusMinutes).toBe(store.dailyGoalMinutes);
  expect(summary(store).focus.activeDays).toBe(1);
  expect(actualFocusMinutes(store, TASK_ID)).toBe(7);
  expect(store.checkInDates).toEqual([]);
  expect(store.timelineEvents).toEqual([]);
  expect(store.sessionHistory ?? []).toEqual([]);
  expect(summary(store).tasks[0]).toMatchObject({ taskId: null, minutes: 120, sessions: 0 });
});

test("G/U: manual-only records never start Behavior Days or organic debt episodes", () => {
  let store = apply();
  for (const [index, data] of [rest(), wallet(-500), { kind: "wallet_reset", date: "2026-10-03", balanceBefore: -515, note: "reset" } as ManualData].entries()) {
    store = applyManualCommand(store, add(data, String(index)), T0);
  }
  expect(updateBehaviorDays(store, timer(), T0).behaviorDays ?? []).toEqual([]);
  const stats = summary(store);
  expect(stats.debt).toMatchObject({ episodeCount: 0, repaidEpisodeCount: 0, debtRepaidMinutes: 0 });
  expect(store.timelineEvents).toEqual([]);
});

test("G: existing native Behavior Score and every component ignore all manual corrections", () => {
  const base = timer(); const running = actions.startWork(base).newState;
  const started = recordBehaviorBoundary(productivity(), base, "start", T0);
  const at = T0 + 60 * MINUTE;
  const stopped = actions.startOffDuty(running, at).newState;
  const native = updateBehaviorDays(recordBehaviorBoundary(started, running, "stop", at), stopped, at);
  let corrected = native;
  for (const [index, data] of [work(), rest(), wallet(-200), { kind: "wallet_reset", date: "2026-10-03", balanceBefore: -195, note: "reset" } as ManualData].entries()) {
    corrected = applyManualCommand(corrected, add(data, String(index)), at);
    expect(updateBehaviorDays(corrected, stopped, at).behaviorDays).toEqual(native.behaviorDays);
    expect(corrected.timelineEvents).toEqual(native.timelineEvents);
  }
  expect(native.behaviorDays?.[0].behaviorScore?.metrics.focusMinutes).toBe(60);
});

test("I/J/K: edit applies net deltas and deletion reverses only manual contributions once", () => {
  const first = apply();
  const changed = applyManualCommand(first, edit(work({ minutes: 60 })), T0 + MINUTE);
  expect(manualWalletOffset(changed) - manualWalletOffset(first)).toBe(-10);
  expect(actualFocusMinutes(changed, TASK_ID) - actualFocusMinutes(first, TASK_ID)).toBe(-30);
  expect(changed.manualEntries).toHaveLength(1);
  expect(applyManualCommand(changed, edit(work({ minutes: 60 })), T0 + 2 * MINUTE)).toBe(changed);
  const nativeLater = { ...changed, tasks: changed.tasks.map(task => ({ ...task, actualFocusMinutes: task.actualFocusMinutes + 20 })) };
  const deleted = applyManualCommand(nativeLater, remove(1), T0 + 3 * MINUTE);
  expect(manualTotals(deleted).focusMinutes).toBe(0);
  expect(manualWalletOffset(deleted)).toBe(0);
  expect(actualFocusMinutes(deleted, TASK_ID)).toBe(27);
  expect(applyManualCommand(deleted, remove(1), T0 + 4 * MINUTE)).toBe(deleted);
  expect(applyManualCommand(deleted, remove(2, "another-delete"), T0 + 5 * MINUTE)).toBe(deleted);
  expect(applyManualCommand(deleted, add(), T0 + 6 * MINUTE)).toBe(deleted);
});

test("edit can change task/date/ratio without duplicate accounting or stealing native Focus", () => {
  const first = apply();
  const changed = applyManualCommand(first, edit(work({ minutes: 60, ratio: 2, date: "2026-09-30", taskId: null, taskTitle: null })), T0);
  expect(actualFocusMinutes(changed, TASK_ID)).toBe(7);
  expect(manualTotals(changed, "2026-10-03").focusMinutes).toBe(0);
  expect(manualTotals(changed, "2026-09-30", "2026-09-30").focusMinutes).toBe(60);
  expect(manualWalletOffset(changed)).toBe(30);
});

test("stale edit fails loudly and cannot replace a newer correction", () => {
  const changed = applyManualCommand(apply(), edit(work({ minutes: 60 })), T0);
  expect(() => applyManualCommand(changed, { ...edit(work({ minutes: 45 })), id: "stale-edit" }, T0)).toThrow();
  expect(manualTotals(changed).focusMinutes).toBe(60);
});

test("L/M/N/O/P: missed Break records quantity once, permits debt, edits/deletes by net delta", () => {
  const first = apply(rest());
  expect(manualWalletOffset(first)).toBe(-45);
  expect(summary(first).tracked.breakMinutes).toBe(45);
  expect(manualTotals(first)).toMatchObject({ focusMinutes: 0, breakMinutes: 45 });
  expect(actualFocusMinutes(first, TASK_ID)).toBe(7);
  expect(summary(first).focus.sessionCount).toBe(0);
  const changed = applyManualCommand(first, edit(rest(30)), T0);
  expect(manualWalletOffset(changed) - manualWalletOffset(first)).toBe(15);
  expect(manualTotals(changed).breakMinutes).toBe(30);
  const deleted = applyManualCommand(changed, remove(1), T0);
  expect(manualWalletOffset(deleted)).toBe(0);
  expect(manualTotals(deleted).breakMinutes).toBe(0);
  expect(applyManualCommand(first, add(rest()), T0)).toBe(first);
  expect(first.timelineEvents).toEqual([]);
});

test.each([15, -15])("Q/R/U: wallet adjustment %i only changes wallet, never native activity", delta => {
  const store = apply(wallet(delta));
  expect(manualWalletOffset(store)).toBe(delta);
  expect(manualTotals(store)).toMatchObject({ focusMinutes: 0, breakMinutes: 0, earnedBreakMinutes: 0 });
  expect(actualFocusMinutes(store, TASK_ID)).toBe(7);
  expect(store.timelineEvents).toEqual([]);
  expect(summary(store).debt.episodeCount).toBe(0);
});

test.each([47, -18])("S/T: wallet reset at %i reaches zero and can be reversed without touching later native balance", balanceBefore => {
  const state = timer({ savedBreakMinutes: balanceBefore });
  const store = apply({ kind: "wallet_reset", date: "2026-10-03", balanceBefore, note: "reset" });
  expect(breakBalanceAt(state, T0) + manualWalletOffset(store)).toBe(0);
  const deleted = applyManualCommand(store, remove(), T0);
  expect(balanceBefore + 10 + manualWalletOffset(deleted)).toBe(balanceBefore + 10);
  expect(manualTotals(store)).toMatchObject({ focusMinutes: 0, breakMinutes: 0 });
});

test("fractional wallet resets are exactly zero, including after Reset Session and earlier resets", () => {
  let store = apply(work({ minutes: 112 }));
  store = clearManualWallet(store);
  expect(manualWalletBalance(store, 0)).toBe(0);
  const native = 1 / 123.4;
  for (let index = 0; index < 5; index++) {
    store = applyManualCommand(store, add(wallet(7 - index / 3), `delta:${index}`), T0);
    const balanceBefore = manualWalletBalance(store, native);
    store = applyManualCommand(store, add({ kind: "wallet_reset", date: "2026-10-03", balanceBefore, note: "exact reset" }, `reset:${index}`), T0, native);
    expect(manualWalletBalance(store, native)).toBe(0);
  }
  store = clearManualWallet(store);
  expect(manualWalletBalance(store, 0)).toBe(0);
  expect(manualWalletBalance(store, 10)).toBeCloseTo(10, 10);
});

test("editing/deleting pre-clear entries preserves ledger order and leaves discarded wallet contributions excluded", () => {
  let store = clearManualWallet(apply());
  store = applyManualCommand(store, add(wallet(5), "later"), T0);
  const order = store.manualEntries!.map(entry => entry.id);
  store = applyManualCommand(store, edit(work({ minutes: 60 })), T0);
  expect(store.manualEntries!.map(entry => entry.id)).toEqual(order);
  expect(manualWalletBalance(store, 10)).toBe(15);
  store = applyManualCommand(store, remove(1), T0);
  expect(manualWalletBalance(store, 10)).toBe(15);
});

test.each([null, "bad", {}, { through: -1, balance: 0 }, { through: 2, balance: 0 }, { through: 0.5, balance: 0 }, { through: 1, balance: "0" }, { through: 1, balance: 0, extra: true }])("malformed wallet clear boundary %j rejects before writes", clear => {
  saveProductivity(apply()); const backup = createFullBackup(timer()); backup.productivity.manualWalletCleared = clear;
  const writes = vi.spyOn(localStorage, "setItem");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(writes).not.toHaveBeenCalled();
});

test("null manual ledger is malformed, rather than an absent legacy ledger", () => {
  const backup = { version: 1, productivity: { ...productivity(), manualEntries: null } };
  const writes = vi.spyOn(localStorage, "setItem");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(writes).not.toHaveBeenCalled();
});

test("V/W: every entry kind, edits and deletion markers persist and survive full backup/restore", () => {
  let store = apply();
  for (const [index, data] of [rest(), wallet(7), { kind: "wallet_reset", date: "2026-10-03", balanceBefore: -8, note: "cleared debt" } as ManualData].entries()) store = applyManualCommand(store, add(data, String(index)), T0);
  store = applyManualCommand(store, edit(work({ minutes: 60 })), T0 + MINUTE);
  store = applyManualCommand(store, remove(0, "delete-break", "0"), T0 + 2 * MINUTE);
  saveProductivity(store);
  expect(loadProductivity().manualEntries).toEqual(store.manualEntries);
  const backup = createFullBackup(timer()); localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  expect(loadProductivity().manualEntries).toEqual(store.manualEntries);
  expect(manualTotals(loadProductivity())).toEqual(manualTotals(store));
  expect(manualWalletOffset(loadProductivity())).toBe(manualWalletOffset(store));
  expect(actualFocusMinutes(loadProductivity(), TASK_ID)).toBe(67);
});

test("X: older backups with no manual fields restore normally", () => {
  saveProductivity(productivity()); const backup = createFullBackup(timer());
  delete backup.productivity.manualEntries; delete backup.productivity.manualWalletCleared;
  restoreFullBackup(JSON.stringify(backup));
  expect(manualWalletOffset(loadProductivity())).toBe(0);
  expect(manualTotals(loadProductivity()).focusMinutes).toBe(0);
});

test.each([
  { minutes: -1 }, { minutes: 0 }, { minutes: "90" }, { ratio: 0 }, { date: "2026-02-30" },
  { date: "2026-10-01T00:00:00Z" }, { source: "native" }, { version: 2 }, { revision: -1 },
  { taskId: 9 }, { note: null }, { createdAt: "bad" }, { deleted: "false" }, { operationIds: [] },
  { kind: "unknown" }, { extra: 1 },
])("Y: malformed manual entry %j is rejected before any backup writes", patch => {
  saveProductivity(apply()); const backup = createFullBackup(timer());
  const before = Array.from({ length: localStorage.length }, (_, index) => [localStorage.key(index), localStorage.getItem(localStorage.key(index)!)]);
  Object.assign((backup.productivity.manualEntries as object[])[0], patch);
  const writes = vi.spyOn(localStorage, "setItem"); const removes = vi.spyOn(localStorage, "removeItem");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(writes).not.toHaveBeenCalled(); expect(removes).not.toHaveBeenCalled();
  expect(Array.from({ length: localStorage.length }, (_, index) => [localStorage.key(index), localStorage.getItem(localStorage.key(index)!)] )).toEqual(before);
});

test("Y: duplicate IDs and nonfinite wallet data are rejected on restore and corrupt reload fails loudly", () => {
  saveProductivity(apply()); const backup = createFullBackup(timer());
  const entries = backup.productivity.manualEntries as object[]; entries.push(entries[0]);
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow(); entries.pop();
  backup.productivity.manualWalletCleared = "bad";
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...productivity(), manualEntries: [{ nonsense: true }] }));
  expect(() => loadProductivity()).toThrow();
});

test.each(["America/New_York", "Pacific/Auckland"])("AA: date-only Focus stays local near UTC boundaries in %s", zone => {
  vi.stubEnv("TZ", zone);
  const now = new Date(2026, 9, 3, zone === "America/New_York" ? 23 : 1).getTime();
  const store = apply(work());
  expect(new Date(now).toISOString().slice(0, 10)).not.toBe("2026-10-03");
  expect(summary(store, new Date(2026, 9, 3).getTime(), now).focus.totalMinutes).toBe(90);
  expect(summary(store, new Date(2026, 9, 4).getTime(), now + 1440 * MINUTE).focus.totalMinutes).toBe(0);
});

test("AB: native Work/Break/Away/Off Duty transitions and totals are identical with manual corrections", () => {
  const store = apply(); let state = timer();
  const wallet = (balance: number) => manualWalletBalance(store, balance);
  const steps = [
    [actions.startWork, "working", 0, 0, 0],
    [(value: typeof state) => actions.takeBreak(value, wallet), "breaking", 30, 0, 10],
    [(value: typeof state) => actions.resumeWork(value, wallet), "working", 30, 30, -20],
    [actions.pauseWork, "paused", 60, 30, -10],
    [actions.resumePausedWork, "working", 60, 30, -10],
    [actions.startOffDuty, "off_duty", 90, 30, 0],
    [actions.resumeOffDuty, "working", 0, 0, 0],
  ] as const;
  for (const [index, [action, mode, totalWorkTime, totalBreakTime, savedBreakMinutes]] of steps.entries()) {
    vi.setSystemTime(T0 + index * 30 * MINUTE);
    state = action(state).newState;
    expect(state).toMatchObject({ mode, totalWorkTime, totalBreakTime, savedBreakMinutes });
    expect(wallet(breakBalanceAt(state, Date.now()))).toBe(savedBreakMinutes + 30);
    expect(manualWalletOffset(store)).toBe(30);
  }
  expect(state.totalWorkTime).toBe(0); expect(state.totalBreakTime).toBe(0);
});

test("AC: imported segment-only Focus stays readable and unscoreable alongside manual Focus", () => {
  const imported = productivity({ segments: [{ taskId: null, startedAt: new Date(T0 - 60 * MINUTE).toISOString(), endedAt: new Date(T0).toISOString() }] });
  const store = applyManualCommand(imported, add(), T0);
  expect(summary(store).focus).toMatchObject({ totalMinutes: 150, sessionCount: 1 });
  expect(updateBehaviorDays(store, timer(), T0).behaviorDays ?? []).toEqual([]);
  expect(store.segments).toEqual(imported.segments);
});

test("history summaries include manual quantities with zero additional observed sessions or average duration", () => {
  let store = apply(); store = applyManualCommand(store, add(rest(), "rest"), T0); saveProductivity(store);
  expect(localAggregate()).toMatchObject({ totalWorkTime: 90, totalBreakTime: 45, totalSessions: 0, avgSessionLength: 0 });
  expect(localSummary("daily")).toEqual([{ period: "2026-10-03", totalWorkTime: 90, totalBreakTime: 45, sessionCount: 0 }]);
  expect(localSummary("weekly")[0]).toMatchObject({ totalWorkTime: 90, totalBreakTime: 45, sessionCount: 0 });
  expect(localSessions()).toEqual([]);
});

test.each(["America/New_York", "Pacific/Auckland"])("daily history attributes manual quantities by the entered local date in %s", zone => {
  vi.stubEnv("TZ", zone); saveProductivity(apply(work({ date: "2026-10-03" })));
  expect(localSummary("daily")[0].period).toBe("2026-10-03");
});
