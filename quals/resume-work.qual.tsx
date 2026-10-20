import React, { type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { CheckInControl } from "../src/frontend/components/CheckInControl.tsx";
import { BehaviorScorePanel } from "../src/frontend/components/BehaviorScorePanel.tsx";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { MINUTE, T0, productivity, timer } from "./fixtures.ts";
import { legacyHistory } from "./legacy-history.fixture.ts";
import {nativeSalahFixture} from "./native-salah-fixture.ts";

const rootCapture = vi.hoisted(() => ({ element: null as unknown }));
const native = vi.hoisted(() => ({ observed: null as { observedAt: number; lastInputAt: number; idleMillis: number } | null,
  pending: null as Promise<{ observedAt: number; lastInputAt: number; idleMillis: number } | null> | null,salah:null as unknown as ReturnType<typeof nativeSalahFixture> }));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: (element: unknown) => { rootCapture.element = element; } }) }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true, invoke: async (command:string,args?:Record<string,unknown>) => command.startsWith("salah_guard_")?native.salah.invoke(command,args):native.pending ?? native.observed }));
vi.mock("@tauri-apps/api/event",()=>({listen:(name:string,handler:(event:{payload:unknown})=>void)=>native.salah.listen(name,handler)}));
beforeEach(() => { native.salah=nativeSalahFixture(()=>false);native.observed = null; native.pending = null; vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); });
const renderers = new Set<ReactTestRenderer>();
afterEach(() => { act(() => { for (const renderer of renderers) renderer.unmount(); }); renderers.clear(); });

async function mount() {
  vi.stubGlobal("window", { setTimeout: globalThis.setTimeout, location: { search: "", href: "https://local.invalid/" } });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", vi.fn());
  vi.stubGlobal("removeEventListener", vi.fn());
  await import("../src/frontend/index.tsx");
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(rootCapture.element as React.ReactElement, { unstable_isConcurrent: true } as Parameters<typeof create>[1]); });
  renderers.add(renderer);
  const display = () => renderer.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;
  return { renderer, display,
    action: async (name: "onStartWork" | "onOffDuty" | "onResumeOffDuty" | "onTakeBreak" | "onResumeWork" | "onPause" | "onResumePausedWork") => { await act(async () => { display()[name](); }); },
    analytics: async () => { await act(async () => { renderer.root.findAllByType("button").find(button => button.props.children === "Dashboard")!.props.onClick(); }); await act(async () => { renderer.root.findAllByType("button").find(button => button.props.children === "Analytics")!.props.onClick(); }); },
    unmount: () => { act(() => renderer.unmount()); renderers.delete(renderer); },
  };
}
async function at(milliseconds: number) {
  vi.setSystemTime(T0 + milliseconds - 1000);
  await act(async () => { vi.advanceTimersByTime(1000); });
}

