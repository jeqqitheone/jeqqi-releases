import React, { useState } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { BehaviorDay, SessionRecord } from "../src/shared/types.ts";
import { CheckInControl } from "../src/frontend/components/CheckInControl.tsx";
import { BehaviorScorePanel } from "../src/frontend/components/BehaviorScorePanel.tsx";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { analyzeData } from "../src/frontend/utils/data-analysis.ts";
import { scoreBehaviorSession } from "../src/frontend/utils/behavior-score.ts";
import { appendProductivityEvent, commitFocus, hasCheckedInToday, loadProductivity, longestManualStreak, manualStreakLength, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { MINUTE, T0, productivity, timer } from "./fixtures.ts";

const renderers = new Set<ReactTestRenderer>();
afterEach(() => {
  act(() => { for (const renderer of renderers) renderer.unmount(); });
  renderers.clear();
});

function mount(element: React.ReactElement): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(element); });
  renderers.add(renderer);
  return renderer;
}

function content(renderer: ReactTestRenderer): string {
  return renderer.root.findAll(node => typeof node.type === "string")
    .flatMap(node => node.children.filter(child => typeof child === "string")).join("");
}

function openView(renderer: ReactTestRenderer, name: string): void {
  act(() => { renderer.root.findAllByType("button").filter(button => button.props.children === name)[0].props.onClick(); });
}

function scored(index: number, total = 100): BehaviorDay {
  const local = new Date(T0); local.setDate(local.getDate() - index);
  const date = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
  const taskSwitches = total >= 68 ? 0 : 3;
  const debtRecovery = total === 100 ? 20 : 18;
  const taskStability = 15 - taskSwitches * 3;
  const breakDiscipline = total - 25 - debtRecovery - taskStability - 10;
  const maxDebt = 30 - breakDiscipline;
  return {
    aggregation: "day", date, final: true,
    startedAt: new Date(T0 - (index + 1) * 100 * MINUTE).toISOString(),
    endedAt: new Date(T0 - index * 100 * MINUTE).toISOString(),
    behaviorScore: {
      version: 1, total, breakDiscipline, focusContinuity: 25,
      debtRecovery, taskStability, workRestBalance: 10,
      computedAt: new Date(T0 - index * 100 * MINUTE).toISOString(),
      metrics: {
        focusMinutes: 60, breakMinutes: 10, awayCount: 2, maxDebtMinutes: maxDebt,
        endDebtMinutes: 0, microFocusSegments: 0, taskSwitches, longestWorkMinutes: 60,
      },
    },
  };
}

