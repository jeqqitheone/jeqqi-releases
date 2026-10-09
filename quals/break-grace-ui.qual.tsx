import React, { type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { BreakGraceSettings } from "../src/frontend/components/BreakGraceSettings.tsx";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { graceSeconds, saveGraceSeconds } from "../src/frontend/utils/break-grace.ts";
import { loadLocalTimerState } from "../src/frontend/utils/local-startup.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { timerStats } from "../src/frontend/utils/headline-stats.ts";
import { timer, productivity, T0 } from "./fixtures.ts";

const captured = vi.hoisted(() => ({ element: null as unknown }));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { captured.element = element; } }) }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => false, invoke: vi.fn() }));
vi.mock("../src/frontend/components/ProductivityHub.tsx", () => ({ ProductivityHub: () => null }));
const renderers = new Set<ReactTestRenderer>();
afterEach(() => { act(() => { renderers.forEach(renderer => renderer.unmount()); }); renderers.clear(); });
async function mount() {
  vi.stubGlobal("window", { setTimeout, location: { search: "", href: "http://qual.invalid/" } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn()); vi.stubGlobal("removeEventListener", vi.fn());
  await import("../src/frontend/index.tsx");
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(captured.element as React.ReactElement); });
  renderers.add(renderer);
  const display = () => renderer.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;
  return { renderer, display,
    action: async (key: "onTakeBreak" | "onResumeWork" | "onPause" | "onPauseTracking" | "onOffDuty" | "onTaskChange") => {
      await act(async () => { display()[key]!(null); });
    },
    unmount: () => { act(() => renderer.unmount()); renderers.delete(renderer); } };
}
async function advance(seconds: number) {
  vi.setSystemTime(Date.now() + seconds * 1000 - 1000);
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
}
async function seed(balance = 5 / 60, grace = 60) {
  await saveGraceSeconds(grace);
  await saveState(timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0, savedBreakMinutes: balance }));
  saveProductivity(productivity());
}
const debt = () => loadProductivity().timelineEvents.filter(event => event.type === "debt_began" || event.type === "debt_repaid");

