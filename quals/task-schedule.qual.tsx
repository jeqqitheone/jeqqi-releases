import { activateRewards } from "../src/frontend/utils/rewards.ts";
import React from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { taskSchedule } from "../src/frontend/utils/task-schedule.ts";
import { loadProductivity, type ProductivityStore } from "../src/frontend/utils/productivity.ts";
import { MINUTE, T0, productivity, timer } from "./fixtures.ts";

const renderers: ReactTestRenderer[] = [];
afterEach(() => act(() => renderers.splice(0).forEach(r => r.unmount())));
const date = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const time = (at: number) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
function mount(deadline: number | null = T0 + 30 * MINUTE, active = true) {
  const store = productivity();
  store.tasks[0] = { ...store.tasks[0], actualFocusMinutes: 30,
    dueDate: deadline === null ? null : date(deadline), dueTime: deadline === null ? null : time(deadline),
    subtasks: [{ id: "subtask", title: "Pars", completed: false, order: 0 }] };
  store.tasks = active ? store.tasks : [...store.tasks, { ...store.tasks[0], id: "active-other", title: "Other task" }];
  store.activeTaskId = active ? store.tasks[0].id : "active-other";
  let current = store;
  function Harness() {
    const [value, setValue] = React.useState(store);
    current = value;
    return <ProductivityHub store={value} setStore={setValue} timerState={timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0 })} breakBalance={0} />;
  }
  let r!: ReactTestRenderer;
  act(() => { r = create(<Harness />); });
  renderers.push(r);
  return { r, store: () => current };
}
const row = (r: ReactTestRenderer) => r.root.findAll(n => n.props.className?.split(" ").includes("task-row")).find(n => n.findAllByProps({ "aria-label": "Select Opus" }).length > 0)!;
const badge = (n: ReactTestInstance) => n.findByProps({ className: "task-schedule-badge" });
const bar = (n: ReactTestInstance) => n.findByProps({ className: "task-progress-fill" });
const metadata = (n: ReactTestInstance) => n.findByProps({ className: "task-deadline-metadata" }).findAllByType("dd").map(d => d.children.join(""));
function consistent(r: ReactTestRenderer) {
  const active = r.root.findByProps({ className: "active-task-panel" });
  const task = row(r);
  expect(badge(active).children).toEqual(badge(task).children);
  expect(badge(active).props["data-status"]).toBe(badge(task).props["data-status"]);
  expect(active.findByProps({ className: "task-deadline-metadata" }).findAllByType("dd")[0].props.title ?? "—").toBe(metadata(task)[0]);
  expect(metadata(active).slice(1)).toEqual(metadata(task).slice(1));
  expect(bar(active).props).toEqual(bar(task).props);
  return active;
}
function edit(r: ReactTestRenderer, label: "Due date" | "Due time", value: string) {
  act(() => row(r).findByProps({ "aria-label": label }).props.onChange({ target: { value } }));
}

test.each([
  [null, "No due date", "neutral", undefined],
  [T0 + 300 * MINUTE, "On track", "on-track", 120],
  [T0 + 60 * MINUTE, "Tight", "tight", 10],
  [T0 + 40 * MINUTE, "Tight", "tight", 0],
  [T0 + 30 * MINUTE, "Projected late", "projected-late", 0],
  [T0 - MINUTE, "Past due", "past-due", 0],
])("deadline %s renders %s consistently without changing progress width", (deadline, label, tone, hue) => {
  const app = mount(deadline);
  const active = consistent(app.r);
  expect(badge(active).children).toEqual([label]);
  expect(badge(active).props["data-status"]).toBe(tone);
  expect(bar(active).props.style).toMatchObject({ width: "50%", "--schedule-hue": hue });
  expect(bar(active).props["data-scheduled"]).toBe(deadline !== null);
});

test.each([true, false])("due date edits save and recalculate immediately (active=%s)", active => {
  const app = mount(undefined, active); const before = structuredClone(app.store());
  expect(badge(row(app.r)).children).toEqual(["Projected late"]);
  const nextDate = date(T0 + 1440 * MINUTE);
  edit(app.r, "Due date", nextDate);
  expect(badge(row(app.r)).children).toEqual(["On track"]);
  expect(metadata(row(app.r))[0]).toContain("October 2, 2026");
  expect(metadata(row(app.r))[2]).toMatch(/^\+/);
  expect(bar(row(app.r)).props.style).toMatchObject({ width: "50%", "--schedule-hue": 120 });
  const expected: ProductivityStore = { ...before, tasks: before.tasks.map(task => task.id === before.tasks[0].id ? { ...task, dueDate: nextDate } : task) };
  expect(app.store()).toEqual(expected);
  expect(loadProductivity()).toEqual(activateRewards(expected, Date.now()));
  active && consistent(app.r);
  expect(metadata(row(app.r))[1]).toBe(new Date(T0 + 40 * MINUTE).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }));
});

