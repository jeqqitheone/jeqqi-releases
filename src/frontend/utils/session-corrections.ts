import type { ProductivityEvent, TaskFocusSegment, TimerState } from "../../shared/types.ts";
import type { ProductivityStore } from "./productivity.ts";
import { appendProductivityEvent } from "./productivity.ts";
import { recordBehaviorBoundary } from "./behavior-session.ts";
import { startOffDuty } from "./timer-actions.ts";
import { manualWalletBalance } from "./manual-accounting.ts";
import { breakEndAt, breakBudget, runStartAt } from "./timer-policy.ts";
import { assertLocal } from "./local-records.ts";

export type CorrectionKind = "work" | "break";
export interface CorrectionSlice { start: number; end: number; taskId: string | null; fraction: number }
export interface SessionCorrection { id: string; sessionId: string; sessionStartedAt: number; at: number; kind: CorrectionKind; slices: CorrectionSlice[]; note?: string }
type Correctable = Pick<ProductivityStore, "sessionCorrections">;
const stamp = (at: number) => new Date(at).toISOString();
const time = (event: ProductivityEvent) => Date.parse(event.timestamp);
const minutes = (slice: { start: number; end: number }) => (slice.end - slice.start) / 60000;

export function validateCorrections(store: Correctable): void {
  const entries = store.sessionCorrections ?? [];
  assertLocal(Array.isArray(entries));
  for (const entry of entries) {
    assertLocal(entry && typeof entry.id === "string" && typeof entry.sessionId === "string" && ["work", "break"].includes(entry.kind));
    assertLocal(entry.note === undefined || typeof entry.note === "string");
    assertLocal(Number.isFinite(entry.sessionStartedAt) && Number.isFinite(entry.at) && entry.at >= entry.sessionStartedAt);
    assertLocal(Array.isArray(entry.slices) && entry.slices.length > 0);
    for (const slice of entry.slices) {
      assertLocal(Number.isFinite(slice.start) && Number.isFinite(slice.end) && slice.end > slice.start && slice.start >= entry.sessionStartedAt && slice.end <= entry.at);
      assertLocal(slice.taskId === null || typeof slice.taskId === "string");
      assertLocal(Number.isFinite(slice.fraction) && (entry.kind === "work" ? slice.fraction > 0 : slice.fraction === 0));
    }
  }
  assertLocal(new Set(entries.map(entry => entry.id)).size === entries.length);
  for (const kind of ["work", "break"] as const) {
    const slices = entries.filter(entry => entry.kind === kind).flatMap(entry => entry.slices).sort((a, b) => a.start - b.start);
    assertLocal(slices.every((slice, index) => index === 0 || slice.start >= slices[index - 1].end));
  }
}

// Corrections are immutable exclusions from raw intervals; wall-clock boundaries and history remain intact.
export function remainingWindows(start: number, end: number, cuts: Array<{ start: number; end: number }>): Array<{ start: number; end: number }> {
  return cuts.reduce((windows, cut) => windows.flatMap(window => cut.end <= window.start || cut.start >= window.end ? [window] :
    [{ start: window.start, end: Math.min(window.end, cut.start) }, { start: Math.max(window.start, cut.end), end: window.end }].filter(part => part.end > part.start)), [{ start, end }]);
}
export const correctionCuts = (store: Correctable, kind: CorrectionKind) => (store.sessionCorrections ?? []).filter(entry => entry.kind === kind).flatMap(entry => entry.slices);

export function correctedSegments(store: Correctable, segments: TaskFocusSegment[]): TaskFocusSegment[] {
  return segments.flatMap(segment => remainingWindows(Date.parse(segment.startedAt), Date.parse(segment.endedAt), correctionCuts(store, "work"))
    .filter(window => window.end > window.start).map(window => ({ ...segment, startedAt: stamp(window.start), endedAt: stamp(window.end) })));
}

