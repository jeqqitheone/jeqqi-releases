import { calendarWeeks, localDateKey, weekStartsOn, type WeekStart } from "./calendar.ts";
import { correctedEvents, correctedSegments } from "./session-corrections.ts";
import type { GlobalAggregate, PeriodSummary, SessionPage, SessionRecord } from "../../shared/types.ts";
import { loadProductivity, type ProductivityStore } from "./productivity.ts";
import { assertLocal, readLocalRecords, writeLocalRecords } from "./local-records.ts";

import { manualTotals,manualSessionTotals } from "./manual-accounting.ts";

export { readLocalRecords } from "./local-records.ts";

interface RestInterval {
  kind: "break" | "away" | "paused";
  startedAt: number;
  endedAt: number;
}

function completedRest(store: ProductivityStore): RestInterval[] {
  const resets = readLocalRecords().timerEvents
    .filter(event => event.eventType === "session_reset" && event.metadata?.activeMode === undefined)
    .map(event => ({ type: event.eventType, timestamp: new Date(event.timestamp).toISOString() }));
  const events = [...correctedEvents(store, store.timelineEvents, Date.now()), ...resets].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const starts: Partial<Record<string, RestInterval["kind"]>> = { break_started: "break", pause_started: "away", away_started: "away", tracking_paused: "paused" };
  const ends = new Set(["break_ended", "resume_started", "off_duty_started", "session_reset", "tracking_paused", "tracking_resumed", "break_started", "away_started", "session_ended"]);
  return events.flatMap((event, index) => {
    const kind = starts[event.type];
    const end = events.slice(index + 1).find(next => ends.has(next.type));
    return kind && end ? [{ kind, startedAt: Date.parse(event.timestamp), endedAt: Date.parse(end.timestamp) }] : [];
  });
}

function withDetails(session: SessionRecord, store: ProductivityStore): SessionRecord {
  const start = Date.parse(session.startedAt);
  const end = Date.parse(session.endedAt);
  const removed = (store.sessionCorrections ?? []).filter(entry => entry.scope === "historical").flatMap(entry => entry.slices)
    .reduce((sum, slice) => sum + Math.max(0, Math.min(end, slice.end) - Math.max(start, slice.start)) / 60000, 0);
  assertLocal(removed <= session.workTime + 1e-8);
  return {
    ...session,
    workTime: Math.max(0, session.workTime - removed),
    ...(removed > 0 ? { behaviorScore: undefined } : {}),
    focusSegments: [...new Map(correctedSegments(store, [...(session.focusSegments ?? []), ...store.segments.filter(segment =>
      Date.parse(segment.startedAt) >= start && Date.parse(segment.endedAt) <= end)])
      .map(segment => [[segment.startedAt, segment.endedAt].join("|"), segment])).values()],
    events: [...new Map([...(session.events ?? []), ...store.timelineEvents.filter(event =>
      Date.parse(event.timestamp) >= start && Date.parse(event.timestamp) <= end)]
      .map(event => [event.id, event])).values()],
  };
}

export function localSessions(): SessionRecord[] {
  const store = loadProductivity();
  const archives = readLocalRecords().sessionHistory.map(session => withDetails(session, store));
  const focus = correctedSegments(store, store.segments).map((segment, index): SessionRecord => ({
    id: `focus:${segment.startedAt}:${segment.endedAt}:${segment.taskId}:${index}`,
    intent: null,
    startedAt: segment.startedAt,
    endedAt: segment.endedAt,
    workTime: (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000,
    breakTime: 0,
    taskId: segment.taskId,
    category: store.tasks.find(task => task.id === segment.taskId)?.category ?? null,
    focusSegments: [segment],
    events: [],
  })).filter(session => !archives.some(archive => session.startedAt >= archive.startedAt && session.endedAt <= archive.endedAt));
  // Rest belongs to its covering archive or the most recent completed focus.
  const rest = completedRest(store);
  const rows = [...archives, ...focus];
  const owners = rest.map(interval => archives.find(session =>
    Date.parse(session.startedAt) <= interval.startedAt && Date.parse(session.endedAt) >= interval.endedAt)
    ?? [...focus].filter(session => Date.parse(session.endedAt) <= interval.startedAt)
      .sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt))[0]);
  return rows.map(session => {
    const manual=String(session.id).startsWith("focus:")?{work:0,rest:0}:manualSessionTotals(store,Date.parse(session.startedAt));
    const intervals = rest.filter((_, index) => owners[index]?.id === session.id);
    const awayTime = intervals.filter(interval => interval.kind === "away")
      .reduce((sum, interval) => sum + (interval.endedAt - interval.startedAt) / 60000, 0);
    const breakTime = intervals.filter(interval => interval.kind === "break")
      .reduce((sum, interval) => sum + (interval.endedAt - interval.startedAt) / 60000, 0);
    return {
      ...session,
      workTime:session.workTime+manual.work,
      manualWorkTime:manual.work,manualBreakTime:manual.rest,
      awayTime: store.timelineEvents.some(event=>["away_started","pause_started"].includes(event.type)&&Date.parse(event.timestamp)>=Date.parse(session.startedAt)&&Date.parse(event.timestamp)<=Date.parse(session.endedAt))?awayTime:session.awayTime??awayTime,
      pausedTime:intervals.filter(interval=>interval.kind==="paused").reduce((sum,interval)=>sum+(interval.endedAt-interval.startedAt)/60000,0),
      breakTime: archives.includes(session) ? session.breakTime+manual.rest : breakTime,
      events: [...new Map([...(session.events ?? []), ...store.timelineEvents.filter(event =>
        intervals.some(interval => Date.parse(event.timestamp) >= interval.startedAt && Date.parse(event.timestamp) <= interval.endedAt))]
        .map(event => [event.id, event])).values()],
    };
  }).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}

