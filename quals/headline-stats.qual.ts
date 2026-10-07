import { expect, test, vi } from "vitest";
import { headlineStats } from "../src/frontend/utils/headline-stats.ts";
import { localSessions, persistSession } from "../src/frontend/utils/local-history.ts";
import { saveProductivity, beginFocus, commitFocus } from "../src/frontend/utils/productivity.ts";
import { applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import * as actions from "../src/frontend/utils/timer-actions.ts";
import { T0, MINUTE, productivity, timer } from "./fixtures.ts";

test("session totals preserve committed and live timer values across modes", () => {
  for (const mode of ["working", "breaking", "paused", "off_duty"] as const) {
    const state = timer({ mode, sessionStartedAt: T0 - 1440 * MINUTE,
      workStartTime: T0 - 5 * MINUTE, breakStartTime: T0 - 3 * MINUTE,
      totalWorkTime: 60, totalBreakTime: 10 });
    const result = headlineStats(state, productivity(), [], T0);
    expect(result.session.workTime).toBe(mode === "working" ? 65 : 60);
    expect(result.session.breakTime).toBe(mode === "breaking" ? 13 : 10);
    expect(result.elapsed).toBe(1440);
    expect(result.accounted).toBe(result.session.workTime + result.session.breakTime);
  }
});

test("live session focus segments are counted once in lifetime, including task switches", () => {
  let store = beginFocus(productivity(), T0);
  store = beginFocus(commitFocus(store, T0 + 10 * MINUTE), T0 + 10 * MINUTE);
  saveProductivity(store);
  const state = timer({ mode: "working", sessionStartedAt: T0, workStartTime: T0 });
  const result = headlineStats(state, store, localSessions(), T0 + 20 * MINUTE);
  expect(result.session.workTime).toBe(20);
  expect(result.lifetime.workTime).toBe(20);
});

test("Reset Session clears the session and retains lifetime after archiving", () => {
  const store = productivity(); saveProductivity(store);
  const state = timer({ mode: "breaking", sessionStartedAt: T0,
    breakStartTime: T0 + 30 * MINUTE, totalWorkTime: 30 });
  const at = T0 + 40 * MINUTE;
  const before = headlineStats(state, store, localSessions(), at);
  persistSession({ workTime: 30, breakTime: 10, breakFraction: state.breakFraction,
    sessionStartedAt: T0, endedAt: at });
  vi.setSystemTime(new Date(2026, 9, 3, 12));
  const reset = actions.resetSession(state).newState;
  const after = headlineStats(reset, store, localSessions(), at);
  expect(after.session).toEqual({ workTime: 0, breakTime: 0, efficiency: 0 });
  expect(after.elapsed).toBe(0); expect(after.accounted).toBe(0);
  expect(after.lifetime).toEqual(before.lifetime);
  vi.setSystemTime(at + MINUTE);
  const next = actions.startWork(reset).newState;
  expect(next.sessionStartedAt).toBe(at + MINUTE);
  expect(headlineStats(next, store, localSessions(), at + 2 * MINUTE).session.workTime).toBe(1);
});

test("manual historical Work and Break contribute only to lifetime and existing wallet semantics", () => {
  let store = applyManualCommand(productivity(), { action: "add", id: "manual-work", entryId: "work",
    data: { kind: "work", date: "2026-10-01", minutes: 15, ratio: 3, taskId: null, taskTitle: null, note: "" } }, T0, 0);
  store = applyManualCommand(store, { action: "add", id: "manual-break", entryId: "break",
    data: { kind: "break", date: "2026-10-01", minutes: 2, note: "" } }, T0, 0);
  const result = headlineStats(timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0 }), store, [], T0);
  expect(result.session).toEqual({ workTime: 0, breakTime: 0, efficiency: 0 });
  expect(result.lifetime).toEqual({ workTime: 15, breakTime: 2, efficiency: 15 / 17 * 100 });
});

test("native legacy archives count while segment-only imports stay outside lifetime without mutating history", () => {
  const store = productivity({ segments: [{ taskId: null, startedAt: new Date(T0 - 20 * MINUTE).toISOString(),
    endedAt: new Date(T0 - 10 * MINUTE).toISOString() }], sessionHistory: [{ id: "imported", intent: null,
    startedAt: new Date(T0 - 120 * MINUTE).toISOString(), endedAt: new Date(T0 - 60 * MINUTE).toISOString(),
    workTime: 40, breakTime: 20 }] });
  saveProductivity(store);
  const history = localSessions(); const snapshot = structuredClone(history);
  const result = headlineStats(timer({ mode: "working", sessionStartedAt: T0, workStartTime: T0 }), store, history, T0 + 5 * MINUTE);
  expect(result.lifetime.workTime).toBe(45); expect(result.lifetime.breakTime).toBe(20);
  expect(history).toEqual(snapshot);
});