export function correctedEvents(store: Correctable, events: ProductivityEvent[], at: number): ProductivityEvent[] {
  if (!(store.sessionCorrections ?? []).length) return events;
  let result = events;
  for (const [kind, starts, ends] of [
    ["work", ["focus_started"], ["focus_stopped"]],
    ["break", ["break_started"], ["break_ended", "tracking_paused", "off_duty_started", "session_ended"]],
  ] as const) {
    const ordered = [...events].sort((a, b) => time(a) - time(b));
    const replacements = new Map<string, ProductivityEvent[]>();
    for (const event of ordered.filter(event => (starts as readonly string[]).includes(event.type))) {
      const end = ordered.slice(ordered.indexOf(event) + 1).find(item => (ends as readonly string[]).includes(item.type));
      const windows = remainingWindows(time(event), Math.min(end ? time(end) : at, at), correctionCuts(store, kind));
      const pairEnd = kind === "work" ? "focus_stopped" : "break_ended";
      replacements.set(event.id, windows.filter(window => window.end > window.start).flatMap((window, index): ProductivityEvent[] => [
        { ...event, id: `${event.id}:corrected:${index}:start`, timestamp: stamp(window.start) },
        { ...(end ?? event), id: `${event.id}:corrected:${index}:end`, type: pairEnd, timestamp: stamp(window.end),
          metadata: { ...(end?.metadata ?? event.metadata), ...(kind === "work" ? { terminal: "day_boundary" } : {}) } },
      ]));
      if (end?.type === pairEnd) replacements.set(end.id, []);
    }
    result = result.flatMap(event => replacements.get(event.id) ?? [event]);
  }
  return result.sort((a, b) => time(a) - time(b));
}

function candidates(store: ProductivityStore, state: TimerState, kind: CorrectionKind, at: number): CorrectionSlice[] {
  if (state.sessionStartedAt === null || ["idle", "off_duty"].includes(state.mode)) return [];
  const events = store.timelineEvents.filter(event => time(event) >= state.sessionStartedAt! && time(event) <= at).sort((a, b) => time(a) - time(b));
  const raw: CorrectionSlice[] = kind === "work" ? [...store.segments, ...(store.openTaskStartedAt === null ? [] : [{ taskId: store.activeTaskId, startedAt: stamp(store.openTaskStartedAt), endedAt: stamp(at) }])]
    .filter(segment => Date.parse(segment.endedAt) > state.sessionStartedAt! && Date.parse(segment.startedAt) < at)
    .flatMap(segment => {
      const start = Math.max(state.sessionStartedAt!, Date.parse(segment.startedAt));
      const boundary = events.filter(event => event.type === "focus_started" && time(event) <= start).at(-1);
      const fraction = boundary?.metadata?.breakFraction;
      const stop = boundary && events.slice(events.indexOf(boundary) + 1).find(event => event.type === "focus_stopped");
      const settledFraction = stop?.metadata?.breakFraction ?? (state.mode === "working" && state.workStartTime !== null && start >= state.workStartTime ? state.breakFraction : undefined);
      return typeof fraction === "number" && fraction > 0 && fraction === settledFraction ? [{ start, end: Math.min(at, Date.parse(segment.endedAt)), taskId: segment.taskId, fraction }] : [];
    }) : events.filter(event => event.type === "break_started").map(event => {
      const end = events.slice(events.indexOf(event) + 1).find(item => ["break_ended", "tracking_paused", "off_duty_started", "session_ended"].includes(item.type));
      return { start: Math.max(state.sessionStartedAt!, time(event)), end: Math.min(at, end ? time(end) : state.breakLimitAt ?? at), taskId: null, fraction: 0 };
    });
  return raw.flatMap(slice => remainingWindows(slice.start, slice.end, correctionCuts(store, kind)).filter(window => window.end > window.start).map(window => ({ ...slice, ...window })))
    .sort((a, b) => b.end - a.end);
}

export function correctionAvailable(store: ProductivityStore, state: TimerState, kind: CorrectionKind, at: number): number {
  const total = kind === "work" ? startOffDuty(state, at).newState.totalWorkTime : startOffDuty(state, at).newState.totalBreakTime;
  return Math.min(total, candidates(store, state, kind, at).reduce((sum, slice) => sum + minutes(slice), 0));
}

