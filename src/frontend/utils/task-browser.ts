import type { ExpectedEffort, TaskCategory, TaskRecord } from "../../shared/types.ts";
import { taskDeadlineTimestamp } from "../../shared/utils.ts";
import { actualFocusMinutes, TASK_CATEGORIES, type ProductivityStore } from "./productivity.ts";
import { assertLocal } from "./local-records.ts";
import { EFFORT_VALUES } from "./task-effort.ts";

export const SORT_OPTIONS = [
  { id: "newest", label: "Newest first", dimension: "created", direction: -1, reverse: "oldest" },
  { id: "oldest", label: "Oldest first", dimension: "created", direction: 1, reverse: "newest" },
  { id: "due-soon", label: "Due soonest", dimension: "due", direction: 1, reverse: "due-late" },
  { id: "due-late", label: "Due latest", dimension: "due", direction: -1, reverse: "due-soon" },
  { id: "effort-high", label: "Highest Expected Effort", dimension: "effort", direction: -1, reverse: "effort-low" },
  { id: "effort-low", label: "Lowest Expected Effort", dimension: "effort", direction: 1, reverse: "effort-high" },
  { id: "estimate-short", label: "Shortest Estimate", dimension: "estimate", direction: 1, reverse: "estimate-long" },
  { id: "estimate-long", label: "Longest Estimate", dimension: "estimate", direction: -1, reverse: "estimate-short" },
  { id: "progress-most", label: "Most Estimate Progress", dimension: "estimateProgress", direction: -1, reverse: "progress-least" },
  { id: "progress-least", label: "Least Estimate Progress", dimension: "estimateProgress", direction: 1, reverse: "progress-most" },
  { id: "focus-most", label: "Most Focused Time", dimension: "focus", direction: -1, reverse: "focus-least" },
  { id: "focus-least", label: "Least Focused Time", dimension: "focus", direction: 1, reverse: "focus-most" },
  { id: "overdue-first", label: "Overdue first", dimension: "dueState", direction: 1, reverse: "overdue-last" },
  { id: "overdue-last", label: "Overdue last", dimension: "dueState", direction: -1, reverse: "overdue-first" },
  { id: "today-first", label: "Due Today first", dimension: "dueState", direction: 1, reverse: "today-last" },
  { id: "today-last", label: "Due Today last", dimension: "dueState", direction: -1, reverse: "today-first" },
  { id: "upcoming-first", label: "Upcoming first", dimension: "dueState", direction: 1, reverse: "upcoming-last" },
  { id: "upcoming-last", label: "Upcoming last", dimension: "dueState", direction: -1, reverse: "upcoming-first" },
  { id: "active-first", label: "Active task first", dimension: "active", direction: 1, reverse: "active-last" },
  { id: "active-last", label: "Active task last", dimension: "active", direction: -1, reverse: "active-first" },
  { id: "az", label: "A–Z", dimension: "title", direction: 1, reverse: "za" },
  { id: "za", label: "Z–A", dimension: "title", direction: -1, reverse: "az" },
  // TODO: human review of the specification-provided Manual label.
  { id: "manual", label: "Manual", dimension: "manual", direction: 1, reverse: "manual" },
] as const;
export type SortId = typeof SORT_OPTIONS[number]["id"];
export const DUE_STATES = ["overdue", "today", "upcoming", "none"] as const;
export const DUE_LABELS = { overdue: "Overdue", today: "Due Today", upcoming: "Upcoming", none: "No due date" };
export const ESTIMATE_BANDS = { all: "Any estimate", under30: "Under 30 min", under60: "Under 1 h", under120: "Under 2 h", "2to4": "2–4 h", "4to8": "4–8 h", "8plus": "8 h+" };
type DueState = typeof DUE_STATES[number];
export interface BrowserPreferences {
  version: 1;
  manualOrders?:Array<{at:number;ids:string[]}>;
  filters: {
    categories: TaskCategory[];
    dueStates: DueState[];
    effortMin: ExpectedEffort;
    effortMax: ExpectedEffort;
    estimate: keyof typeof ESTIMATE_BANDS;
    completion: Array<"open" | "completed">;
    active: "all" | "active" | "inactive";
  };
  sort: SortId[];
}
export const browserDefaults = (): BrowserPreferences => ({ version: 1, filters: { categories: [], dueStates: [], effortMin: 1, effortMax: 10, estimate: "all", completion: ["open"], active: "all" }, sort: ["newest"] });
export const sortOption = (id: SortId) => SORT_OPTIONS.find(option => option.id === id)!;
const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const choices = (value: unknown, options: readonly string[]): boolean => Array.isArray(value) && value.every(item => options.includes(item)) && new Set(value).size === value.length;
export function validateBrowser(value: unknown): asserts value is BrowserPreferences {
  assertLocal(object(value) && value.version === 1 && object(value.filters));
  assertLocal(value.manualOrders===undefined||Array.isArray(value.manualOrders)&&value.manualOrders.every(row=>object(row)&&Number.isFinite(row.at)&&Array.isArray(row.ids)&&row.ids.every(id=>typeof id==="string"&&id.length>0)&&new Set(row.ids).size===row.ids.length));
  const f = value.filters;
  assertLocal(choices(f.categories, TASK_CATEGORIES) && choices(f.dueStates, DUE_STATES) && choices(f.completion, ["open", "completed"]));
  assertLocal(EFFORT_VALUES.includes(f.effortMin as ExpectedEffort) && EFFORT_VALUES.includes(f.effortMax as ExpectedEffort) && Number(f.effortMin) <= Number(f.effortMax));
  assertLocal(typeof f.estimate === "string" && Object.hasOwn(ESTIMATE_BANDS, f.estimate) && ["all", "active", "inactive"].includes(f.active as string));
  assertLocal(choices(value.sort, SORT_OPTIONS.map(option => option.id)) && (value.sort as unknown[]).length <= 3);
  const dimensions = (value.sort as SortId[]).map(id => sortOption(id).dimension);
  assertLocal(new Set(dimensions).size === dimensions.length);
  assertLocal(!(value.sort as SortId[]).includes("manual") || (value.sort as SortId[]).length === 1);
}
export const BROWSER_KEY = "jeqqi.taskBrowser";
export function loadBrowser(): { preferences: BrowserPreferences; warning: string | null } {
  const raw = localStorage.getItem(BROWSER_KEY);
  try {
    const preferences: unknown = raw === null ? browserDefaults() : JSON.parse(raw);
    validateBrowser(preferences);
    return { preferences, warning: null };
  } catch {
    return { preferences: browserDefaults(), warning: "Task browser preferences were reset because saved options are no longer valid." };
  }
}
export function saveBrowser(preferences: BrowserPreferences): void {
  validateBrowser(preferences);
  localStorage.setItem(BROWSER_KEY, JSON.stringify(preferences));
}
function dueState(task: TaskRecord, today: string): DueState {
  return task.dueDate == null ? "none" : task.dueDate < today ? "overdue" : task.dueDate === today ? "today" : "upcoming";
}
const BANDS: Record<keyof typeof ESTIMATE_BANDS, readonly [number, number]> = { all: [0, Infinity], under30: [0, 30], under60: [0, 60], under120: [0, 120], "2to4": [120, 240], "4to8": [240, 480], "8plus": [480, Infinity] };
const STATUS_ORDER: Partial<Record<SortId, DueState[]>> = {
  "overdue-first": ["overdue", "today", "upcoming", "none"], "overdue-last": ["overdue", "today", "upcoming", "none"],
  "today-first": ["today", "overdue", "upcoming", "none"], "today-last": ["today", "overdue", "upcoming", "none"],
  "upcoming-first": ["upcoming", "today", "overdue", "none"], "upcoming-last": ["upcoming", "today", "overdue", "none"],
};
const compare = (a: number | string, b: number | string) => typeof a === "string" && typeof b === "string" ? a.localeCompare(b) : Number(a) - Number(b);
const compareValue = (a: number | string | null, b: number | string | null, direction: number) => a === null || b === null ? Number(a === null) - Number(b === null) : direction * compare(a, b);
export function queryTasks(store: ProductivityStore, preferences: BrowserPreferences, now: number): TaskRecord[] {
  validateBrowser(preferences);
  const date = new Date(now);
  const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const f = preferences.filters;
  const [low, high] = BANDS[f.estimate];
  const tasks = store.tasks.filter(task =>
    f.completion.includes(task.status) &&
    (f.categories.length === 0 || f.categories.includes(task.category!)) &&
    (f.dueStates.length === 0 || f.dueStates.includes(dueState(task, today))) &&
    task.expectedEffort >= f.effortMin && task.expectedEffort <= f.effortMax &&
    (f.estimate === "all" || task.estimateMinutes !== null && task.estimateMinutes >= low && task.estimateMinutes < high) &&
    (f.active === "all" || (task.id === store.activeTaskId) === (f.active === "active")));
  // Browser ordering uses committed Work; the live readout continues to tick independently.
  const committed = { ...store, openTaskStartedAt: null };
  const focus = new Map(tasks.map(task => [task.id, actualFocusMinutes(committed, task.id, now)]));
  const value = (task: TaskRecord, rule: SortId): number | string | null => ({
    created: () => Date.parse(task.createdAt),
    due: () => task.dueDate == null ? null : taskDeadlineTimestamp(task.dueDate, task.dueTime),
    effort: () => task.expectedEffort,
    estimate: () => task.estimateMinutes,
    estimateProgress: () => task.estimateMinutes !== null && task.estimateMinutes > 0 ? focus.get(task.id)! / task.estimateMinutes : null,
    focus: () => focus.get(task.id)!,
    dueState: () => dueState(task, today) === "none" ? null : STATUS_ORDER[rule]!.indexOf(dueState(task, today)),
    active: () => Number(task.id !== store.activeTaskId),
    title: () => task.title,
    manual: () => task.manualOrder ?? store.tasks.indexOf(task),
  }[sortOption(rule).dimension]());
  return tasks.sort((a, b) => preferences.sort.reduce((result, rule) => result || compareValue(value(a, rule), value(b, rule), sortOption(rule).direction), 0) || Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
}