describe("Same-day Resume Work with the complete frontend", () => {
  test.each([false, true])("a poll cannot overwrite a queued manual Off Duty transition (starts after dispatch=%s)", async startsAfterDispatch => {
    await saveState(timer());
    saveProductivity(productivity());
    const app = await mount();
    await app.action("onStartWork");
    let resolve!: (value: { observedAt: number; lastInputAt: number; idleMillis: number }) => void;
    native.pending = new Promise(done => { resolve = done; });
    await at(60 * MINUTE);
    if (startsAfterDispatch) {
      resolve({ observedAt: Date.now(), lastInputAt: Date.now(), idleMillis: 0 });
      await act(async () => { for (let turn = 0; turn < 20; turn++) await Promise.resolve(); });
      native.pending = new Promise(done => { resolve = done; });
    }
    await act(async () => {
      app.display().onOffDuty();
      if (startsAfterDispatch) {
        vi.advanceTimersByTime(1000);
        for (let turn = 0; turn < 20; turn++) await Promise.resolve();
      }
      resolve({ observedAt: Date.now(), lastInputAt: Date.now(), idleMillis: 0 });
      for (let turn = 0; turn < 20; turn++) await Promise.resolve();
    });
    expect(app.display().state.mode).toBe("off_duty");
    const stopped = loadProductivity();
    expect(stopped.behaviorDays).toHaveLength(1);
    expect(stopped.behaviorDays![0].behaviorScore?.metrics.focusMinutes).toBe(60);
    expect(stopped.timelineEvents.filter(event => event.type === "focus_stopped")).toHaveLength(1);
    expect(stopped.openTaskStartedAt).toBeNull();
    expect(stopped.tasks[0].actualFocusMinutes).toBe(67);
    await app.analytics();
    await app.action("onResumeOffDuty");
    expect(app.renderer.toJSON()).not.toBeNull();
    expect(app.display().state.mode).toBe("working");
    expect(loadProductivity().behaviorDays).toHaveLength(1);
    expect(() => createFullBackup()).not.toThrow();
  });
  test("Resume Work remains valid after a process restart before the timer debounce completes", async () => {
    await saveState(timer());
    saveProductivity(productivity());
    let app = await mount();
    await app.action("onStartWork");
    await at(60 * MINUTE);
    await app.action("onOffDuty");
    await at(61 * MINUTE);
    expect(loadProductivity().behaviorDays![0].behaviorScore).toBeDefined();
    await app.action("onResumeOffDuty");
    const serialized = JSON.stringify(createFullBackup());
    app.unmount();
    vi.clearAllTimers();
    localStorage.clear();
    restoreFullBackup(serialized);
    app = await mount();
    expect(app.display().state.mode).toBe("working");
    await app.analytics();
    await app.action("onOffDuty");
    await app.action("onResumeOffDuty");
    expect(app.display().state.mode).toBe("working");
    expect(app.renderer.toJSON()).not.toBeNull();
  });
  test.each([0, -17.5])("repeated native cycles preserve renderable same-day data with balance %s", async savedBreakMinutes => {
    await saveState(timer({ savedBreakMinutes }));
    saveProductivity(productivity());
    const app = await mount();
    await app.analytics();
    await app.action("onStartWork");
    let elapsed = 0;
    for (let cycle = 0; cycle < 12; cycle++) {
      elapsed += 5 * MINUTE + cycle * 317;
      await at(elapsed);
      await app.action("onTakeBreak");
      elapsed += 4 * MINUTE + cycle * 129;
      await at(elapsed);
      await app.action("onResumeWork");
      elapsed += 3 * MINUTE + cycle * 233;
      await at(elapsed);
      await app.action("onPause");
      elapsed += MINUTE + cycle * 141;
      await at(elapsed);
      await app.action("onResumePausedWork");
      elapsed += 2 * MINUTE + cycle * 193;
      await at(elapsed);
      await app.action("onOffDuty");
      expect(loadProductivity().behaviorDays).toHaveLength(1);
      expect(() => createFullBackup(app.display().state)).not.toThrow();
      elapsed += MINUTE + cycle * 271;
      await at(elapsed);
      vi.setSystemTime(Date.now() + 537);
      await app.action("onResumeOffDuty");
      expect(app.renderer.toJSON()).not.toBeNull();
      expect(app.display().state.mode).toBe("working");
    }
  },20_000);
  test.each([false, true])("scored Off Duty day reopens without a blank frontend (reload=%s)", async reload => {
    await saveState(timer());
    saveProductivity(productivity());
    let app = await mount();
    await app.action("onStartWork");
    await at(60 * MINUTE + 123);
    await app.action("onOffDuty");
    await at(61 * MINUTE + 321);
    const original = structuredClone(loadProductivity().behaviorDays![0]);
    expect(original.behaviorScore?.metrics.focusMinutes).toBeGreaterThan(60);
    expect(app.display().state.mode).toBe("off_duty");
    if (reload) {
      const serialized = JSON.stringify(createFullBackup());
      app.unmount();
      localStorage.clear();
      restoreFullBackup(serialized);
      app = await mount();
      expect(loadProductivity().behaviorDays![0]).toEqual(original);
    }
    await app.analytics();
    expect(app.renderer.root.findByType(BehaviorScorePanel).props.days).toHaveLength(1);
    await at(90 * MINUTE + 456);
    await app.action("onResumeOffDuty");
    expect(app.renderer.toJSON()).not.toBeNull();
    expect(app.display().state.mode).toBe("working");
    expect(app.renderer.root.findByType(CheckInControl).props.store.behaviorDays).toHaveLength(1);
    await at(91 * MINUTE + 789);
    const reopened = loadProductivity().behaviorDays!;
    expect(reopened).toHaveLength(1);
    expect(reopened[0]).toMatchObject({ date: original.date, startedAt: original.startedAt, final: false });
    expect(reopened[0].behaviorScore?.metrics.focusMinutes).toBeGreaterThan(original.behaviorScore!.metrics.focusMinutes);
    expect(app.renderer.root.findByType(BehaviorScorePanel).props.days).toEqual(reopened);
    expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!).mode).toBe("working");
    expect(() => createFullBackup()).not.toThrow();
  });
});

describe("Resume Work with pre-Behavior history", () => {
  test.each([false, true])("legacy history renders and resumes after same-day Off Duty (reload=%s)", async reload => {
    const { store, state } = legacyHistory();
    restoreFullBackup(JSON.stringify({ version: 1, productivity: store, timerState: state, localStorage: {} }));
    let app = await mount();
    await app.analytics();
    expect(app.display().state.mode).toBe("off_duty");
    await app.action("onResumeOffDuty");
    await at(60 * MINUTE);
    await app.action("onOffDuty");
    expect(loadProductivity().behaviorDays).toHaveLength(1);
    if (reload) {
      const serialized = JSON.stringify(createFullBackup());
      app.unmount();
      localStorage.clear();
      restoreFullBackup(serialized);
      app = await mount();
      await app.analytics();
    }
    await at(90 * MINUTE);
    await app.action("onResumeOffDuty");
    await at(120 * MINUTE);
    expect(app.display().state).toMatchObject({ mode: "working", totalWorkTime: 0, totalBreakTime: 0 });
    expect(app.renderer.toJSON()).not.toBeNull();
    const persisted = loadProductivity();
    expect(persisted.behaviorDays).toHaveLength(1);
    expect(app.renderer.root.findByType(BehaviorScorePanel).props.days).toEqual(persisted.behaviorDays);
    expect(app.renderer.root.findByType(CheckInControl).props.store.behaviorDays).toEqual(persisted.behaviorDays);
    expect(persisted.timelineEvents.slice(0, store.timelineEvents.length)).toEqual(store.timelineEvents);
    expect(persisted.sessionHistory?.slice(0, store.sessionHistory!.length)).toEqual(store.sessionHistory);
    expect(persisted.sessionHistory).toHaveLength(store.sessionHistory!.length + 2);
    expect(persisted.tasks[0].actualFocusMinutes).toBe(117);
    expect(() => createFullBackup()).not.toThrow();
  });
});
