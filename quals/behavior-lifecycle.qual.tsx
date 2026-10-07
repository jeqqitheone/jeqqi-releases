import React, { type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { SystemIdle } from "../src/frontend/utils/system-idle.ts";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { Button } from "../src/frontend/components/Button.tsx";
import { CheckInControl } from "../src/frontend/components/CheckInControl.tsx";
import { breakBalanceAt } from "../src/frontend/utils/behavior-session.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { persistSession, readLocalRecords } from "../src/frontend/utils/local-history.ts";
import { loadProductivity, saveProductivity, switchTask } from "../src/frontend/utils/productivity.ts";
import { writeLocalRecords } from "../src/frontend/utils/local-records.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { MINUTE, T0 as WEEKDAY_T0, productivity, timer } from "./fixtures.ts";
// Reset accounting scenarios use an actual Saturday, without bypassing the calendar policy.
const T0 = WEEKDAY_T0 + 2 * 86400000;
beforeEach(() => vi.setSystemTime(T0));

const rootCapture = vi.hoisted(() => ({ element: null as unknown }));
const nativeIdle = vi.hoisted(() => ({ snapshot: null as SystemIdle | null, pending: null as Promise<SystemIdle | null> | null, error: null as Error | null, calls: 0 }));
vi.mock("../src/frontend/utils/system-idle.ts", async importOriginal => ({
  ...await importOriginal<typeof import("../src/frontend/utils/system-idle.ts")>(),
  getSystemIdle: async () => {
    nativeIdle.calls++;
    if (nativeIdle.error) throw nativeIdle.error;
    return nativeIdle.pending ?? nativeIdle.snapshot;
  },
}));
beforeEach(() => { nativeIdle.snapshot = null; nativeIdle.pending = null; nativeIdle.error = null; nativeIdle.calls = 0; });
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { rootCapture.element = element; } }) }));
vi.mock("../src/frontend/components/TimerDisplay.tsx", () => ({ TimerDisplay: ({ walletControls }: { walletControls?: React.ReactNode }) => <>{walletControls}</> }));
vi.mock("../src/frontend/components/SessionStats.tsx", () => ({ SessionStatsDisplay: ({ children }: { children?: React.ReactNode }) => <>{children}</> }));
vi.mock("../src/frontend/components/ProductivityHub.tsx", () => ({ ProductivityHub: () => null }));

const renderers = new Set<ReactTestRenderer>();
afterEach(() => {
  act(() => { for (const renderer of renderers) renderer.unmount(); });
  renderers.clear();
});

async function mount() {
  vi.stubGlobal("window", { setTimeout: globalThis.setTimeout, location: { search: "", href: "https://local.invalid/" } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn());
  vi.stubGlobal("removeEventListener", vi.fn());
  await import("../src/frontend/index.tsx");
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(rootCapture.element as React.ReactElement); });
  renderers.add(renderer);
  const display = () => renderer.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;
  return {
    renderer,
    action: async (name: "onStartWork" | "onTakeBreak" | "onResumeWork" | "onPause" | "onPauseTracking" | "onResumePausedWork" | "onOffDuty" | "onResumeOffDuty") => {
      await act(async () => { display()[name]!(); });
    },
    task: async (id: string | null) => { await act(async () => { display().onTaskChange(id); }); },
    reset: async () => {
      await act(async () => { display().onOffDuty(); });
      const clear = () => renderer.root.findByProps({ "aria-label": "Clear Break Wallet" });
      await act(async () => { clear().props.onClick(); });
      await act(async () => { renderer.root.findAllByType(Button).find(button => button.props.children === "Confirm")!.props.onClick(); });
    },
    unmount: () => { act(() => renderer.unmount()); renderers.delete(renderer); },
  };
}
async function at(minutes: number) {
  vi.setSystemTime(T0 + minutes * MINUTE - 1000);
  await act(async () => { vi.advanceTimersByTime(1000); });
}
async function seed() {
  await saveState(timer());
  saveProductivity(productivity());
}
const archive = () => readLocalRecords().sessionHistory[0];
const dailyScore = () => loadProductivity().behaviorDays?.[0]?.behaviorScore;

