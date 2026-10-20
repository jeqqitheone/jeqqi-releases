import { expect, test } from "vitest";
import { periodGroups } from "../src/frontend/utils/task-periods.ts";
import { productivity } from "./fixtures.ts";

const now = +new Date(2026, 9, 14, 12);
const task = (dueDate: string | null) => ({ ...productivity().tasks[0], dueDate });
const ids = (date: string | null, period: Parameters<typeof periodGroups>[1], start: 0 | 1 = 1) =>
  periodGroups([task(date)], period, now, start).flatMap(group => group.tasks.map(item => item.id));

test.each([
  ["2026-10-14", ["Today", "This Week", "This Month", "This Year", "All"]],
  ["2026-10-16", ["This Week", "This Month", "This Year", "All"]],
  ["2026-10-21", ["Next Week", "This Month", "This Year", "All"]],
  ["2026-11-05", ["Next Month", "This Year", "All"]],
] as const)("inclusive horizons contain %s independently of its All heading", (date, periods) => {
  periods.forEach(period => expect(ids(date, period)).toEqual([task(date).id]));
});

test("calendar horizons include earlier incomplete dates, while week starts today", () => {
  expect(ids("2026-10-01", "This Month")).toHaveLength(1);
  expect(ids("2026-01-01", "This Year")).toHaveLength(1);
  expect(ids("2026-10-13", "This Week")).toHaveLength(0);
  expect(ids("2026-09-30", "This Month")).toHaveLength(0);
  expect(ids(null, "This Year")).toHaveLength(0);
  expect(ids("2027-01-01", "This Year")).toHaveLength(0);
});

test("Sunday and Monday boundaries apply to inclusive week filters", () => {
  expect(ids("2026-10-18", "This Week", 1)).toHaveLength(1);
  expect(ids("2026-10-18", "This Week", 0)).toHaveLength(0);
  expect(ids("2026-10-18", "Next Week", 0)).toHaveLength(1);
});

test("inclusive horizons exclude completed tasks; All places every task exactly once", () => {
  const tasks = [task("2026-10-16"), { ...task("2026-10-16"), id: "done", status: "completed" as const }];
  expect(periodGroups(tasks, "This Year", now).flatMap(group => group.tasks)).toEqual([tasks[0]]);
  expect(periodGroups(tasks, "All", now).flatMap(group => group.tasks)).toEqual(tasks);
});

test("month and year boundaries are independent of overlapping calendar weeks", () => {
  const at = +new Date(2026, 11, 31, 12), item = task("2027-01-01");
  expect(periodGroups([item], "This Week", at).flatMap(group => group.tasks)).toEqual([item]);
  expect(periodGroups([item], "This Year", at)).toEqual([]);
  expect(periodGroups([item], "Later", at).flatMap(group => group.tasks)).toEqual([item]);
});
