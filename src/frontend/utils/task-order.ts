import { assertLocal } from "./local-records.ts";
import { type ProductivityStore } from "./productivity.ts";
import { browserDefaults, queryTasks } from "./task-browser.ts";

const identity = (ids: string[]) => assertLocal(new Set(ids).size === ids.length);
const permutation = (before: string[], after: string[]) => {
  identity(before); identity(after);
  assertLocal(before.length === after.length && after.every(id => before.includes(id)));
};

export function moveBefore(ids: string[], source: string, target: string | null): string[] {
  identity(ids);
  assertLocal(ids.includes(source) && (target === null || ids.includes(target)));
  const next = ids.filter(id => id !== source);
  next.splice(target === null ? next.length : next.indexOf(target), 0, source);
  return source === target ? ids : next;
}

export function moveBy(ids: string[], source: string, delta: -1 | 1): string[] {
  identity(ids);
  const from = ids.indexOf(source), to = from + delta;
  assertLocal(from >= 0 && to >= 0 && to < ids.length);
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function reorderSubtasks(store: ProductivityStore, taskId: string, ids: string[], at: number): ProductivityStore {
  const task = store.tasks.find(item => item.id === taskId);
  assertLocal(task !== undefined && Number.isFinite(at));
  permutation(task.subtasks.map(item => item.id), ids);
  const subtasks = ids.map((id, order) => ({ ...task.subtasks.find(item => item.id === id)!, order }));
  return { ...store, tasks: store.tasks.map(item => item.id === taskId ? { ...item, subtasks } : item) };
}

export function reorderTasks(store: ProductivityStore, ids: string[], at: number): ProductivityStore {
  permutation(store.tasks.map(task => task.id), ids);
  assertLocal(Number.isFinite(at));
  return { ...store, tasks: store.tasks.map(task => ({ ...task, manualOrder: ids.indexOf(task.id) })) };
}

export function reorderVisibleTasks(store: ProductivityStore, ids: string[], at: number): ProductivityStore {
  identity(ids);
  assertLocal(ids.every(id => store.tasks.some(task => task.id === id)));
  const defaults = browserDefaults();
  const all = queryTasks(store, { ...defaults, filters: { ...defaults.filters, completion: ["open", "completed"] }, sort: ["manual"] }, at);
  let index = 0;
  // Hidden and other-period tasks keep their slots when a filtered group is rearranged.
  return reorderTasks(store, all.map(task => ids.includes(task.id) ? ids[index++] : task.id), at);
}
