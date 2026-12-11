import React, { useState, type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, describe, expect, test, vi } from "vitest";
import { TimerContainer } from "../src/frontend/components/TimerContainer.tsx";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import {
  actualFocusMinutes, beginFocus, commitFocus, loadProductivity,
  saveProductivity,
} from "../src/frontend/utils/productivity.ts";
import { loadState, saveState } from "../src/frontend/utils/state-persistence.ts";
import { MINUTE, T0, TASK_ID, productivity, timer } from "./fixtures.ts";

vi.mock("../src/frontend/components/TimerDisplay.tsx", () => ({ TimerDisplay: () => null }));
vi.mock("../src/frontend/components/AdaptivePrompt.tsx", () => ({ AdaptivePrompt: () => null }));
vi.mock("../src/frontend/components/SessionStats.tsx", () => ({ SessionStatsDisplay: () => null }));
vi.mock("../src/frontend/utils/event-log.ts", () => ({ logEvent: vi.fn() }));
vi.mock("../src/frontend/utils/history-api.ts", () => ({ archiveSession: vi.fn(), fetchNudges: vi.fn() }));
vi.mock("../src/frontend/utils/tagtime-scheduler.ts", () => ({ startTagTimeScheduler: vi.fn() }));
vi.mock("../src/frontend/utils/notification-service.ts", () => ({ notificationService: { notify: vi.fn() } }));

const renderers: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => { renderers.splice(0).forEach((renderer) => renderer.unmount()); });
});

// The harness connects the real focus functions the same way App.handleFocusBoundary does.
// TimerContainer itself decides whether and when to emit each boundary.
function mount(initialState = timer(), initialStore = productivity()) {
  let state = initialState;
  let store = initialStore;
  const boundary = vi.fn((kind: "start" | "stop", at: number) => {
    store = kind === "start" ? beginFocus(store, at) : commitFocus(store, at);
  });
  function Harness() {
    const [current, setState] = useState(initialState);
    state = current;
    return React.createElement(TimerContainer, {
      state: current,
      setState,
      showNotification: vi.fn(),
      onFocusBoundary: boundary,
      tasks: store.tasks,
      activeTaskId: store.activeTaskId,
      onTaskChange: vi.fn(),
      onboarding: {
        isLoaded: true, has: () => true, complete: vi.fn(),
        isTipVisible: () => false, dismissTip: vi.fn(),
      },
    });
  }
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(React.createElement(Harness)); });
  renderers.push(renderer);
  const display = () => renderer.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;
  return {
    state: () => state,
    store: () => store,
    balance: () => display().savedBreakMinutes,
    elapsed: () => display().currentSessionTime,
    focus: () => actualFocusMinutes(store, TASK_ID),
    boundary,
    action: (name: "onStartWork" | "onTakeBreak" | "onResumeWork" | "onPause" | "onResumePausedWork" | "onOffDuty" | "onResumeOffDuty") => {
      act(() => { display()[name](); });
    },
    unmount: () => { act(() => { renderer.unmount(); }); },
  };
}

// Jump the clock, then run one display tick; never replay the elapsed interval.
function at(minutes: number): void {
  vi.setSystemTime(T0 + minutes * MINUTE - 1000);
  act(() => { vi.advanceTimersByTime(1000); });
}