test("A/B: real App remains Break at zero, then emits one exact debt event after grace", async () => {
  await seed(); const app = await mount(); await app.action("onTakeBreak");
  await advance(64);
  expect(app.display().state.mode).toBe("breaking");
  expect(app.display().savedBreakMinutes).toBe(0);
  expect(app.display().currentSessionTime).toBe(64);
  expect(debt()).toHaveLength(0);
  await advance(2);
  expect(app.display().savedBreakMinutes).toBe(-1 / 60);
  expect(debt()).toHaveLength(1);
  expect(debt()[0].timestamp).toBe(new Date(T0 + 65000).toISOString());
  await advance(10);
  expect(debt()).toHaveLength(1);
  await app.action("onOffDuty");
  expect(app.display().state.totalBreakTime).toBeCloseTo(76 / 60);
  const summary = buildAnalyticsSummary(loadProductivity(), null, Date.now());
  expect(summary.debt.timeBelowZeroMinutes).toBeCloseTo(11 / 60);
  expect(summary.debt.breakOverrunMinutes).toBeCloseTo(11 / 60);
  expect(loadProductivity().timelineEvents.filter(event => event.type === "wallet_empty")).toHaveLength(1);
});
test.each(["onOffDuty", "onPauseTracking", "onPause", "onResumeWork"] as const)("C/D/G: %s closes grace without creating debt", async action => {
  await seed(); const app = await mount(); await app.action("onTakeBreak"); await advance(50);
  await app.action(action);
  expect(app.display().state.savedBreakMinutes).toBe(0);
  expect(debt()).toHaveLength(0);
  await advance(120);
  expect(app.display().savedBreakMinutes).toBeCloseTo(action === "onResumeWork" ? 2 / 3 : 0);
  expect(debt()).toHaveLength(0);
});
test("H: reload and full backup preserve remaining grace, negative balance and existing events", async () => {
  await seed(); let app = await mount(); await app.action("onTakeBreak"); await advance(50);
  const deadline = app.display().state.breakGraceEndsAt;
  const backup = JSON.stringify(createFullBackup()); app.unmount(); localStorage.clear(); restoreFullBackup(backup);
  app = await mount();
  expect(app.display().state.breakGraceEndsAt).toBe(deadline);
  await advance(16); expect(app.display().savedBreakMinutes).toBe(-1 / 60);
  expect(debt()).toHaveLength(1);
  await advance(20); await app.action("onOffDuty");
  const negative = app.display().savedBreakMinutes; const history = debt();
  const debtBackup = JSON.stringify(createFullBackup()); app.unmount(); localStorage.clear(); restoreFullBackup(debtBackup);
  app = await mount(); expect(app.display().savedBreakMinutes).toBe(negative); expect(debt()).toEqual(history);
});
test("zero grace uses immediate signed debt and Work repays it once", async () => {
  await seed(10 / 60, 0); const app = await mount(); await app.action("onTakeBreak"); await advance(40);
  expect(app.display().savedBreakMinutes).toBe(-0.5);
  await app.action("onResumeWork"); await advance(90);
  expect(app.display().savedBreakMinutes).toBe(0);
  expect(debt().map(event => event.type)).toEqual(["debt_began", "debt_repaid"]);
  await advance(30); expect(debt()).toHaveLength(2);
});
test("delayed Resume before a tick settles actual debt without backdated Work credit", async () => {
  await seed(); const app = await mount(); await app.action("onTakeBreak");
  vi.setSystemTime(T0 + 85000); await app.action("onResumeWork");
  expect(app.display().savedBreakMinutes).toBeCloseTo(-20 / 60);
  expect(app.display().state.totalBreakTime).toBeCloseTo(85 / 60);
  expect(debt()).toHaveLength(1);
  expect(debt()[0].timestamp).toBe(new Date(T0 + 65000).toISOString());
  expect(timerStats(app.display().state, T0).workTime).toBe(0);
  await advance(60);
  expect(app.display().savedBreakMinutes).toBeCloseTo(0);
  expect(debt()[1].timestamp).toBe(new Date(T0 + 145000).toISOString());
});
test("I: real App crosses local midnight during grace without resetting it", async () => {
  const midnight = new Date(2026, 9, 8).getTime(); vi.setSystemTime(midnight - 30000);
  await seed(); await saveState(timer({ mode: "working", workStartTime: Date.now(), sessionStartedAt: Date.now(), savedBreakMinutes: 5 / 60 }));
  const app = await mount(); await app.action("onTakeBreak"); await advance(64);
  expect(app.display().savedBreakMinutes).toBe(0); expect(debt()).toHaveLength(0);
  await advance(2); expect(app.display().savedBreakMinutes).toBe(-1 / 60);
  expect(debt()[0].timestamp).toBe(new Date(midnight + 35000).toISOString());
});
test.each([0, 30, 60, 120, 300])("numeric Settings save %s seconds, preserving other preferences", async seconds => {
  localStorage.setItem("jeqqi.preferences", JSON.stringify({ unrelated: "retained" }));
  let renderer!: ReactTestRenderer; await act(async () => { renderer = create(<BreakGraceSettings />); }); renderers.add(renderer);
  const input = () => renderer.root.findByProps({ "aria-label": "Break Debt Grace Period" });
  expect(input().props.value).toBe(60);
  await act(async () => { await input().props.onChange({ target: { value: String(seconds) } }); });
  expect(input().props.value).toBe(seconds);
  expect(JSON.parse(localStorage.getItem("jeqqi.preferences")!)).toEqual({ unrelated: "retained", break_debt_grace_seconds: String(seconds) });
  expect((await loadLocalTimerState()).breakDebtGraceSeconds).toBe(seconds);
});
test.each(["", "-1", "1.5", "Infinity", " 60 "])("invalid duration %s fails without silently repairing it", value => {
  expect(() => graceSeconds({ break_debt_grace_seconds: value })).toThrow();
});
