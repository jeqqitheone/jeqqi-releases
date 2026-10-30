import React from "react";
import { readFileSync } from "node:fs";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { browserDefaults, queryTasks, validateBrowser, loadBrowser, saveBrowser, SORT_OPTIONS, type BrowserPreferences, type SortId } from "../src/frontend/utils/task-browser.ts";
import { T0, MINUTE, productivity, timer } from "./fixtures.ts";
import { createFullBackup } from "../src/frontend/utils/data-backup.ts";
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => false, invoke: vi.fn() }));

const seed = () => {
  const store = productivity();
  store.tasks = [
    { ...store.tasks[0], id: "a", title: "Alpha", category: "School" as const, expectedEffort: 8 as const, estimateMinutes: 120, actualFocusMinutes: 60, dueDate: "2026-09-30", createdAt: new Date(T0).toISOString() },
    { ...store.tasks[0], id: "b", title: "Beta", category: "Work" as const, expectedEffort: 5 as const, estimateMinutes: 480, actualFocusMinutes: 120, dueDate: "2026-10-01", createdAt: new Date(T0 + MINUTE).toISOString() },
    { ...store.tasks[0], id: "c", title: "Charlie", category: "School" as const, expectedEffort: 10 as const, estimateMinutes: 30, actualFocusMinutes: 15, dueDate: "2026-10-02", createdAt: new Date(T0 + 2 * MINUTE).toISOString() },
    { ...store.tasks[0], id: "d", title: "Delta", category: "Personal" as const, expectedEffort: 3 as const, estimateMinutes: null, actualFocusMinutes: 5, dueDate: null, createdAt: new Date(T0 + 3 * MINUTE).toISOString() },
  ];
  store.activeTaskId = "b"; return store;
};
const prefs = (sort: SortId[] = ["newest"]): BrowserPreferences => ({ ...browserDefaults(), sort });
const ids = (store = seed(), config = prefs()) => queryTasks(store, config, T0).map(task => task.id);
test.each([
  ["newest", ["d", "c", "b", "a"]], ["oldest", ["a", "b", "c", "d"]],
  ["effort-high", ["c", "a", "b", "d"]], ["effort-low", ["d", "b", "a", "c"]],
  ["estimate-short", ["c", "a", "b", "d"]], ["estimate-long", ["b", "a", "c", "d"]],
  ["focus-most", ["b", "a", "c", "d"]], ["focus-least", ["d", "c", "a", "b"]],
  ["progress-most", ["c", "a", "b", "d"]], ["progress-least", ["b", "c", "a", "d"]],
  ["az", ["a", "b", "c", "d"]], ["za", ["d", "c", "b", "a"]],
  ["due-soon", ["a", "b", "c", "d"]], ["due-late", ["c", "b", "a", "d"]],
  ["overdue-first", ["a", "b", "c", "d"]], ["today-first", ["b", "a", "c", "d"]], ["upcoming-first", ["c", "b", "a", "d"]],
  ["active-first", ["b", "d", "c", "a"]],
] as Array<[SortId, string[]]>)("one rule %s has deterministic order", (rule, expected) => expect(ids(seed(), prefs([rule]))).toEqual(expected));
test("two and three levels resolve ties in priority order, not as a combined score", () => {
  const store = seed(); store.tasks.forEach(task => { task.createdAt = new Date(T0).toISOString(); task.expectedEffort = 8; });
  expect(ids(store, prefs(["newest", "estimate-short"]))).toEqual(["c", "a", "b", "d"]);
  store.tasks[0].expectedEffort = 10; store.tasks[1].expectedEffort = 10;
  expect(ids(store, prefs(["newest", "effort-high", "estimate-short"]))).toEqual(["a", "b", "c", "d"]);
  expect(ids(store, prefs(["estimate-short", "effort-high", "newest"]))).toEqual(["c", "a", "b", "d"]);
});
test("duplicate dimensions, unknown rules, and a fourth rule fail validation", () => {
  for (const sort of [["newest", "oldest"], ["due-soon", "due-late"], ["overdue-first", "today-first"], ["edited-newest"], ["newest", "effort-high", "az", "focus-most"]]) expect(() => validateBrowser({ ...prefs(), sort })).toThrow();
});
test("equal rules use creation then ID without dependence on incoming array order", () => {
  const store = seed(); store.tasks.forEach(task => { task.expectedEffort = 5; task.createdAt = new Date(T0).toISOString(); });
  expect(ids(store, prefs(["effort-high"]))).toEqual(["a", "b", "c", "d"]);
  store.tasks.reverse(); expect(ids(store, prefs(["effort-high"]))).toEqual(["a", "b", "c", "d"]);
});
test("unestimated and zero-estimate progress sort last in both directions", () => {
  const store = seed(); store.tasks[2].estimateMinutes = 0;
  expect(ids(store, prefs(["progress-most"]))).toEqual(["a", "b", "d", "c"]);
  expect(ids(store, prefs(["progress-least"]))).toEqual(["b", "a", "d", "c"]);
});
test("category and due-state selections use OR internally and AND between dimensions", () => {
  const p = prefs(); p.filters.categories = ["School", "Work"]; p.filters.dueStates = ["overdue", "today"];
  expect(ids(seed(), p)).toEqual(["b", "a"]);
  p.filters.categories = ["School"]; expect(ids(seed(), p)).toEqual(["a"]);
});
test("effort range, estimate band, completion and active filters combine without mutations", () => {
  const store = seed(); const prior = structuredClone(store); const p = prefs();
  p.filters.effortMin = 7; p.filters.effortMax = 10; p.filters.estimate = "2to4";
  expect(ids(store, p)).toEqual(["a"]);
  p.filters.active = "active"; expect(ids(store, p)).toEqual([]);
  p.filters = browserDefaults().filters; store.tasks[1].status = "completed";
  expect(ids(store, p)).toEqual(["d", "c", "a"]);
  p.filters.completion = ["open", "completed"]; expect(ids(store, p)).toEqual(["d", "c", "b", "a"]);
  store.tasks[1].status = "open"; expect(store).toEqual(prior);
});
test.each([["under30", ["x0"]], ["under60", ["x0", "x1"]], ["under120", ["x0", "x1", "x2"]], ["2to4", ["x3"]], ["4to8", ["x4"]], ["8plus", ["x5"]]] as const)("estimate filter %s uses precise stored durations", (band, expected) => {
  const store = seed(); store.tasks = [29.5, 30, 60, 120, 240, 480, null].map((estimateMinutes, index) => ({ ...store.tasks[0], id: `x${index}`, estimateMinutes }));
  const p = prefs(["oldest"]); p.filters.estimate = band; expect(ids(store, p)).toEqual(expected);
});
test("focus and estimate progress use committed accounting, not ticking live time", () => {
  const store = seed(); store.openTaskStartedAt = T0 - 1000 * MINUTE;
  expect(queryTasks(store, prefs(["focus-most"]), T0).map(task => task.id)).toEqual(["b", "a", "c", "d"]);
  expect(queryTasks(store, prefs(["progress-most"]), T0 + 60 * MINUTE).map(task => task.id)).toEqual(["c", "a", "b", "d"]);
});
test("preferences persist separately, leave task content unchanged and recover unknown options visibly", () => {
  const store = seed(); localStorage.setItem("thirdtimer_productivity_v1", JSON.stringify(store)); const before = createFullBackup();
  const p = prefs(["effort-high", "estimate-short"]); p.filters.categories = ["School"];
  saveBrowser(p); expect(loadBrowser()).toEqual({ preferences: p, warning: null }); expect(createFullBackup()).toEqual({...before,localStorage:{...before.localStorage,"jeqqi.taskBrowser":JSON.stringify(p)}});
  localStorage.setItem("jeqqi.taskBrowser", JSON.stringify({ ...p, sort: ["unknown"] }));
  expect(loadBrowser().preferences).toEqual(browserDefaults()); expect(loadBrowser().warning).toContain("reset");
  expect(()=>createFullBackup()).toThrow();expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!)).toEqual(store);
});

