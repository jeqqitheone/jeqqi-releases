import { expect, test } from "vitest";
import { headlineStats } from "../src/frontend/utils/headline-stats.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { localSessions } from "../src/frontend/utils/local-history.ts";
import { saveProductivity } from "../src/frontend/utils/productivity.ts";
import { applyManualCommand } from "../src/frontend/utils/manual-accounting.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { T0, MINUTE, timer, productivity } from "./fixtures.ts";
const iso = (at: number) => new Date(at).toISOString();

test("native Work boundaries establish baseline; segment-only imports on either side remain only in Analytics", () => {
  const store = productivity({ segments: [
    { taskId: null, startedAt: iso(T0 - 60 * MINUTE), endedAt: iso(T0 - 30 * MINUTE) },
    { taskId: null, startedAt: iso(T0 + MINUTE), endedAt: iso(T0 + 5 * MINUTE) },
    { taskId: null, startedAt: iso(T0), endedAt: iso(T0 + 10 * MINUTE) },
  ], timelineEvents: [
    { id: "start", type: "focus_started", timestamp: iso(T0) },
    { id: "stop", type: "focus_stopped", timestamp: iso(T0 + 10 * MINUTE) },
  ] });
  saveProductivity(store);
  const result = headlineStats(timer(), store, localSessions(), T0 + 20 * MINUTE);
  expect(result.baseline).toBe(T0);
  expect(result.lifetime.workTime).toBe(10);
  expect(buildAnalyticsSummary(store, null, T0 + 20 * MINUTE).focus.totalMinutes).toBe(44);
});

test("post-baseline manual Work/Break count, corrections and pre-baseline activity do not change baseline", () => {
  let store = productivity({ sessionHistory: [{ id: "native", startedAt: iso(T0), endedAt: iso(T0 + 20 * MINUTE), intent: null, workTime: 15, breakTime: 5 }] });
  for (const [id, data] of [
    ["old", { kind: "work", date: "2026-09-01", minutes: 200, ratio: 3, taskId: null, taskTitle: null, note: "" }],
    ["work", { kind: "work", date: "2026-10-02", minutes: 20, ratio: 3, taskId: null, taskTitle: null, note: "" }],
    ["break", { kind: "break", date: "2026-10-02", minutes: 3, note: "" }],
    ["adjust", { kind: "wallet_adjustment", date: "2026-10-02", delta: 100, note: "" }],
  ] as const) store = applyManualCommand(store, { action: "add", id, entryId: id, data }, T0, 0);
  saveProductivity(store);
  const stats = () => headlineStats(timer(), store, localSessions(), T0 + 1440 * MINUTE);
  expect(stats().baseline).toBe(T0);
  expect(stats().lifetime).toMatchObject({ workTime: 35, breakTime: 8 });
  const before = stats(); const backup = createFullBackup();
  localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  expect(stats()).toEqual(before);
  expect(stats().session.workTime).toBe(0);
});

test("native Break counts independently of imported history rows owning legacy rest", () => {
  const store = productivity({ segments: [{ taskId: null, startedAt: iso(T0 - 60 * MINUTE), endedAt: iso(T0 - 30 * MINUTE) }],
    timelineEvents: [
      { id: "start", type: "focus_started", timestamp: iso(T0) },
      { id: "stop", type: "focus_stopped", timestamp: iso(T0 + 10 * MINUTE) },
      { id: "break", type: "break_started", timestamp: iso(T0 + 10 * MINUTE) },
      { id: "off", type: "off_duty_started", timestamp: iso(T0 + 13 * MINUTE) },
    ] });
  saveProductivity(store);
  expect(headlineStats(timer(), store, localSessions(), T0 + 20 * MINUTE).lifetime).toMatchObject({ workTime: 10, breakTime: 3 });
});
