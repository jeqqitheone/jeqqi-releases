import type { TimerState } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { appendProductivityEvent, type ProductivityStore } from "./productivity.ts";
import { correctionCuts, remainingWindows, validateCorrections, settleSession, reopenSession, type CorrectionSlice, type SessionCorrection } from "./session-corrections.ts";
import { breakBalanceAt } from "./behavior-session.ts";
import { behaviorDate } from "./behavior-days.ts";
import { manualWalletBalance } from "./manual-accounting.ts";
import { breakBudget } from "./timer-policy.ts";
import { reconcileRewards, rewardBalance } from "./rewards.ts";

export interface HistoricalScope { date: string; taskId: string | null }
export interface LifetimeCorrectionCommand extends HistoricalScope { id: string; minutes: number; note?: string }
interface HistoricalSlice extends CorrectionSlice { sessionId: string; sessionStartedAt: number }
const time = (timestamp: string) => Date.parse(timestamp);
const minutes = (slice: { start: number; end: number }) => (slice.end - slice.start) / 60000;
const scopeBounds = (date: string) => {
  const begin = new Date(date + "T00:00:00");
  const end = new Date(begin); end.setDate(end.getDate() + 1);
  assertLocal(Number.isFinite(begin.getTime()) && behaviorDate(begin.getTime()) === date);
  return { start: begin.getTime(), end: end.getTime() };
};

// A historical correction reuses the same immutable exclusions as current-session correction.
// Only closed native segments with agreeing original earning boundaries can reverse credit.
function historicalSlices(store: ProductivityStore, state: TimerState, at: number): HistoricalSlice[] {
  const events = [...new Map([...store.timelineEvents, ...(store.sessionHistory ?? []).flatMap(session => session.events ?? [])].map(event => [event.id, event])).values()]
    .filter(event => time(event.timestamp) <= at).sort((a, b) => time(a.timestamp) - time(b.timestamp));
  const liveStart = state.sessionStartedAt ?? Infinity;
  const raw = [...new Map([...(store.sessionHistory ?? []).flatMap(session => session.focusSegments ?? []), ...store.segments]
    .map(segment => [[segment.startedAt, segment.endedAt].join("|"), segment])).values()];
  const slices = raw.filter(segment => time(segment.endedAt) <= at && time(segment.endedAt) <= liveStart && time(segment.endedAt) > time(segment.startedAt))
    .flatMap(segment => {
      const start = time(segment.startedAt); const end = time(segment.endedAt);
      const boundary = events.filter(event => event.type === "focus_started" && time(event.timestamp) <= start).at(-1);
      const stop = boundary && events.slice(events.indexOf(boundary) + 1).find(event => ["focus_started", "focus_stopped"].includes(event.type));
      const fraction = boundary?.metadata?.breakFraction;
      const assigned = boundary && events.slice(events.indexOf(boundary) + 1).filter(event => time(event.timestamp) <= start).reduce<unknown>((task, event) =>
        event.type === "task_changed" ? event.metadata?.newTaskId : event.type === "task_completed" && event.metadata?.taskId === task ? null : task, boundary.metadata?.taskId);
      const earning = segment.earning;
      const provenance = assigned === (earning === undefined ? segment.taskId : earning.taskId) && (earning === undefined || earning.source === "tracked" && earning.fraction === fraction);
      const valid = provenance && boundary?.metadata?.behaviorVersion === 1 && stop?.type === "focus_stopped" && stop.metadata?.behaviorVersion === 1 &&
        typeof fraction === "number" && Number.isFinite(fraction) && fraction > 0 && fraction === stop.metadata?.breakFraction && end <= time(stop.timestamp);
      const archive = (store.sessionHistory ?? []).find(session => time(session.startedAt) <= start && time(session.endedAt) >= end);
      const session = events.filter(event => event.type === "session_started" && time(event.timestamp) <= start).at(-1);
      const sessionStartedAt = archive ? time(archive.startedAt) : session ? time(session.timestamp) : boundary ? time(boundary.timestamp) : start;
      const sessionId = archive ? String(archive.id) : typeof session?.metadata?.sessionId === "string" ? session.metadata.sessionId : "historical:" + boundary?.id;
      return valid ? remainingWindows(start, end, correctionCuts(store, "work"))
        .filter(window => window.end > window.start).map(window => ({ ...window, taskId: segment.taskId, fraction, sessionId, sessionStartedAt })) : [];
    }).sort((a, b) => a.start - b.start);
  assertLocal(slices.every((slice, index) => index === 0 || slice.start >= slices[index - 1].end));
  return slices;
}