const renderers: ReactTestRenderer[] = [];
afterEach(() => act(() => renderers.splice(0).forEach(r => r.unmount())));
function mount(store = seed(), state = timer()) { let r!: ReactTestRenderer; act(() => { r = create(<ProductivityHub store={store} setStore={vi.fn()} timerState={state} breakBalance={0} />); }); renderers.push(r); return r; }

test.each([
  ["2026-10-11", "23:59", ["11:59 PM", "October 11, 2026"], "on-track"],
  ["2026-10-11", "00:05", ["12:05 AM", "October 11, 2026"], "on-track"],
  ["2026-10-11", null, ["October 11, 2026"], "on-track"],
  [null, null, ["No due date"], "neutral"],
  [null, "23:59", ["No due date"], "neutral"],
  ["2026-09-30", "08:15", ["8:15 AM", "September 30, 2026"], "past-due"],
  ["2026-10-01", "23:59", ["11:59 PM", "October 1, 2026"], "on-track"],
] as const)("compact saved deadline %s at %s preserves date/time lines and due status", (dueDate, dueTime, lines, status) => {
  const store = productivity(); store.tasks[0] = { ...store.tasks[0], dueDate, dueTime };
  const before = structuredClone(store); const r = mount(store);
  const row = r.root.findAll(node => node.props.className?.split(" ").includes("task-row"))[0];
  const summary = row.findByType("summary");
  const due = summary.findByProps({ className: "task-due-summary" });
  expect(due.children.map(child => typeof child === "string" ? child : child.children.join(""))).toEqual(lines);
  expect(summary.findByProps({ className: "task-schedule-badge" }).props["data-status"]).toBe(status);
  expect(summary.findAllByType("button").some(button => button.props["aria-label"] === "Complete")).toBe(true);
  expect(summary.findByProps({ className: "task-row-heading" }).findAllByType("span").at(-1)!.children).toEqual(["Edit"]);
  expect(row.findByType("details").props.open).toBe(false);
  expect(store).toEqual(before);
});