test.each([true, false])("due time edits save and recalculate immediately (active=%s)", active => {
  const app = mount(undefined, active); const before = structuredClone(app.store());
  const nextTime = time(T0 + 300 * MINUTE);
  edit(app.r, "Due time", nextTime);
  expect(badge(row(app.r)).children).toEqual(["On track"]);
  expect(metadata(row(app.r))[2]).toBe("+4 h 20 min");
  expect(bar(row(app.r)).props.style).toMatchObject({ width: "50%", "--schedule-hue": 120 });
  const expected = { ...before, tasks: before.tasks.map(task => task.id === before.tasks[0].id ? { ...task, dueTime: nextTime } : task) };
  expect(app.store()).toEqual(expected);
  expect(loadProductivity()).toEqual(activateRewards(expected, Date.now()));
});

test("estimate edits immediately recalculate projection, margin, status and completion width", () => {
  const app = mount(T0 + 200 * MINUTE);
  const click = (label: string) => act(() => app.r.root.findAllByType("button").find(n => n.props.children === label || n.props["aria-label"] === label)!.props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }));
  click("Edit estimate");
  act(() => app.r.root.findByProps({ placeholder: "e.g. 1h 30m" }).props.onChange("210"));
  click("Save estimate");
  const active = consistent(app.r);
  expect(badge(active).children).toEqual(["Projected late"]);
  expect(metadata(active)[2]).toBe("-1 h 20 min");
  expect(bar(active).props.style).toMatchObject({ width: `${30 / 240 * 100}%`, "--schedule-hue": 0 });
  expect(app.store().tasks[0].estimateMinutes).toBe(240);
});

test("the existing refresh crosses the actual deadline without edits or switching views", () => {
  const app = mount(T0 + MINUTE); const before = structuredClone(app.store());
  expect(badge(consistent(app.r)).children).toEqual(["Projected late"]);
  act(() => vi.advanceTimersByTime(MINUTE));
  expect(badge(consistent(app.r)).children).toEqual(["Projected late"]);
  act(() => vi.advanceTimersByTime(1000));
  expect(badge(consistent(app.r)).children).toEqual(["Past due"]);
  expect(app.store()).toEqual(before);
});

test("completed tasks stay archived and never acquire a new live overdue status", () => {
  const app = mount(T0 + MINUTE);
  const click = (label: string) => act(() => app.r.root.findAllByType("button").find(n => n.props.children === label || n.props["aria-label"] === label)!.props.onClick({ preventDefault: vi.fn(), stopPropagation: vi.fn() }));
  click("Complete");
  const completed = structuredClone(app.store().tasks[0]);
  click("Task history");
  act(() => vi.advanceTimersByTime(2 * MINUTE));
  expect(app.r.root.findAllByProps({ className: "task-schedule-badge" })).toHaveLength(0);
  expect(app.store().tasks[0]).toEqual(completed);
  expect(completed).toMatchObject({ status: "completed", completedAt: new Date(T0).toISOString() });
  expect(JSON.stringify(app.r.toJSON())).toContain("Reopen Task");
});


test("the shared helper preserves a paused projection while actual deadline time continues", () => {
  const task = { ...productivity().tasks[0], actualFocusMinutes: 30, dueDate: date(T0), dueTime: time(T0 + MINUTE) };
  const state = timer({ mode: "tracking_paused", trackingPausedAt: T0 });
  const before = taskSchedule(task, 30, state, 0, T0);
  const after = taskSchedule(task, 30, state, 0, T0 + 2 * MINUTE);
  expect(before).toMatchObject({ projected: T0 + 40 * MINUTE, margin: -39, label: "Projected late" });
  expect(after).toMatchObject({ projected: before.projected, margin: before.margin, label: "Past due" });
});

test("missing projections retain neutral upcoming copy until the actual deadline passes", () => {
  const task = { ...productivity().tasks[0], dueDate: date(T0), dueTime: time(T0 + MINUTE) };
  for (const [current, state] of [[task, timer({ mode: "off_duty" })], [{ ...task, estimateMinutes: null }, timer()]] as const) {
    expect(taskSchedule(current, 30, state, 0, T0)).toMatchObject({ projected: null, margin: null, tone: "neutral", label: "Upcoming" });
    expect(taskSchedule(current, 30, state, 0, T0 + 2 * MINUTE)).toMatchObject({ projected: null, margin: null, tone: "past-due", label: "Past due" });
  }
});

test("a date without a time retains the existing 23:59 deadline", () => {
  const task = { ...productivity().tasks[0], dueDate: date(T0), dueTime: null };
  const end = new Date(task.dueDate + "T23:59").getTime();
  expect(taskSchedule(task, 30, timer(), 0, end)).toMatchObject({ deadline: end, tone: "projected-late" });
  expect(taskSchedule(task, 30, timer(), 0, end + 1)).toMatchObject({ deadline: end, tone: "past-due" });
});
