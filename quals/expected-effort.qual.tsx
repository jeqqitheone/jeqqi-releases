import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { createTask, loadProductivity, saveProductivity, STORAGE_KEY } from "../src/frontend/utils/productivity.ts";
import { EFFORT_VALUES, effortLabel, migrateTaskEffort, readEffort } from "../src/frontend/utils/task-effort.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { persistAccounting, recoverAccounting } from "../src/frontend/utils/accounting-persistence.ts";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { productivity, timer } from "./fixtures.ts";

vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => false, invoke: vi.fn() }));
const labels = ["Trivial — almost no effort", "Very easy", "Easy", "Light-moderate", "Moderate", "Moderately demanding", "Hard", "Very demanding", "Extremely demanding", "Maximum effort"];
test.each(labels.map((label, index) => [index + 1, label] as const))("effort %s accepts its exact label %s", (value, label) => {
  expect(EFFORT_VALUES).toContain(value);
  expect(effortLabel(readEffort({ expectedEffort: value }))).toBe(label);
  expect(createTask("Task", "Work", 90, { expectedEffort: readEffort({ expectedEffort: value }) })).toMatchObject({ expectedEffort: value, estimateMinutes: 90 });
});
test.each([["Low", 3], ["Medium", 5], ["High", 8]] as const)("legacy %s migrates only effort to %s through load/save/export/restore", (priority, expectedEffort) => {
  const store = productivity(); const { expectedEffort: unused, ...rest } = store.tasks[0];
  const task = { ...rest, priority, userDetail: "Keep me" };
  const raw = { ...store, tasks: [task] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
  const backup = createFullBackup();
  expect((backup.productivity.tasks as unknown[])[0]).toEqual({ ...rest, userDetail: "Keep me", expectedEffort });
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual(raw);
  const loaded = loadProductivity();
  expect(loaded.tasks[0]).toEqual({ ...rest, userDetail: "Keep me", expectedEffort });
  saveProductivity(loaded);
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).tasks).toEqual(loaded.tasks);
  restoreFullBackup(JSON.stringify({ version: 1, productivity: raw, timerState: timer(), localStorage: {} }));
  expect(loadProductivity().tasks).toEqual(loaded.tasks);
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).tasks).toEqual(loaded.tasks);
});
test.each([0, 11, 1.5, "8", null, NaN, Infinity])("invalid effort %s fails instead of normalizing", value => {
  expect(() => readEffort({ expectedEffort: value })).toThrow("Invalid local data.");
  expect(() => migrateTaskEffort({ tasks: [{ expectedEffort: value, priority: "High" }] })).toThrow();
});
test("invalid persisted/backup effort fails before overwriting tasks or hiding errors", () => {
  const store = productivity(); const raw = { ...store, tasks: [{ ...store.tasks[0], expectedEffort: 0 }] };
  const content = JSON.stringify(raw); localStorage.setItem(STORAGE_KEY, content);
  expect(() => loadProductivity()).toThrow(); expect(() => createFullBackup()).toThrow();
  expect(() => restoreFullBackup(content)).toThrow(); expect(() => saveProductivity(raw as typeof store)).toThrow();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(content);
});
test("missing legacy field defaults to Moderate and unknown legacy values fail", () => {
  expect(readEffort({})).toBe(5);
  expect(() => readEffort({ priority: "Critical" })).toThrow();
  expect(readEffort({ expectedEffort: 10, priority: "Low" })).toBe(10);
});
test("numeric effort survives backup and accounting-journal recovery without changing time or wallet", () => {
  const store = productivity(); store.tasks[0].expectedEffort = 10;
  const state = timer({ savedBreakMinutes: 9 }); persistAccounting(store, state);
  const backup = createFullBackup(); restoreFullBackup(JSON.stringify(backup));
  expect(loadProductivity().tasks).toEqual(store.tasks);
  expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toEqual(state);
  const { expectedEffort: unused, ...rest } = store.tasks[0];
  localStorage.setItem("jeqqi.accountingTransaction", JSON.stringify({ version: 1, productivity: { ...store, tasks: [{ ...rest, priority: "High" }] }, state }));
  recoverAccounting(); expect(loadProductivity().tasks[0]).toEqual({ ...rest, expectedEffort: 8 });
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).tasks[0]).toEqual({ ...rest, expectedEffort: 8 });
});