test("due time and date share the existing two metadata lines without increasing row padding", () => {
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");
  expect(rules(".task-edit > summary")).toContain("grid-template-columns: minmax(0, 1fr) max-content");
  expect(rules(".task-row-heading")).toContain("grid-column: 1 / -1");
  expect(rules(".task-compact-metrics")).toContain("display: contents");
  expect(rules(".task-focus-summary")).toContain("grid-row: 3");
  expect(rules(".task-due-summary")).toContain("grid-row: 2 / span 2");
  expect(rules(".task-due-summary")).toContain("text-align: right");
  expect(rules(".task-due-summary")).toContain("flex-direction: column");
  expect(rules(".task-list-window .task-row")).toContain("padding: 0.25rem 0.4rem");
});
const button = (r: ReactTestRenderer, label: string) => r.root.findAllByType("button").find(n => n.props.children === label)!;
const click = async (r: ReactTestRenderer, label: string) => act(async () => button(r, label).props.onClick());
test("compact controls add/reorder/reverse/remove rules and reset without duplicate dimensions", async () => {
  const r = mount(); await act(async () => r.root.findByProps({ "aria-label": "Sort" }).props.onClick());
  await click(r, "Add sort rule"); await click(r, "Add sort rule");
  expect(loadBrowser().preferences.sort).toHaveLength(3);
  expect(button(r, "Add sort rule").props.disabled).toBe(true);
  expect(r.root.findByProps({ "aria-label": "Sort rule 2" }).findAllByType("option").filter(n => n.props.value === "newest" || n.props.value === "oldest").every(n => n.props.disabled)).toBe(true);
  await act(async () => r.root.findByProps({ "aria-label": "Move sort rule 2 up" }).props.onClick());
  expect(SORT_OPTIONS.find(o => o.id === loadBrowser().preferences.sort[0])?.dimension).toBe("due");
  await act(async () => r.root.findByProps({ "aria-label": "Reverse sort rule 1" }).props.onClick());
  expect(loadBrowser().preferences.sort[0]).toBe("due-late");
  await act(async () => r.root.findByProps({ "aria-label": "Remove sort rule 3" }).props.onClick());
  expect(loadBrowser().preferences.sort).toHaveLength(2);
  await click(r, "Reset sort"); expect(loadBrowser().preferences.sort).toEqual(["newest"]);
});
test("filter popover persists multi-selection and clear restores Open default", async () => {
  const r = mount(); await act(async () => r.root.findByProps({ "aria-label": "Filter" }).props.onClick());
  for (const label of ["Category School", "Category Work", "Due state Overdue", "Due state Due Today"]) await act(async () => r.root.findByProps({ "aria-label": label }).props.onChange());
  expect(r.root.findAll(n => n.props.className?.split(" ").includes("task-row"))).toHaveLength(2);
  await click(r, "Clear filters"); expect(loadBrowser().preferences.filters).toEqual(browserDefaults().filters);
  expect(r.root.findByProps({ "aria-label": "Project" }).props.disabled).toBe(true);
  await act(async () => r.root.findByProps({ "aria-label": "Task filters" }).props.onKeyDown({ key: "Escape" }));
  expect(r.root.findAllByProps({ "aria-label": "Task filters" })).toHaveLength(0);
});

