import { expect, test } from "vitest";
import { moveBefore, reorderSubtasks, reorderTasks, reorderVisibleTasks } from "../src/frontend/utils/task-order.ts";
import { browserDefaults, queryTasks, validateBrowser, saveBrowser, loadBrowser } from "../src/frontend/utils/task-browser.ts";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { productivity, T0 } from "./fixtures.ts";

test("ordering rejects invalid identities, duplicate identities and self-moves without corrupting data", () => {
  expect(moveBefore(["a", "b", "c"], "c", "a")).toEqual(["c", "a", "b"]);
  expect(moveBefore(["a", "b", "c"], "a", "c")).toEqual(["b", "a", "c"]);
  expect(moveBefore(["a", "b"], "a", "a")).toEqual(["a", "b"]);
  expect(() => moveBefore(["a", "a"], "a", "a")).toThrow();
  expect(() => moveBefore(["a", "b"], "unknown", "b")).toThrow();
});

test("rearranging a filtered period preserves every hidden task's manual position", () => {
  const store = productivity();
  store.tasks = ["a", "hidden", "b", "other-period", "c"].map((id, manualOrder) => ({ ...store.tasks[0], id, manualOrder }));
  const next = reorderVisibleTasks(store, ["c", "a", "b"], T0);
  expect(queryTasks(next, { ...browserDefaults(), sort: ["manual"] }, T0).map(task => task.id)).toEqual(["c", "hidden", "a", "other-period", "b"]);
  expect(next.tasks.find(task => task.id === "hidden")!.manualOrder).toBe(1);
  expect(next.tasks.find(task => task.id === "other-period")!.manualOrder).toBe(3);
});

test("reordering completed subtasks preserves everything except explicit order, without new history", () => {
  const store = productivity();
  store.tasks[0].subtasks = ["a", "b", "c"].map((id, order) => ({ id, title: id, order, completed: id === "c" }));
  const next = reorderSubtasks(store, store.tasks[0].id, ["c", "a", "b"], T0);
  expect(next.tasks[0].subtasks.map(item => item.id)).toEqual(["c", "a", "b"]);
  expect(next.tasks[0].subtasks[0]).toEqual({ ...store.tasks[0].subtasks[2], order: 0 });
  expect({ ...next, tasks: store.tasks }).toEqual(store);
  saveProductivity(next);
  expect(loadProductivity().tasks[0].subtasks).toEqual(next.tasks[0].subtasks);
  expect(() => reorderSubtasks(store, store.tasks[0].id, ["a", "b"], T0)).toThrow();
});

test("Manual sort persists across reload and automatic sorts without changing rewards, focus or task details", () => {
  const store = productivity();
  store.tasks = ["a", "b", "c"].map((id, index) => ({ ...store.tasks[0], id, title: id, expectedEffort: (index + 1) as 1 | 2 | 3 }));
  const next = reorderTasks(store, ["c", "a", "b"], T0);
  expect(next.tasks.map(({ manualOrder, ...task }) => task)).toEqual(store.tasks);
  expect({ ...next, tasks: store.tasks }).toEqual(store);
  const prefs = { ...browserDefaults(), sort: ["manual" as const] };
  saveProductivity(next); saveBrowser(prefs);
  const ids = (sort: typeof prefs.sort | ["effort-low"]) => queryTasks(loadProductivity(), { ...prefs, sort }, T0).map(task => task.id);
  expect(ids(loadBrowser().preferences.sort as typeof prefs.sort)).toEqual(["c", "a", "b"]);
  expect(ids(["effort-low"])).toEqual(["a", "b", "c"]);
  expect(ids(["manual"])).toEqual(["c", "a", "b"]);
  expect(() => validateBrowser({ ...prefs, sort: ["manual", "newest"] })).toThrow();
  expect(() => reorderTasks(store, ["a", "b", "c", "c"], T0)).toThrow();
});