describe("Automatic Behavior Score in the real App lifecycle", () => {
  test.each(["onPause", "onPauseTracking"] as const)("wallet clear preserves the whole %s interval inside its session", async action => {
    await seed(); const app = await mount(); await app.action("onStartWork"); await at(2); await app.action(action);
    await at(10);
    await act(async () => app.renderer.root.findByProps({ "aria-label": "Clear Break Wallet" }).props.onClick());
    await act(async () => app.renderer.root.findAllByType(Button).find(button => button.props.children === "Confirm")!.props.onClick());
    await at(20); await app.action("onOffDuty");
    expect(archive().awayTime).toBe(action === "onPause" ? 18 : 0);
    expect(archive().pausedTime).toBe(action === "onPauseTracking" ? 18 : 0);
  });
  test("each explicit Start creates one session even at a shared timestamp; segments do not change its count", async () => {
    await seed(); const app = await mount();
    const { localAggregate } = await import("../src/frontend/utils/local-history.ts");
    await app.action("onStartWork"); expect(localAggregate().totalSessions).toBe(1);
    await app.action("onPauseTracking"); await app.action("onResumeWork"); expect(localAggregate().totalSessions).toBe(1);
    await app.action("onOffDuty"); await app.action("onResumeOffDuty"); expect(localAggregate().totalSessions).toBe(2);
    await app.action("onOffDuty"); expect(readLocalRecords().sessionHistory).toHaveLength(2);
  });
  test("first Start Session preserves legacy frozen Off Duty totals as an archive", async () => {
    await seed();
    await saveState(timer({ mode: "off_duty", sessionStartedAt: T0 - 60 * MINUTE, totalWorkTime: 30, totalBreakTime: 10, savedBreakMinutes: -3 }));
    const app = await mount(); await app.action("onResumeOffDuty");
    expect(archive()).toMatchObject({ workTime: 30, breakTime: 10 });
    expect(app.renderer.root.findByType(TimerDisplay).props.state).toMatchObject({ totalWorkTime: 0, totalBreakTime: 0, savedBreakMinutes: -3 });
  });
  test.each([
    ["onTakeBreak", "onResumeWork"], ["onTakeBreak", "onTakeBreak"], ["onTakeBreak", "onPause"],
    ["onPause", "onResumeWork"], ["onPause", "onTakeBreak"], ["onPause", "onPause"],
    [null, "onResumeWork"], [null, "onTakeBreak"], [null, "onPause"],
  ] as const)("neutral Paused from %s to %s stops accounting and survives backup/reload", async (origin, target) => {
    await seed();
    let app = await mount();
    await app.action("onStartWork");
    await at(2);
    if (origin) await app.action(origin);
    await at(4);
    await app.action("onPauseTracking");
    const frozen = structuredClone(app.renderer.root.findByType(TimerDisplay).props.state);
    const focus = loadProductivity().tasks[0].actualFocusMinutes;
    const score = structuredClone(dailyScore());
    const backup = JSON.stringify(createFullBackup());
    app.unmount(); localStorage.clear(); restoreFullBackup(backup);
    app = await mount();
    await at(1444);
    expect(app.renderer.root.findByType(TimerDisplay).props.state).toEqual(frozen);
    expect(loadProductivity().tasks[0].actualFocusMinutes).toBe(focus);
    expect(dailyScore()).toEqual(score);
    expect(loadProductivity().openTaskStartedAt).toBeNull();
    await app.task(null);
    expect(loadProductivity().openTaskStartedAt).toBeNull();
    await app.action(target);
    expect(app.renderer.root.findByType(TimerDisplay).props.state.sessionStartedAt).toBe(T0);
    await at(1445);
    await app.action("onOffDuty");
    expect(readLocalRecords().sessionHistory).toHaveLength(1);
    expect(archive().pausedTime).toBeCloseTo(1440 + (origin === "onTakeBreak" ? 4 / 3 : 0) + (target === "onTakeBreak" ? 1 - Math.min(1, frozen.savedBreakMinutes) : 0), 9);
    expect(archive().workTime).toBe(frozen.totalWorkTime + Number(target === "onResumeWork"));
    expect(archive().breakTime).toBeCloseTo(frozen.totalBreakTime + (target === "onTakeBreak" ? Math.min(1, frozen.savedBreakMinutes) : 0), 9);
  });

  test("Work stopped for Paused is neutral to Behavior Score and End Session freezes one explicit session", async () => {
    await seed(); const app = await mount();
    await app.action("onStartWork"); await at(2); await app.action("onPauseTracking");
    expect(dailyScore()?.metrics).toMatchObject({ focusMinutes: 2, microFocusSegments: 0, awayCount: 0 });
    expect(dailyScore()?.total).toBe(100);
    await at(62); await app.action("onOffDuty");
    expect(archive()).toMatchObject({ workTime: 2, breakTime: 0, awayTime: 0, pausedTime: 60, explicitSession: true });
    expect(app.renderer.root.findByType(TimerDisplay).props.state.totalWorkTime).toBe(2);
  });

  test.each(["working", "breaking"] as const)("wallet clear during %s retains totals and a continuous native accounting trace", async mode => {
    await seed(); const app = await mount(); await app.action("onStartWork"); await at(30);
    if (mode === "breaking") await app.action("onTakeBreak");
    await at(40);
    const clear = app.renderer.root.findByProps({ "aria-label": "Clear Break Wallet" });
    await act(async () => clear.props.onClick());
    await act(async () => app.renderer.root.findAllByType(Button).find(button => button.props.children === "Confirm")!.props.onClick());
    expect(app.renderer.root.findByType(TimerDisplay).props.state.mode).toBe(mode === "breaking" ? "tracking_paused" : mode);
    await at(50); await app.action("onOffDuty");
    expect(archive().workTime).toBe(mode === "working" ? 50 : 30);
    expect(archive().breakTime).toBe(mode === "breaking" ? 10 : 0);
    const { prepareBreakHistory, summarizeBreakHistory } = await import("../src/frontend/utils/break-analytics.ts");
    const summary = summarizeBreakHistory(prepareBreakHistory(loadProductivity()), null, T0 + 50 * MINUTE);
    expect(summary.breakEarnedMinutes).toBeCloseTo((mode === "working" ? 50 : 30) / 3);
    expect(summary.breakTakenMinutes).toBe(mode === "breaking" ? 10 : 0);
  });

  test("changing idle settings while a native observation is pending discards that observation", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    let resolve!: (value: SystemIdle) => void;
    nativeIdle.pending = new Promise(done => { resolve = done; });
    await at(90);
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ auto_off_duty: "false", auto_off_duty_minutes: "30" }));
    await act(async () => { resolve({ observedAt: T0 + 90 * MINUTE, lastInputAt: T0 + 60 * MINUTE, idleMillis: 30 * MINUTE }); });
    expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!).mode).toBe("working");
    expect(loadProductivity().timelineEvents.some(event => event.metadata?.source === "system_idle")).toBe(false);
  });

  test.each([60, 91])("a native snapshot at minute %i outside the current query cannot cut back Work", async observedMinute => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    nativeIdle.snapshot = { observedAt: T0 + observedMinute * MINUTE, lastInputAt: T0, idleMillis: observedMinute * MINUTE };
    await at(90);
    expect(app.renderer.root.findByType(TimerDisplay).props.state.mode).toBe("working");
    expect(loadProductivity().timelineEvents.some(event => event.metadata?.source === "system_idle")).toBe(false);
    nativeIdle.snapshot = { observedAt: T0 + 91 * MINUTE, lastInputAt: T0 + 61 * MINUTE, idleMillis: 30 * MINUTE };
    await at(91);
    expect(app.renderer.root.findByType(TimerDisplay).props.state).toMatchObject({ mode: "off_duty", totalWorkTime: 61 });
  });

  test("a qualifying response delayed beyond one poll is discarded even if the timer remains unchanged", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    let resolve!: (value: SystemIdle) => void;
    nativeIdle.pending = new Promise(done => { resolve = done; });
    await at(90);
    vi.setSystemTime(T0 + 91 * MINUTE);
    await act(async () => { resolve({ observedAt: T0 + 90 * MINUTE, lastInputAt: T0 + 60 * MINUTE, idleMillis: 30 * MINUTE }); });
    expect(app.renderer.root.findByType(TimerDisplay).props.state.mode).toBe("working");
    expect(loadProductivity().timelineEvents.some(event => event.metadata?.source === "system_idle")).toBe(false);
  });

  test("Settings continues native idle protection and its persisted result survives returning to the App", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    app.unmount();
    const appElement = rootCapture.element;
    await import("../src/frontend/settings.tsx");
    let settings!: ReactTestRenderer;
    await act(async () => { settings = create(rootCapture.element as React.ReactElement); });
    renderers.add(settings);
    rootCapture.element = appElement;
    nativeIdle.snapshot = { observedAt: T0 + 90 * MINUTE, lastInputAt: T0 + 60 * MINUTE, idleMillis: 30 * MINUTE };
    await at(90);
    expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toMatchObject({ mode: "off_duty", totalWorkTime: 60, savedBreakMinutes: 20 });
    expect(dailyScore()?.metrics.focusMinutes).toBe(60);
    act(() => settings.unmount()); renderers.delete(settings);
    const reloaded = await mount();
    await at(120);
    expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!).mode).toBe("off_duty");
    expect(loadProductivity().timelineEvents.filter(event => event.metadata?.source === "system_idle")).toHaveLength(1);
    expect(loadProductivity().tasks[0].actualFocusMinutes).toBe(67);
    reloaded.unmount();
  });

  test("Off Duty produces a daily score without Reset and same-day Work reuses it", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    expect(loadProductivity().behaviorDays).toHaveLength(1);
    await at(60);
    await app.action("onOffDuty");
    expect(dailyScore()?.total).toBe(100);
    expect(readLocalRecords().sessionHistory).toHaveLength(1);
    await at(120);
    await app.action("onResumeOffDuty");
    await at(180);
    await app.action("onOffDuty");
    expect(loadProductivity().behaviorDays).toHaveLength(1);
    expect(dailyScore()?.metrics.focusMinutes).toBe(120);
  });

  test("first Work on the next local date creates a second day immediately after Off Duty", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    await app.action("onOffDuty");
    const first = structuredClone(loadProductivity().behaviorDays![0].behaviorScore);
    await at(1440);
    await app.action("onResumeOffDuty");
    expect(loadProductivity().behaviorDays?.map(day => day.date)).toEqual(["2026-10-03", "2026-10-04"]);
    expect(loadProductivity().behaviorDays![0].behaviorScore).toEqual(first);
    await at(1500);
    await app.action("onOffDuty");
    expect(loadProductivity().behaviorDays?.map(day => day.behaviorScore?.metrics.focusMinutes)).toEqual([60, 60]);
    expect(app.renderer.root.findByType(TimerDisplay).props.state.totalWorkTime).toBe(60);
    await at(1501);
    expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!).totalWorkTime).toBe(60);
  });

  test("native idle observation commits only last-input Focus and persists Off Duty immediately", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    nativeIdle.snapshot = { observedAt: T0 + 90 * MINUTE, lastInputAt: T0 + 60 * MINUTE, idleMillis: 30 * MINUTE };
    await at(90);
    expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toMatchObject({ mode: "off_duty", totalWorkTime: 60, savedBreakMinutes: 20 });
    expect(loadProductivity().tasks[0].actualFocusMinutes).toBe(67);
    expect(dailyScore()?.metrics.focusMinutes).toBe(60);
    expect(loadProductivity().timelineEvents.filter(event => event.metadata?.source === "system_idle")).toHaveLength(1);
    await at(120);
    expect(loadProductivity().timelineEvents.filter(event => event.metadata?.source === "system_idle")).toHaveLength(1);
    expect(readLocalRecords().sessionHistory).toHaveLength(1);
  });

  test("disabled idle protection and live threshold changes are respected by the App", async () => {
    await seed();
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ auto_off_duty: "false", auto_off_duty_minutes: "90" }));
    const app = await mount();
    await app.action("onStartWork");
    nativeIdle.snapshot = { observedAt: T0 + 40 * MINUTE, lastInputAt: T0 + 20 * MINUTE, idleMillis: 20 * MINUTE };
    await at(40);
    expect(nativeIdle.calls).toBe(0);
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ auto_off_duty: "true", auto_off_duty_minutes: "90" }));
    nativeIdle.snapshot = { observedAt: T0 + 41 * MINUTE, lastInputAt: T0 + 20 * MINUTE, idleMillis: 21 * MINUTE };
    await at(41);
    expect(loadProductivity().timelineEvents.some(event => event.metadata?.source === "system_idle")).toBe(false);
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ auto_off_duty: "true", auto_off_duty_minutes: "15" }));
    nativeIdle.snapshot = { observedAt: T0 + 42 * MINUTE, lastInputAt: T0 + 20 * MINUTE, idleMillis: 22 * MINUTE };
    await at(42);
    expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toMatchObject({ mode: "off_duty", totalWorkTime: 20 });
    expect(dailyScore()?.metrics.focusMinutes).toBe(20);
  });

  test("recent Windows input in another application leaves Work running", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    nativeIdle.snapshot = { observedAt: T0 + 90 * MINUTE, lastInputAt: T0 + 90 * MINUTE - 1000, idleMillis: 1000 };
    await at(90);
    expect(loadProductivity().timelineEvents.some(event => event.metadata?.source === "system_idle")).toBe(false);
    expect(dailyScore()?.metrics.focusMinutes).toBe(90);
  });

  test("a stale idle reply cannot change a timer that has since entered Break", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    let resolve!: (idle: SystemIdle) => void;
    nativeIdle.pending = new Promise<SystemIdle>(done => { resolve = done; });
    await at(60);
    await app.action("onTakeBreak");
    await act(async () => { resolve({ observedAt: T0 + 60 * MINUTE, lastInputAt: T0 + 30 * MINUTE, idleMillis: 30 * MINUTE }); });
    expect(loadProductivity().timelineEvents.some(event => event.metadata?.source === "system_idle")).toBe(false);
    expect(loadProductivity().timelineEvents.some(event => event.type === "break_started")).toBe(true);
  });

  test("idle-provider failure is visible and clears on a successful later poll", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    nativeIdle.error = new Error("Inertia ignota est.");
    await at(1);
    expect(app.renderer.root.findAllByType("p").filter(node => node.props.role === "alert")[0].children.join("")).toContain("Inertia ignota est.");
    nativeIdle.error = null;
    await at(2);
    expect(app.renderer.root.findAllByType("p").filter(node => node.props.role === "alert")).toHaveLength(0);
  });
  test("active Work reset records the final boundary before archiving and publishes the score", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    await app.reset();
    expect(dailyScore()?.total).toBe(100);
    expect(dailyScore()?.metrics).toMatchObject({ focusMinutes: 60, breakMinutes: 0, maxDebtMinutes: 0, taskSwitches: 0 });
    expect(archive().events?.find(event => event.type === "focus_stopped")?.metadata).toMatchObject({ behaviorVersion: 1, terminal: "off_duty", balanceMinutes: 20 });
    expect(app.renderer.root.findByType(CheckInControl).props.store.behaviorDays[0].behaviorScore).toEqual(dailyScore());
  });

  test("back-to-back native sessions sharing a timestamp both score and preserve the previous score", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    await app.reset();
    const first = structuredClone(dailyScore());
    await app.action("onStartWork");
    await at(120);
    await app.reset();
    expect(readLocalRecords().sessionHistory.map(record => record.behaviorScore)).toEqual([undefined, undefined]);
    expect(loadProductivity().behaviorDays).toHaveLength(1);
    expect(dailyScore()?.metrics.focusMinutes).toBe(120);
    const combined = structuredClone(dailyScore());
    persistSession({ workTime: 60, breakTime: 0, breakFraction: 1 / 3, sessionStartedAt: T0 });
    expect(dailyScore()).toEqual(combined);
    expect(first?.metrics.focusMinutes).toBe(60);
  });

  test("the real main header uses shared dates and persistence on Log Today", async () => {
    await seed();
    saveProductivity(productivity({ checkInDates: ["2026-09-30"] }));
    const app = await mount();
    const control = app.renderer.root.findByType(CheckInControl);
    await act(async () => { control.findByType(Button).props.onClick(); });
    expect(control.props.store.checkInDates).toEqual(["2026-09-30", "2026-10-03"]);
    expect(control.findByType(Button).props.children).toBe("Today Logged");
    expect(loadProductivity().timelineEvents.filter(event => event.type === "check_in_logged")).toHaveLength(1);
    app.unmount();
    const reloaded = await mount();
    expect(reloaded.renderer.root.findByType(CheckInControl).props.store.checkInDates).toEqual(["2026-09-30", "2026-10-03"]);
  });

  test("bounded Break updates the same daily score while preserving completed timer archives", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    await app.reset();
    const first = structuredClone(dailyScore());
    await at(61);
    await app.action("onStartWork");
    await at(121);
    await app.action("onTakeBreak");
    await at(156);
    await app.action("onResumeWork");
    await at(201);
    await app.reset();
    const records = readLocalRecords().sessionHistory;
    expect(records.map(record => record.workTime)).toEqual([60, 105]);
    expect(first?.total).toBe(100);
    expect(loadProductivity().behaviorDays).toHaveLength(1);
    expect(dailyScore()).toMatchObject({ total: 100, breakDiscipline: 30, debtRecovery: 20 });
    expect(dailyScore()?.metrics).toMatchObject({ focusMinutes: 165, breakMinutes: 20, maxDebtMinutes: 0, endDebtMinutes: 0 });
  });

  test("wallet reset after automatic Break exhaustion preserves bounded rest and creates no debt", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    await app.action("onTakeBreak");
    await at(95);
    await app.reset();
    expect(dailyScore()).toMatchObject({ total: 100, breakDiscipline: 30, debtRecovery: 20 });
    expect(dailyScore()?.metrics).toMatchObject({ focusMinutes: 60, breakMinutes: 20, maxDebtMinutes: 0, endDebtMinutes: 0 });
  });

  test("Off Duty pauses the canonical session; terminal micros are exempt when it is archived", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(2);
    await app.action("onOffDuty");
    expect(readLocalRecords().sessionHistory).toHaveLength(1);
    await at(30);
    await app.action("onResumeOffDuty");
    await at(32);
    await app.reset();
    expect(dailyScore()?.total).toBe(100);
    expect(dailyScore()?.metrics).toMatchObject({ focusMinutes: 4, microFocusSegments: 0, longestWorkMinutes: 2 });
  });

  test("reload and backup/restore preserve scores without fabricating events or rescoring", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    await app.reset();
    const records = readLocalRecords();
    const events = loadProductivity().timelineEvents;
    const backup = JSON.stringify(createFullBackup(timer()));
    app.unmount();
    localStorage.clear();
    restoreFullBackup(backup);
    for (let i = 0; i < 3; i++) {
      const reloaded = await mount();
      expect(readLocalRecords()).toEqual(records);
      expect(loadProductivity().timelineEvents).toEqual(events);
      reloaded.unmount();
    }
  });

  test("an already-running legacy timer is archived without invented native behavior", async () => {
    await seed();
    await saveState(timer({ mode: "working", workStartTime: T0 - 10 * MINUTE, sessionStartedAt: T0 - 10 * MINUTE }));
    const app = await mount();
    await at(20);
    await app.reset();
    expect(archive().workTime).toBe(30);
    expect(dailyScore()).toBeUndefined();
  });

  test("task dropdown changes record exactly one native switch without creating Work boundaries", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(2);
    await app.task(null);
    await at(3);
    await app.task("task-1");
    await at(4);
    const base = loadProductivity();
    const nextTask = { ...base.tasks[0], id: "task-2" };
    saveProductivity({ ...base, tasks: [...base.tasks, nextTask] });
    app.unmount();
    const reloaded = await mount();
    await reloaded.task("task-2");
    await at(150);
    await reloaded.reset();
    expect(dailyScore()).toMatchObject({ total: 95, focusContinuity: 25, taskStability: 12, workRestBalance: 8 });
    expect(dailyScore()?.metrics).toMatchObject({ taskSwitches: 1, microFocusSegments: 0, longestWorkMinutes: 150 });
    expect(archive().events?.filter(event => event.type === "task_changed")).toHaveLength(3);
  });

  test("central task selection records both timer and hub callers with unchanged accounting", () => {
    const next = switchTask(productivity({ openTaskStartedAt: T0 }), null, T0 + 2 * MINUTE, true);
    expect(next.tasks[0].actualFocusMinutes).toBe(9);
    expect(next.segments).toHaveLength(1);
    expect(next.timelineEvents.at(-1)).toMatchObject({ type: "task_changed", metadata: { oldTaskId: "task-1", newTaskId: null } });
  });

  test("plain old session archives remain backward-compatible and unscoreable", () => {
    saveProductivity(productivity());
    expect(persistSession({ workTime: 20, breakTime: 0, breakFraction: 1 / 3, sessionStartedAt: T0 - 20 * MINUTE })).toBe(true);
    expect(dailyScore()).toBeUndefined();
  });

  test("repeating an unchanged scored archive later preserves its completion time and score", async () => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    await app.reset();
    const completed = { ...structuredClone(archive()), behaviorScore: structuredClone(dailyScore()) };
    writeLocalRecords({ ...readLocalRecords(), sessionHistory: [completed] });
    await at(120);
    persistSession({ workTime: 60, breakTime: 0, breakFraction: 1 / 3, sessionStartedAt: T0 });
    expect(archive()).toEqual(completed);
  });

  test.each([
    ["version", 2], ["total", 99], ["breakDiscipline", -1], ["focusContinuity", 26],
    ["computedAt", "invalid"], ["metrics", { focusMinutes: 60 }],
    ["metrics", { focusMinutes: 60, breakMinutes: 0, awayCount: 0.5, maxDebtMinutes: 0,
      endDebtMinutes: 0, microFocusSegments: 0, taskSwitches: 0, longestWorkMinutes: 60 }],
  ])("restore rejects invalid optional score field %s atomically", async (key, value) => {
    await seed();
    const app = await mount();
    await app.action("onStartWork");
    await at(60);
    await app.reset();
    const records = readLocalRecords();
    const backup = createFullBackup(timer());
    const sessions = backup.productivity.sessionHistory as Array<{ behaviorScore: Record<string, unknown> }>;
    const valid = structuredClone(dailyScore()) as unknown as Record<string, unknown>;
    sessions[0].behaviorScore = { ...valid, [key]: value };
    expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
    sessions[0].behaviorScore = valid;
    const days = backup.productivity.behaviorDays as Array<{ behaviorScore: Record<string, unknown> }>;
    days[0].behaviorScore[key] = value;
    expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
    expect(readLocalRecords()).toEqual(records);
  });

  test.each([
    [timer({ mode: "working", workStartTime: T0, savedBreakMinutes: -5 }), 5],
    [timer({ mode: "breaking", breakStartTime: T0, savedBreakMinutes: 5 }), -25],
    [timer({ mode: "paused", savedBreakMinutes: -5 }), -5],
    [timer({ mode: "off_duty", savedBreakMinutes: 5 }), 5],
  ])("balance metadata uses the existing live timer expression", (state, expected) => {
    expect(breakBalanceAt(state, T0 + 30 * MINUTE)).toBe(expected);
  });
});