test.each([
  ["overdue-last", ["c", "b", "a", "d"]], ["today-last", ["c", "a", "b", "d"]],
  ["upcoming-last", ["a", "b", "c", "d"]], ["active-last", ["d", "c", "a", "b"]],
] as Array<[SortId, string[]]>)("reversed status rule %s keeps missing dates last", (rule, expected) => expect(ids(seed(), prefs([rule]))).toEqual(expected));

test("invalid saved options are visibly reset without resetting task data", () => {
  localStorage.setItem("jeqqi.taskBrowser", JSON.stringify({ ...prefs(), sort: ["retired-rule"] }));
  const store = seed(); const before = structuredClone(store); const r = mount(store);
  expect(JSON.stringify(r.toJSON())).toContain("Task browser preferences were reset");
  expect(store).toEqual(before);
  expect(r.root.findAll(n => n.props.className?.split(" ").includes("task-row"))).toHaveLength(4);
});

test("filter chips remove a single dimension and options survive a fresh mount", async () => {
  const p = prefs(["effort-high", "estimate-short"]); p.filters.categories = ["School"]; p.filters.dueStates = ["overdue", "today"];
  saveBrowser(p); const r = mount();
  expect(r.root.findAll(n => n.props.className?.split(" ").includes("task-row"))).toHaveLength(1);
  await act(async () => r.root.findByProps({ "aria-label": "Remove filter School" }).props.onClick());
  expect(loadBrowser().preferences.filters).toEqual({ ...p.filters, categories: [] });
  act(() => r.unmount()); const fresh = mount();
  expect(fresh.root.findAll(n => n.props.className?.split(" ").includes("task-row"))).toHaveLength(2);
  await act(async () => fresh.root.findByProps({ "aria-label": "Sort" }).props.onClick());
  expect(fresh.root.findByProps({ "aria-label": "Sort rule 1" }).props.value).toBe("effort-high");
});

