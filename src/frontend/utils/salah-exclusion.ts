import type { ProductivityEvent } from "../../shared/types.ts";

export interface ExcludedWindow { start: number; end: number }
export function salahWindows(events: ProductivityEvent[], until = Infinity): ExcludedWindow[] {
  events=[...new Map(events.map(event=>[event.id,event])).values()];
  return events.filter(event => event.type === "salah_started").map(event => {
    const completed = events.find(candidate => candidate.type === "salah_completed" && candidate.metadata?.occurrenceKey === event.metadata?.occurrenceKey);
    return { start: Date.parse(event.timestamp), end: completed === undefined ? until : Math.min(until,Date.parse(completed.timestamp)) };
  });
}
export const excludedMillis = (windows: ExcludedWindow[], start: number, end: number) => windows.reduce((sum, window) => sum + Math.max(0, Math.min(end,window.end)-Math.max(start,window.start)),0);
export const includedMinutes = (events: ProductivityEvent[], start: number, end: number) => Math.max(0,end-start-excludedMillis(salahWindows(events,end),start,end))/60000;
