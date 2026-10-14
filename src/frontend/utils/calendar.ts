import { assertLocal } from "./local-records.ts";

export type WeekStart = 0 | 1;
export const DEFAULT_WEEK_START: WeekStart = 1;
export const WEEK_STARTS = { 1: "Monday", 0: "Sunday" } as const;
export const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;

export function weekStartsOn(store: { weekStartsOn?: WeekStart }): WeekStart {
  const start = store.weekStartsOn ?? DEFAULT_WEEK_START;
  assertLocal(start === 0 || start === 1);
  return start;
}

// Week intervals are civil local dates with an exclusive end, including across DST.
export function calendarWeeks(at: number, start: WeekStart = DEFAULT_WEEK_START) {
  assertLocal(Number.isFinite(at));
  weekStartsOn({ weekStartsOn: start });
  const date = new Date(at);
  const boundary = (offset: number) => new Date(date.getFullYear(),date.getMonth(),date.getDate()-(date.getDay()-start+7)%7+offset);
  return {
    previous: { start: boundary(-7), end: boundary(0) },
    current: { start: boundary(0), end: boundary(7) },
    next: { start: boundary(7), end: boundary(14) },
  };
}