describe("Manual check-in controls", () => {
  test("imported Focus neither creates check-ins nor changes the visible manual streak", () => {
    const store = productivity({
      checkInDates: ["2026-09-30", "2026-10-01"],
      segments: Array.from({ length: 25 }, (_, index) => ({
        taskId: null,
        startedAt: new Date(T0 - (index + 1) * 1440 * MINUTE).toISOString(),
        endedAt: new Date(T0 - (index + 1) * 1440 * MINUTE + 180 * MINUTE).toISOString(),
      })),
    });
    saveProductivity(store);
    const loaded = loadProductivity();
    expect(loaded.checkInDates).toEqual(["2026-09-30", "2026-10-01"]);
    expect(manualStreakLength(loaded, new Date(T0))).toBe(2);
    expect(longestManualStreak(loaded)).toBe(2);
    const renderer = mount(<CheckInControl store={loaded} setStore={() => {}} now={T0} />);
    expect(content(renderer)).toContain("Check-in streak: 2 days · longest 2");
  });

  test("two placements share the existing check-in action and reload preserves the logged date", () => {
    saveProductivity(productivity({ checkInDates: ["2026-09-30"] }));
    function Harness() {
      const [store, setStore] = useState(loadProductivity);
      return <><CheckInControl store={store} setStore={setStore} now={T0} /><CheckInControl store={store} setStore={setStore} now={T0} /></>;
    }
    const renderer = mount(<Harness />);
    expect(renderer.root.findAllByType("button").map(button => button.props["aria-label"])).toEqual(["Log Today", "Log Today"]);
    renderer.root.findAllByType("button").forEach(button => {
      expect(button.props.type).toBe("button");
      expect(button.props.title).toBe("Log Today");
      expect(button.findByType("span").props["aria-hidden"]).toBe("true");
      expect(button.findByType("span").children).toEqual(["🔥"]);
    });
    act(() => { renderer.root.findAllByType("button")[0].props.onClick(); });
    expect(renderer.root.findAllByType("button").map(button => button.props["aria-label"])).toEqual(["Today Logged", "Today Logged"]);
    expect(renderer.root.findAllByType("button").every(button => button.props.disabled)).toBe(true);
    act(() => { renderer.root.findAllByType("button")[0].props.onClick(); });
    expect(loadProductivity().timelineEvents.filter(event => event.type === "check_in_logged")).toHaveLength(1);
    expect(hasCheckedInToday(loadProductivity(), new Date(T0))).toBe(true);
    act(() => { renderer.unmount(); });
    renderers.delete(renderer);
    const reloaded = mount(<Harness />);
    expect(content(reloaded)).toContain("Check-in streak: 2 days · longest 2");
    expect(reloaded.root.findAllByType("button").map(button => button.props["aria-label"])).toEqual(["Today Logged", "Today Logged"]);
  });

  test("Today keeps the daily goal without duplicating the header check-in", () => {
    const store = productivity({ checkInDates: ["2026-09-30", "2026-10-01"] });
    const renderer = mount(<ProductivityHub store={store} setStore={() => {}} timerState={timer()} breakBalance={0} />);
    openView(renderer, "Dashboard");
    expect(content(renderer)).not.toContain("Goal streak");
    expect(content(renderer)).not.toContain("Longest goal streak");
    expect(content(renderer)).toContain("Daily focus goal: 2 h");
    expect(content(renderer)).not.toContain("Check-in streak:");
    expect(renderer.root.findAllByType(CheckInControl)).toHaveLength(0);
  });
});