describe("TimerContainer balance and task focus", () => {
  test.each([
    { minutes: 6, balance: -3 },
    { minutes: 15, balance: 0 },
    { minutes: 24, balance: 3 },
  ])("Work repays debt and advances focus after $minutes minutes", ({ minutes, balance }) => {
    const app = mount(timer({ savedBreakMinutes: -5 }));
    app.action("onStartWork");
    at(minutes);
    expect(app.balance()).toBe(balance);
    expect(app.focus()).toBe(7 + minutes);
    expect(app.store().tasks[0].actualFocusMinutes).toBe(7);
    app.action("onPause");
    expect(app.state().savedBreakMinutes).toBe(balance);
    expect(app.state().totalWorkTime).toBe(minutes);
    expect(app.store().tasks[0].actualFocusMinutes).toBe(7 + minutes);
    expect(app.store().openTaskStartedAt).toBeNull();
    expect(app.boundary.mock.calls.map(call => call.slice(0, 2))).toEqual([["start", T0], ["stop", T0 + minutes * MINUTE]]);
    expect(app.boundary.mock.calls[0][3]).toMatchObject({ mode: "working", breakFraction: 1 / 3, sessionStartedAt: T0 });
  });

  test("Break consumes through zero without advancing task focus", () => {
    const app = mount();
    app.action("onStartWork");
    at(9);
    app.action("onTakeBreak");
    at(14);
    expect(app.balance()).toBe(-1);
    expect(app.focus()).toBe(16);
    expect(app.elapsed()).toBe(5 * 60);
    app.action("onResumeWork");
    expect(app.state()).toMatchObject({ savedBreakMinutes: -1, totalBreakTime: 5, totalWorkTime: 9 });
    expect(app.store().openTaskStartedAt).toBe(T0 + 14 * MINUTE);
    at(20);
    expect(app.balance()).toBe(1);
    expect(app.focus()).toBe(22);
  });

  test("Away commits preceding Work, then neither changes balance nor advances focus", () => {
    const app = mount(timer({ savedBreakMinutes: -5 }));
    app.action("onStartWork");
    at(9);
    app.action("onPause");
    expect(app.state()).toMatchObject({ mode: "paused", savedBreakMinutes: -2, totalWorkTime: 9 });
    expect(app.store().openTaskStartedAt).toBeNull();
    at(129);
    expect(app.balance()).toBe(-2);
    expect(app.focus()).toBe(16);
    expect(app.elapsed()).toBe(0);
    app.action("onResumePausedWork");
    at(135);
    app.action("onPause");
    expect(app.state()).toMatchObject({ savedBreakMinutes: 0, totalWorkTime: 15, totalBreakTime: 0 });
    expect(app.focus()).toBe(22);
    expect(app.store().segments).toHaveLength(2);
    expect(app.store().segments[1].startedAt).toBe(new Date(T0 + 129 * MINUTE).toISOString());
  });

  test.each([5, -5])("Off Duty preserves balance/debt %i and stops focus until return", (balance) => {
    const app = mount(timer({ savedBreakMinutes: balance }));
    app.action("onStartWork");
    at(9);
    app.action("onOffDuty");
    expect(app.state()).toMatchObject({ mode: "off_duty", savedBreakMinutes: balance + 3, totalWorkTime: 9 });
    expect(app.store().openTaskStartedAt).toBeNull();
    at(129);
    expect(app.balance()).toBe(balance + 3);
    expect(app.focus()).toBe(16);
    expect(app.elapsed()).toBe(0);
    app.action("onResumeOffDuty");
    expect(app.state().savedBreakMinutes).toBe(balance + 3);
    expect(app.state().sessionStartedAt).toBe(T0 + 129 * MINUTE);
    at(135);
    app.action("onPause");
    expect(app.state()).toMatchObject({ savedBreakMinutes: balance + 5, totalWorkTime: 6, totalBreakTime: 0 });
    expect(app.focus()).toBe(22);
    expect(app.store().segments[1].startedAt).toBe(new Date(T0 + 129 * MINUTE).toISOString());
  });

  test("Break -> Off Duty commits the live balance before clearing its timestamp", () => {
    const app = mount();
    app.action("onStartWork");
    at(9);
    app.action("onTakeBreak");
    at(14);
    const balanceBefore = app.balance();
    expect(balanceBefore).toBe(-1);
    expect(app.focus()).toBe(16);
    app.action("onOffDuty");
    expect(app.store().openTaskStartedAt).toBeNull();
    expect(app.focus()).toBe(16);
    expect(app.state()).toMatchObject({
      mode: "off_duty", breakStartTime: null, savedBreakMinutes: balanceBefore, totalBreakTime: 5,
    });
  });
});