export function persistSession(opts: { workTime: number; breakTime: number; breakFraction: number; sessionStartedAt: number | null; endedAt?: number; explicitSession?: boolean; intent?: string | null; sessionId?: string }): boolean {
  if (opts.sessionStartedAt === null) return false;
  const records = readLocalRecords();
  const startedAt = new Date(opts.sessionStartedAt ?? Date.now()).toISOString();
  const store = loadProductivity();
  const key = opts.sessionId ?? `session:${startedAt}`;
  const previous = records.sessionHistory.find(session => session.id === key) ??
    (opts.sessionId === undefined ? records.sessionHistory.find(session => session.startedAt === startedAt) : undefined);
  const session: SessionRecord = withDetails({
    ...previous,
    id: previous?.id ?? key,
    intent: opts.intent ?? previous?.intent ?? null,
    ...(opts.explicitSession ? { explicitSession: true } : {}),
    workTime: opts.workTime,
    breakTime: opts.breakTime,
    breakFraction: opts.breakFraction,
    startedAt,
    endedAt: new Date(opts.endedAt ?? previous?.behaviorScore?.computedAt ?? Date.now()).toISOString(),
  }, store);
  session.awayTime = completedRest(store).filter(interval => interval.kind === "away" &&
    interval.startedAt >= Date.parse(startedAt) && interval.endedAt <= Date.parse(session.endedAt))
    .reduce((sum, interval) => sum + (interval.endedAt - interval.startedAt) / 60000, 0);
  session.pausedTime = completedRest(store).filter(interval => interval.kind === "paused" &&
    interval.startedAt >= Date.parse(startedAt) && interval.endedAt <= Date.parse(session.endedAt))
    .reduce((sum, interval) => sum + (interval.endedAt - interval.startedAt) / 60000, 0);
  writeLocalRecords({ ...records, sessionHistory: [...records.sessionHistory.filter(record => record.id !== session.id), session] });
  return true;
}

export function localTimeline(limit: number, cursor?: string): SessionPage {
  assertLocal(Number.isInteger(limit) && limit > 0);
  const rows = localSessions();
  const after = cursor ? JSON.parse(cursor) as { startedAt: string; id: string | number } : null;
  assertLocal(after === null || (Number.isFinite(Date.parse(after.startedAt)) &&
    (typeof after.id === "string" || typeof after.id === "number")));
  const remaining = after ? rows.filter(row => row.startedAt < after.startedAt ||
    (row.startedAt === after.startedAt && rows.findIndex(item => item.id === row.id) > rows.findIndex(item => item.id === after.id))) : rows;
  const sessions = remaining.slice(0, limit);
  const last = sessions.at(-1);
  return { sessions, nextCursor: remaining.length > limit && last ? JSON.stringify({ startedAt: last.startedAt, id: last.id }) : null };
}

export function localAggregate(): GlobalAggregate {
  const rows = localSessions();
  const nativeWork = rows.reduce((sum, session) => sum + session.workTime-(session.manualWorkTime??0), 0);
  const store = loadProductivity();
  const sessions = rows.filter(row => !String(row.id).startsWith("focus:"));
  const starts = store.timelineEvents.filter(event => event.type === "session_started" && !sessions.some(row => event.metadata?.sessionId ? row.id === event.metadata.sessionId : row.startedAt === event.timestamp));
  const manual = manualTotals(store);
  const totalWorkTime = nativeWork + manual.focusMinutes;
  return {
    totalSessions: sessions.length + starts.length,
    totalWorkTime,
    totalBreakTime: rows.reduce((sum, session) => sum + session.breakTime-(session.manualBreakTime??0), 0) + manual.breakMinutes,
    avgSessionLength: sessions.length ? sessions.reduce((sum, row) => sum + row.workTime, 0) / sessions.length : 0,
    distinctIntents: 0,
    firstSessionDate: rows.at(-1)?.startedAt ?? null,
  };
}

function summaryPeriod(date: string, period: "daily" | "weekly", start: WeekStart): string {
  return period === "daily" ? date : localDateKey(calendarWeeks(+new Date(`${date}T12:00:00`),start).current.start);
}

export function localSummary(period: "daily" | "weekly"): PeriodSummary[] {
  const store = loadProductivity();
  const start = weekStartsOn(store);
  const groups = new Map<string, PeriodSummary>();
  for (const session of localSessions()) {
    const key = summaryPeriod(period === "daily" ? new Date(session.endedAt).toISOString().slice(0,10) : localDateKey(new Date(session.endedAt)), period, start);
    const group = groups.get(key) ?? { period: key, totalWorkTime: 0, totalBreakTime: 0, sessionCount: 0 };
    groups.set(key, { ...group, totalWorkTime: group.totalWorkTime + session.workTime-(session.manualWorkTime??0), totalBreakTime: group.totalBreakTime + session.breakTime-(session.manualBreakTime??0), sessionCount: group.sessionCount + Number(!String(session.id).startsWith("focus:")) });
  }
  const manualDates = [...new Set((store.manualEntries ?? []).filter(entry => !entry.deleted && (entry.kind === "work" || entry.kind === "break")).map(entry => entry.date))];
  for (const date of manualDates) {
    const key = summaryPeriod(date, period, start);
    const manual = manualTotals(store, date, date);
    const group = groups.get(key) ?? { period: key, totalWorkTime: 0, totalBreakTime: 0, sessionCount: 0 };
    groups.set(key, { ...group, totalWorkTime: group.totalWorkTime + manual.focusMinutes, totalBreakTime: group.totalBreakTime + manual.breakMinutes });
  }
  return [...groups.values()].sort((a, b) => b.period.localeCompare(a.period)).slice(0, 30);
}