const renderers: ReactTestRenderer[] = [];
afterEach(() => act(() => renderers.splice(0).forEach(r => r.unmount())));
function hub(store = productivity()) {
  let value = store; let r!: ReactTestRenderer;
  function Harness() { const [current, set] = React.useState(store); value = current; return <ProductivityHub store={current} setStore={set} timerState={timer()} breakBalance={9} />; }
  act(() => { r = create(<Harness />); }); renderers.push(r); return { r, store: () => value };
}
const rows = (r: ReactTestRenderer) => r.root.findAll(n => typeof n.type === "string" && n.props.className?.split(" ").includes("task-row"));
const text = (node: { children: unknown[] }): string => node.children.map(child => typeof child === "string" ? child : child !== null && typeof child === "object" && "children" in child ? text(child as { children: unknown[] }) : "").join("");
test("creation and expanded editing show exact effort labels independently of estimate and accounting", async () => {
  const app = hub(); const form = app.r.root.findByProps({ className: "task-create-form" });
  const slider = form.findByProps({ type: "range" });
  expect(slider.props).toMatchObject({ min: 1, max: 10, step: 1, value: 5, "aria-label": "Expected Effort" });
  await act(async () => {
    form.findByType("textarea").props.onChange({ target: { value: "New task" } });
    form.findByProps({ placeholder: "Estimate (e.g. 1h 30m)" }).findByType("input").props.onInput({ target: { value: "6h" } });
    slider.props.onChange({ target: { value: "8" } });
  });
  expect(text(form.findByType("output"))).toBe("8/10 · Very demanding");
  await act(async () => form.findAllByType("button").find(n => n.props.children === "Add task")!.props.onClick());
  const added = app.store().tasks.find(task => task.title === "New task")!;
  expect(added).toMatchObject({ expectedEffort: 8, estimateMinutes: 360, actualFocusMinutes: 0, status: "open" });
  const row = rows(app.r).find(row => text(row).includes("New task"))!;
  expect(text(row.findByProps({ className: "task-summary" }))).toContain("Effort 8/10 · Very demanding");
  expect(row.findByType("details").props.open).toBe(false);
  await act(async () => row.findByType("summary").props.onClick({ preventDefault: vi.fn() }));
  expect(row.findByType("details").props.open).toBe(true);
  const prior = structuredClone(app.store());
  await act(async () => row.findByProps({ type: "range" }).props.onChange({ target: { value: "1" } }));
  expect(app.store()).toEqual({ ...prior, tasks: prior.tasks.map(task => task.id === added.id ? { ...task, expectedEffort: 1 } : task) });
  expect(text(row.findByType("output"))).toBe("1/10 · Trivial — almost no effort");
  expect(text(row.findByType("details"))).toContain("Expected Effort");
  expect(localStorage.getItem("jeqqi.timerState")).toBeNull();
});
test("numeric effort filtering/sorting keeps due/estimate independent and removes priority UI", async () => {
  const store = productivity(); store.tasks = [3, 5, 8].map((value, index) => ({ ...store.tasks[0], expectedEffort: readEffort({ expectedEffort: value }), id: `task-${index}`, title: `Task ${value}`, estimateMinutes: 100 - value, dueDate: `2026-10-0${index + 1}` }));
  const app = hub(store);
  await act(async () => app.r.root.findByProps({ "aria-label": "Sort" }).props.onClick());
  await act(async () => app.r.root.findByProps({ "aria-label": "Sort rule 1" }).props.onChange({ target: { value: "effort-high" } }));
  expect(rows(app.r).map(row => text(row.findByType("strong")))).toEqual(["Task 3", "Task 8", "Task 5"]);
  await act(async () => app.r.root.findByProps({ "aria-label": "Filter" }).props.onClick());
  await act(async () => app.r.root.findByProps({ "aria-label": "Maximum Expected Effort" }).props.onChange({ target: { value: "5" } }));
  await act(async () => app.r.root.findByProps({ "aria-label": "Minimum Expected Effort" }).props.onChange({ target: { value: "5" } }));
  expect(rows(app.r)).toHaveLength(1); expect(text(rows(app.r)[0])).toContain("Task 5");
  expect(text(app.r.root)).not.toMatch(/priorit|\bLow\b|\bMedium\b|\bHigh\b/i);
  expect(app.store()).toEqual(store);
});