describe("Behavior Score presentation", () => {
  test("segment-only historical Focus shows the specified no-score message", () => {
    const renderer = mount(<BehaviorScorePanel days={[]} />);
    expect(content(renderer)).toContain("Recent Behavior Score");
    expect(content(renderer)).toContain("Behavior Score will appear after your first Work period in the desktop app.");
    expect(content(renderer)).not.toContain("Not enough history");
  });

  test("recent and individual scores expose all components and descriptive session metrics", () => {
    const renderer = mount(<BehaviorScorePanel days={[scored(0, 95)]} />);
    const text = content(renderer);
    expect(text).toContain("95 / 100");
    expect(text).toContain("Excellent");
    expect(text).toContain("1 days analyzed");
    for (const label of ["Break discipline", "Focus continuity", "Debt recovery", "Task stability", "Work/rest balance"]) expect(text).toContain(label);
    expect(renderer.root.findAllByType("details").length).toBeGreaterThan(0);
    expect(text).toContain("Focus");
    expect(text).toContain("Away");
    expect(text).toContain("deepest Break debt");
    expect(text).toContain("task switches");
  });

  test("the recent metric ignores the Analytics date filter and replaces Rated focus", () => {
    const store = productivity({ behaviorDays: [scored(15, 90)] });
    const renderer = mount(<ProductivityHub store={store} setStore={() => {}} timerState={timer()} breakBalance={0} />);
    openView(renderer, "Dashboard");
    openView(renderer, "Analytics");
    expect(content(renderer)).toContain("Recent Behavior Score");
    expect(content(renderer)).toContain("90 / 100");
    expect(content(renderer)).not.toContain("Rated focus");
    openView(renderer, "Today");
    expect(content(renderer)).toContain("90 / 100");
    expect(content(renderer)).toContain("1 days analyzed");
  });

  test("trend is absent below twenty scores and shown for two full ten-session windows", () => {
    const short = mount(<BehaviorScorePanel days={Array.from({ length: 19 }, (_, index) => scored(index))} />);
    expect(content(short)).not.toContain("points vs. the previous 10 days");
    const enough = mount(<BehaviorScorePanel days={Array.from({ length: 20 }, (_, index) => scored(index, index < 10 ? 100 : 90))} />);
    expect(content(enough)).toContain("10 points vs. the previous 10 days");
  });

  test("older scored sessions retain accessible explanations after leaving the recent-ten window", () => {
    const renderer = mount(<BehaviorScorePanel days={Array.from({ length: 20 }, (_, index) => scored(index))} />);
    expect(content(renderer)).toContain("10 days analyzed");
    expect(renderer.root.findAllByType("details")).toHaveLength(21);
  });

  test.each([
    { total: 89.96, display: "89.9", label: "Strong" },
    { total: 90, display: "90", label: "Excellent" },
    { total: 79.96, display: "79.9", label: "Solid" },
    { total: 80, display: "80", label: "Strong" },
    { total: 69.96, display: "69.9", label: "Mixed" },
    { total: 70, display: "70", label: "Solid" },
    { total: 59.96, display: "59.9", label: "Needs attention" },
    { total: 60, display: "60", label: "Mixed" },
  ])("displayed $total score remains on the $label side of its label threshold", ({ total, display, label }) => {
    const session = scored(0, total);
    const renderer = mount(<BehaviorScorePanel days={[session]} />);
    expect(content(renderer)).toContain(`Recent Behavior${display} / 100${label}`);
    expect(content(renderer)).toContain(`Behavior Score: ${display} / 100 — ${label}`);
  });

  test("history removes manual-rating controls while preserving saved ratings and tags", () => {
    const store = productivity({ segments: [{
      taskId: null, startedAt: new Date(T0 - 30 * MINUTE).toISOString(), endedAt: new Date(T0).toISOString(),
      focusRating: 4, tags: ["studium"],
    }] });
    saveProductivity(store);
    const renderer = mount(<ProductivityHub store={store} setStore={() => {}} timerState={timer()} breakBalance={0} />);
    openView(renderer, "Task history");
    expect(renderer.root.findAllByProps({ "aria-label": "Focus rating" })).toHaveLength(0);
    expect(renderer.root.findAllByProps({ "aria-label": "Interval tags" })).toHaveLength(1);
    expect(loadProductivity().segments[0]).toMatchObject({ focusRating: 4, tags: ["studium"] });
  });

  test.each([
    { complete: true, expected: 15, switches: 0 },
    { complete: false, expected: 12, switches: 1 },
  ])("real Hub task selection scores task stability $expected when completion is $complete", ({ complete, expected, switches }) => {
    const initial = productivity({ openTaskStartedAt: T0 });
    initial.tasks.push({ ...initial.tasks[0], id: "task-2", title: "Studium secundum" });
    let current = appendProductivityEvent(initial, "focus_started", T0, { behaviorVersion: 1, balanceMinutes: 0, taskId: initial.activeTaskId });
    function Harness() {
      const [store, setStore] = useState(current);
      current = store;
      return <ProductivityHub store={store} setStore={setStore} timerState={timer({ mode: "working", workStartTime: T0 })} breakBalance={0} />;
    }
    const renderer = mount(<Harness />);
    vi.setSystemTime(T0 + 3 * MINUTE);
    const finishFirst = () => renderer.root.findAllByType("button").filter(button => button.props["aria-label"] === "Complete")[0].props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() });
    act(() => { complete && finishFirst(); });
    vi.setSystemTime(T0 + 4 * MINUTE);
    act(() => { renderer.root.findByProps({ "aria-label": "Select Studium secundum" }).props.onClick(); });
    expect(current.timelineEvents.filter(event => event.type === "task_changed")).toHaveLength(complete ? 2 : 1);
    const end = T0 + 20 * MINUTE;
    const finished = appendProductivityEvent(commitFocus(current, end), "focus_stopped", end,
      { behaviorVersion: 1, balanceMinutes: 0, taskId: current.activeTaskId, terminal: "session_complete" });
    const score = scoreBehaviorSession({
      id: "native:hub", intent: null, workTime: 20, breakTime: 0,
      startedAt: new Date(T0).toISOString(), endedAt: new Date(end).toISOString(), events: finished.timelineEvents,
      focusSegments: finished.segments,
    });
    expect(score?.taskStability).toBe(expected);
    expect(score?.metrics.taskSwitches).toBe(switches);
  });

  test.each([false, true])("real Hub auto-selection preserves subsequent genuine switches after completion=%s", complete => {
    const initial = productivity({ openTaskStartedAt: T0 });
    const first = initial.tasks[0];
    const next = { ...first, id: "task-next", title: "Studium sequens" };
    initial.tasks = complete ? [first, next] : [next];
    initial.activeTaskId = complete ? first.id : null;
    let current = appendProductivityEvent(initial, "focus_started", T0, { behaviorVersion: 1, balanceMinutes: 0, taskId: initial.activeTaskId });
    function Harness() {
      const [store, setStore] = useState(current);
      current = store;
      return <ProductivityHub store={store} setStore={setStore} timerState={timer({ mode: "working", workStartTime: T0 })} breakBalance={0} />;
    }
    const renderer = mount(<Harness />);
    vi.setSystemTime(T0 + MINUTE);
    act(() => { complete && renderer.root.findAllByType("button").filter(button => button.props["aria-label"] === "Complete")[0].props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }); });
    const openBeforeAdd = current.openTaskStartedAt;
    const segmentsBeforeAdd = structuredClone(current.segments);
    vi.setSystemTime(T0 + 2 * MINUTE);
    act(() => { renderer.root.findByProps({ placeholder: "Task title" }).props.onChange({ target: { value: "Studium novum" } }); });
    openView(renderer, "Add task");
    expect(current.tasks.find(task => task.id === current.activeTaskId)?.title).toBe("Studium novum");
    expect(current.openTaskStartedAt).toBe(T0 + 2 * MINUTE);
    expect(current.segments.slice(0, segmentsBeforeAdd.length)).toEqual(segmentsBeforeAdd);
    expect(current.segments.at(-1)).toMatchObject({ taskId: null, startedAt: new Date(openBeforeAdd!).toISOString(), endedAt: new Date(T0 + 2 * MINUTE).toISOString() });
    expect(current.timelineEvents.some(event => event.type === "task_changed" && event.metadata?.newTaskId === current.activeTaskId)).toBe(true);
    vi.setSystemTime(T0 + 3 * MINUTE);
    act(() => { renderer.root.findByProps({ "aria-label": "Select Studium sequens" }).props.onClick(); });
    const end = T0 + 20 * MINUTE;
    const finished = appendProductivityEvent(commitFocus(current, end), "focus_stopped", end,
      { behaviorVersion: 1, balanceMinutes: 0, taskId: current.activeTaskId, terminal: "session_complete" });
    const score = scoreBehaviorSession({
      id: "native:hub:auto", intent: null, workTime: 20, breakTime: 0,
      startedAt: new Date(T0).toISOString(), endedAt: new Date(end).toISOString(), events: finished.timelineEvents,
      focusSegments: finished.segments,
    });
    expect(score?.taskStability).toBe(12);
    expect(score?.metrics.taskSwitches).toBe(1);
  });

  test("the automatic analysis no longer presents legacy manual ratings", () => {
    const store = productivity({ segments: Array.from({ length: 3 }, (_, index) => ({
      taskId: null, startedAt: new Date(T0 - (index + 1) * 60 * MINUTE).toISOString(),
      endedAt: new Date(T0 - index * 60 * MINUTE).toISOString(), focusRating: 4 as const,
    })) });
    const summary = buildAnalyticsSummary(store, null, T0);
    expect(summary.ratings).toEqual({ count: 3, average: 4 });
    expect(JSON.stringify(analyzeData(store, "all", T0))).not.toContain("Self-rated focus");
  });
});