const selectedSlices = (store: ProductivityStore, state: TimerState, scope: HistoricalScope, at: number) => {
  const bounds = scopeBounds(scope.date);
  return historicalSlices(store, state, at).filter(slice => slice.taskId === scope.taskId)
    .map(slice => ({ ...slice, start: Math.max(bounds.start, slice.start), end: Math.min(bounds.end, slice.end) }))
    .filter(slice => slice.end > slice.start).sort((a, b) => b.end - a.end);
};
export function historicalWorkAvailable(store: ProductivityStore, state: TimerState, scope: HistoricalScope, at: number): number {
  validateCorrections(store);
  return selectedSlices(store, state, scope, at).reduce((sum, slice) => sum + minutes(slice), 0);
}
export function historicalWorkScopes(store: ProductivityStore, state: TimerState, at: number): Array<HistoricalScope & { minutes: number }> {
  validateCorrections(store);
  const scopes = new Map<string, HistoricalScope & { minutes: number }>();
  for (const slice of historicalSlices(store, state, at)) {
    const first = new Date(slice.start); first.setHours(0, 0, 0, 0);
    for (let cursor = first.getTime(); cursor < slice.end;) {
      const next = new Date(cursor); next.setDate(next.getDate() + 1);
      const date = behaviorDate(cursor); const key = date + "|" + slice.taskId;
      const scope = scopes.get(key) ?? { date, taskId: slice.taskId, minutes: 0 };
      scopes.set(key, { ...scope, minutes: scope.minutes + Math.max(0, Math.min(next.getTime(), slice.end) - Math.max(cursor, slice.start)) / 60000 });
      cursor = next.getTime();
    }
  }
  return [...scopes.values()].filter(scope => scope.minutes > 0).sort((a, b) => b.date.localeCompare(a.date) || String(a.taskId).localeCompare(String(b.taskId)));
}

export function correctLifetimeWork(store: ProductivityStore, state: TimerState, command: LifetimeCorrectionCommand, at: number): { store: ProductivityStore; state: TimerState } {
  validateCorrections(store);
  assertLocal(typeof command.id === "string" && command.id.length > 0 && Number.isFinite(at));
  assertLocal(command.note === undefined || typeof command.note === "string");
  const prior = (store.sessionCorrections ?? []).filter(entry => entry.correctionId === command.id);
  assertLocal(prior.length === 0 || prior.every(entry => entry.scope === "historical" && entry.historicalDate === command.date && entry.requestedMinutes === command.minutes && entry.slices.every(slice => slice.taskId === command.taskId) && entry.note === command.note));
  if (prior.length > 0) return { store, state };
  assertLocal(Number.isFinite(command.minutes) && command.minutes > 0 && command.minutes <= historicalWorkAvailable(store, state, command, at) + 1e-9);
  let left = command.minutes;
  const chosen = selectedSlices(store, state, command, at).map(slice => {
    const taken = Math.min(left, minutes(slice)); left -= taken;
    return { ...slice, start: slice.end - taken * 60000 };
  }).filter(slice => slice.end > slice.start);
  assertLocal(Math.abs(left) < 1e-8);
  const session = state.mode === "breaking" ? settleSession(store, state, at) : { store, state };
  const before = manualWalletBalance(store, breakBalanceAt(state, at));
  const groups = [...new Set(chosen.map(slice => slice.sessionId))].map(sessionId => chosen.filter(slice => slice.sessionId === sessionId));
  const entries: SessionCorrection[] = groups.map((slices, index) => ({
    id: command.id + ":" + index, correctionId: command.id, scope: "historical", sessionId: slices[0].sessionId, sessionStartedAt: slices[0].sessionStartedAt,
    at, kind: "work", historicalDate: command.date, requestedMinutes: command.minutes,
    slices: slices.map(({ sessionId: _sessionId, sessionStartedAt: _started, ...slice }) => slice),
    normalCreditReversed: slices.reduce((sum, slice) => sum + minutes(slice) * slice.fraction, 0),
    walletBefore: before, walletAfter: before, rewardAdjustment: 0,
    ...(command.note === undefined ? {} : { note: command.note }),
  }));
  const normal = entries.reduce((sum, entry) => sum + entry.normalCreditReversed!, 0);
  const excluded = { ...session.store, sessionCorrections: [...(session.store.sessionCorrections ?? []), ...entries] };
  const reconciled = reconcileRewards(excluded, at);
  const rewardAdjustment = rewardBalance(reconciled) - rewardBalance(session.store);
  const nextState = { ...session.state, savedBreakMinutes: session.state.savedBreakMinutes - normal };
  const after = before - normal + rewardAdjustment;
  const annotated = { ...reconciled, sessionCorrections: reconciled.sessionCorrections!.map(entry => entry.correctionId === command.id ? { ...entry, walletAfter: after, rewardAdjustment } : entry) };
  const recorded = appendProductivityEvent(annotated, "session_time_corrected", at, { scope: "historical", correctionId: command.id, kind: "work", historicalDate: command.date, taskId: command.taskId,
    minutes: command.minutes, normalCreditReversed: normal, rewardAdjustment, walletDelta: after - before, walletBefore: before, walletAfter: after, sessionIds: entries.map(entry => entry.sessionId).join(",") });
  const changed = appendProductivityEvent(recorded, "break_balance_changed", at, { balanceMinutes: after, correctionId: command.id });
  Object.assign(nextState, nextState.mode === "breaking" ? breakBudget(nextState.savedBreakMinutes, after, manualWalletBalance(changed, 0), at, state.breakDebtGraceSeconds, nextState) : {});
  validateCorrections(changed);
  return { state: nextState, store: state.mode === "breaking" ? reopenSession(changed, nextState, at) : changed };
}