describe("Timestamp-based local reconstruction", () => {
  async function reconstruct(app: ReturnType<typeof mount>) {
    const state = app.state();
    const store = app.store();
    expect((await saveState(state)).success).toBe(true);
    saveProductivity(store);
    app.unmount();
    const restoredState = await loadState();
    expect(restoredState).toEqual(state);
    expect(restoredState).not.toBe(state);
    expect(restoredState).not.toBeNull();
    const restoredStore = loadProductivity();
    expect(restoredStore).toEqual(store);
    expect(restoredStore).not.toBe(store);
    return mount(restoredState!, restoredStore);
  }

  test("Work reconstruction uses the original timestamps, including fractional minutes", async () => {
    const original = mount(timer({ savedBreakMinutes: -5 }));
    original.action("onStartWork");
    at(6);
    const restored = await reconstruct(original);
    at(24.5);
    expect(restored.state().workStartTime).toBe(T0);
    expect(restored.store().openTaskStartedAt).toBe(T0);
    expect(restored.elapsed()).toBe(24.5 * 60);
    expect(restored.balance()).toBeCloseTo(-5 + 24.5 / 3, 10);
    expect(restored.focus()).toBe(31.5);
    restored.action("onTakeBreak");
    expect(restored.state().totalWorkTime).toBe(24.5);
    expect(restored.state().savedBreakMinutes).toBeCloseTo(-5 + 24.5 / 3, 10);
    expect(restored.store().tasks[0].actualFocusMinutes).toBe(31.5);
    expect(restored.store().segments).toHaveLength(1);
  });

  test("Break reconstruction consumes all elapsed time once, including debt", async () => {
    const original = mount();
    original.action("onStartWork");
    at(9);
    original.action("onTakeBreak");
    at(10);
    const restored = await reconstruct(original);
    at(14.5);
    expect(restored.state().breakStartTime).toBe(T0 + 9 * MINUTE);
    expect(restored.balance()).toBe(-1.5);
    expect(restored.elapsed()).toBe(5.5 * 60);
    expect(restored.focus()).toBe(16);
    restored.action("onResumeWork");
    expect(restored.state()).toMatchObject({ savedBreakMinutes: -1.5, totalBreakTime: 5.5, totalWorkTime: 9 });
    at(17.5);
    restored.action("onTakeBreak");
    expect(restored.state()).toMatchObject({ savedBreakMinutes: -0.5, totalBreakTime: 5.5, totalWorkTime: 12 });
    expect(restored.focus()).toBe(19);
  });

  test.each([
    { mode: "Away", stop: "onPause", resume: "onResumePausedWork", balance: 5 },
    { mode: "Away", stop: "onPause", resume: "onResumePausedWork", balance: -5 },
    { mode: "Off Duty", stop: "onOffDuty", resume: "onResumeOffDuty", balance: 5 },
    { mode: "Off Duty", stop: "onOffDuty", resume: "onResumeOffDuty", balance: -5 },
  ] as const)("$mode reconstruction preserves balance $balance and excludes inactive time", async ({ stop, resume, balance }) => {
    const original = mount(timer({ savedBreakMinutes: balance }));
    original.action("onStartWork");
    at(9);
    original.action(stop);
    at(10);
    const restored = await reconstruct(original);
    at(129);
    expect(restored.balance()).toBe(balance + 3);
    expect(restored.elapsed()).toBe(0);
    expect(restored.focus()).toBe(16);
    expect(restored.store().openTaskStartedAt).toBeNull();
    restored.action(resume);
    expect(restored.state().sessionStartedAt).toBe(resume === "onResumeOffDuty" ? T0 + 129 * MINUTE : T0);
    expect(restored.state().savedBreakMinutes).toBe(balance + 3);
    at(135);
    restored.action("onPause");
    expect(restored.state()).toMatchObject({ savedBreakMinutes: balance + 5, totalWorkTime: resume === "onResumeOffDuty" ? 6 : 15, totalBreakTime: 0 });
    expect(restored.focus()).toBe(22);
    expect(restored.store().segments).toHaveLength(2);
  });
});