export function settleSession(store: ProductivityStore, state: TimerState, at: number): { store: ProductivityStore; state: TimerState } {
  const settled = startOffDuty(state, at).newState;
  const closed = state.mode === "working" ? recordBehaviorBoundary(store, state, "stop", at, "day_boundary") : state.mode === "breaking"
    ? appendProductivityEvent(store, "break_ended", breakEndAt(state, at), { balanceAtEnd: settled.savedBreakMinutes, terminal: "day_boundary" }) : store;
  return { store: closed, state: { ...settled, mode: state.mode, sessionEndedAt: state.sessionEndedAt, runStartedAt: runStartAt(state),
    workStartTime: state.mode === "working" ? at : null, breakStartTime: state.mode === "breaking" ? at : null,
    ...(state.mode === "breaking" ? breakBudget(settled.savedBreakMinutes, manualWalletBalance(closed, settled.savedBreakMinutes), manualWalletBalance(closed, 0), at) : {}) } };
}

export function reopenSession(store: ProductivityStore, state: TimerState, at: number): ProductivityStore {
  return state.mode === "working" ? recordBehaviorBoundary(store, state, "start", at) : state.mode === "breaking"
    ? appendProductivityEvent(store, "break_started", at, { balanceAtStart: state.savedBreakMinutes, ratio: 1 / state.breakFraction }) : store;
}

export function correctSession(store: ProductivityStore, state: TimerState, kind: CorrectionKind, amount: number, at: number, note?: string): { store: ProductivityStore; state: TimerState } {
  validateCorrections(store);
  assertLocal(Number.isFinite(amount) && amount > 0 && amount <= correctionAvailable(store, state, kind, at) + 1e-9);
  let left = amount;
  const slices: CorrectionSlice[] = [];
  for (const slice of candidates(store, state, kind, at)) {
    const taken = Math.min(left, minutes(slice));
    if (taken > 0) slices.push({ ...slice, start: slice.end - taken * 60000 });
    left -= taken;
  }
  assertLocal(Math.abs(left) < 1e-8);
  const settled = settleSession(store, state, at);
  const walletDelta = slices.reduce((sum, slice) => sum + minutes(slice) * (kind === "work" ? -slice.fraction : 1), 0);
  const entry: SessionCorrection = { id: crypto.randomUUID(), sessionId: state.sessionId ?? `session:${state.sessionStartedAt}`, sessionStartedAt: state.sessionStartedAt!, at, kind, slices, ...(note === undefined ? {} : { note }) };
  const total = kind === "work" ? "totalWorkTime" : "totalBreakTime";
  const nextState = { ...settled.state, [total]: Math.max(0, settled.state[total] - amount), savedBreakMinutes: settled.state.savedBreakMinutes + walletDelta };
  const nextStore = { ...settled.store, sessionCorrections: [...(store.sessionCorrections ?? []), entry] };
  const recorded = appendProductivityEvent(nextStore, "session_time_corrected", at, { correctionId: entry.id, kind, minutes: amount, walletDelta, sessionId: entry.sessionId });
  const changed = appendProductivityEvent(recorded, "break_balance_changed", at, { balanceMinutes: nextState.savedBreakMinutes, correctionId: entry.id });
  Object.assign(nextState, nextState.mode === "breaking" ? breakBudget(nextState.savedBreakMinutes, manualWalletBalance(changed, nextState.savedBreakMinutes), manualWalletBalance(changed, 0), at) : { breakLimitAt: null });
  validateCorrections(changed);
  return { state: nextState, store: reopenSession(changed, nextState, at) };
}


// The visible run spans accounting boundaries; immutable exclusions reduce its displayed duration.
export function runningMinutes(store: ProductivityStore, state: TimerState, at: number): number {
  const start = runStartAt(state);
  if (start === null) return 0;
  const kind = state.mode === "working" ? "work" : "break";
  const end = kind === "break" ? breakEndAt(state, at) : at;
  const removed = correctionCuts(store, kind).reduce((sum, slice) => sum + Math.max(0, Math.min(end, slice.end) - Math.max(start, slice.start)) / 60000, 0);
  return Math.max(0, (end - start) / 60000 - removed);
}