test("live Work ticks update focus labels without reshuffling committed-progress order", () => {
  const store = seed(); store.openTaskStartedAt = T0; store.activeTaskId = "a";
  saveBrowser(prefs(["focus-most"]));
  const r = mount(store, timer({ mode: "working", workStartTime: T0, sessionStartedAt: T0 }));
  const titles = () => r.root.findAll(n => typeof n.type === "string" && n.props.className?.split(" ").includes("task-row")).map(row => row.findByType("strong").props.children);
  expect(titles()).toEqual(["Alpha", "Beta", "Charlie", "Delta"]);
  act(() => vi.advanceTimersByTime(61 * MINUTE));
  expect(titles()).toEqual(["Alpha", "Beta", "Charlie", "Delta"]);
  expect(JSON.stringify(r.toJSON())).toContain("2 h 1 min");
});

test("invalid preference ranges and enums fail loudly; clearing completion selects no tasks", () => {
  for (const patch of [{ effortMin: 0 }, { effortMax: 11 }, { effortMin: 8, effortMax: 7 }, { estimate: "unknown" }, { categories: ["School", "School"] }, { active: "unknown" }]) expect(() => validateBrowser({ ...prefs(), filters: { ...prefs().filters, ...patch } })).toThrow();
  const p = prefs(); p.filters.completion = []; expect(ids(seed(), p)).toEqual([]);
});

test("Sort contains rules and controls without technical paragraphs or unavailable activity UI", async () => {
  const r = mount(); await act(async () => r.root.findByProps({ "aria-label": "Sort" }).props.onClick());
  const panel = r.root.findByProps({ "aria-label": "Task sorting" });
  expect(panel.findAllByProps({className:"task-order-history"})).toHaveLength(1);
  expect(panel.findByProps({className:"task-order-history"}).props.open).not.toBe(true);
  expect(panel.findAllByProps({ "aria-label": "Recent activity" })).toHaveLength(0);
  expect(JSON.stringify(r.toJSON())).not.toContain("The task model has no reliable edit timestamps.");
  expect(panel.findByProps({ "aria-label": "Sort rule 1" }).props.value).toBe("newest");
  expect(button(r, "Add sort rule")).toBeTruthy(); expect(button(r, "Reset sort")).toBeTruthy();
});

test("Sort help is optional, described by a tooltip and enabled for hover and keyboard focus", async () => {
  const r = mount(); await act(async () => r.root.findByProps({ "aria-label": "Sort" }).props.onClick());
  const panel = r.root.findByProps({ "aria-label": "Task sorting" });
  const help = panel.findByProps({ "aria-label": "About task sorting" });
  const tooltip = panel.findByProps({ role: "tooltip" });
  expect(help.props.type).toBe("button");
  expect(help.props["aria-describedby"]).toBe(tooltip.props.id);
  expect(tooltip.props.children).toBe("Rules apply from 1 to 3. Missing values sort last.");
  const css = readFileSync("src/frontend/style.css", "utf8");
  expect(css).toContain('.task-sort-help:hover > [role="tooltip"]');
  expect(css).toContain('.task-sort-help:focus-within > [role="tooltip"]');
});

test("toolbar abbreviates rules without clipping while the panel retains full values", async () => {
  const p = prefs(["oldest", "due-soon", "effort-high"]); saveBrowser(p); const r = mount();
  const summary = r.root.findByProps({ className: "task-sort-summary" });
  expect(summary.props.title).toBe("1. Oldest first → 2. Due soonest → 3. Highest Expected Effort");
  expect(summary.findAllByType("span").map(node => node.children.join(""))).toEqual(["Oldest", "→ Due soonest", "→ Effort high"]);
  await act(async () => r.root.findByProps({ "aria-label": "Sort" }).props.onClick());
  for (const [index, id] of p.sort.entries()) expect(r.root.findByProps({ "aria-label": `Sort rule ${index + 1}` }).props.value).toBe(id);
  expect(loadBrowser().preferences).toEqual(p);
  const css = readFileSync("src/frontend/style.css", "utf8");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === ".task-sort-summary").map(match => match[2]).join(";");
  expect(rules).toContain("flex-wrap: wrap"); expect(rules).not.toMatch(/overflow|text-overflow|max-width/);
});
