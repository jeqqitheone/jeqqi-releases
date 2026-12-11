import { graceMillis } from "./timer-policy.ts";
import { excludedMillis, salahWindows } from "./salah-exclusion.ts";
import { type SessionCorrection } from "./session-corrections.ts";
import type { ProductivityEvent } from "../../shared/types.ts";
import type { ProductivityStore } from "./productivity.ts";
import { assertLocal, validateProductivityEvent } from "./local-records.ts";
import { manualTotals, manualWalletDelta, validateManualStore, type ManualEntry } from "./manual-accounting.ts";
import { behaviorDate } from "./behavior-days.ts";
import { projectWorkDebt } from "./work-wallet-projection.ts";
import { correctedBreak } from "./work-correction-data.ts";
import {projectRecoveryTrace} from "./debt-recovery.ts";

const MINUTE = 60000;
type Mode = "work" | "break" | "hold" | "unknown";
type Kind = Mode | "manual_work" | "manual_break" | "adjustment" | "reset" | "expiration" | "reward" | "anchor";
type Resolution = "work" | "adjustment" | "mixed" | "reset" | "unknown" | "open";
interface Point { at: number; balance: number | null; mode: Mode; ratio: number | null; reset: boolean; correction?: boolean; graceStart?: number; graceEnd?: number }
// A trace is a recorded wallet interval or a posted ledger movement, never a live wallet projection.
export interface Trace {
  manualEntryId?:string;
  from: number; to: number; before: number | null; after: number | null; kind: Kind; ratio: number | null;
  earned: number | null; taken: number | null; correction?: number; earnedWindow?: { from: number; to: number; linear: boolean };
}
export interface HistoricalDebtEpisode {
  startedAt: number; endedAt: number | null; startingDebtMinutes: number; deepestDebtMinutes: number;
  repaidMinutes: number; resolution: Resolution; origin: "activity" | "correction"; ratio: number | null; correctedAt: number | null;
}
interface NegativeSlice { from: number; to: number; before: number; after: number; repaid: number; overrun: number; ratio: number | null; episode: HistoricalDebtEpisode | null }
export interface BreakHistory {
  excluded?: import("./salah-exclusion.ts").ExcludedWindow[];
  expirations?: import("./wallet-reset.ts").WalletExpiration[];
  corrections?: SessionCorrection[]; trace: Trace[]; episodes: HistoricalDebtEpisode[]; negative: NegativeSlice[]; manual: ManualEntry[];
}
export interface BreakPattern {
  earnedComplete:boolean;takenComplete:boolean;debtComplete:boolean;
  key: string; earnedMinutes: number; takenMinutes: number; episodeCount: number; deepestDebtMinutes: number;
  timeBelowZeroMinutes: number; depthArea: number;
}
export interface RatioPattern extends Omit<BreakPattern, "key"> { ratio: number | null; averageDebtDepthMinutes: number | null }
export interface BreakAnalytics {
  correctionComplete:boolean;
  expiredCreditMinutes: number;
  carriedCreditMinutes: number;
  hasActivityData: boolean; earnedComplete: boolean; takenComplete: boolean; debtCoverage: "none" | "partial" | "complete";
  breakEarnedMinutes: number; breakTakenMinutes: number; manualEarnedMinutes: number; manualTakenMinutes: number;
  netActivityMinutes: number; utilization: number | null; correctionMinutes: number;
  episodeCount: number; startedEpisodeCount: number; carriedEpisodeCount: number; correctionEpisodeCount: number;
  deepestDebtMinutes: number; timeBelowZeroMinutes: number; averageDebtDepthMinutes: number | null; medianEpisodeDepthMinutes: number | null;
  breakOverrunMinutes: number; debtRepaidMinutes: number; repaidEpisodeCount: number; unresolvedEpisodeCount: number;
  adjustedEpisodeCount: number; mixedEpisodeCount: number; correctionAffectedEpisodeCount: number; resetEpisodeCount: number; incompleteEpisodeCount: number;
  averageRepaymentMinutes: number | null; longestRepaymentMinutes: number | null;
  episodes: HistoricalDebtEpisode[]; days: BreakPattern[]; ratios: RatioPattern[];
  activeDaysWithDebtPercent: number | null; averageDailyEarnedMinutes: number | null; averageDailyTakenMinutes: number | null;
}
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const time = (event: ProductivityEvent) => Date.parse(event.timestamp);
const ratioOf = (event: ProductivityEvent): number | null => finite(event.metadata?.breakFraction) ? 1 / event.metadata.breakFraction
  : finite(event.metadata?.ratio) ? event.metadata.ratio : null;
const pointTypes = new Set(["focus_started", "focus_stopped", "break_started", "break_ended", "away_started", "pause_started", "resume_started", "off_duty_started", "tracking_paused", "tracking_resumed", "behavior_sample", "break_balance_changed", "debt_began", "debt_repaid", "salah_started", "salah_completed"]);

function nativePoints(store: ProductivityStore): Point[] {
  const events = [...new Map([...(store.sessionHistory ?? []).flatMap(session => session.events ?? []), ...store.timelineEvents]
    .map(event => [event.id, event])).values()];
  events.forEach(validateProductivityEvent);
  const resets = new Set([...(store.timerEvents ?? []).filter(event => event.eventType === "session_reset").map(event => event.timestamp),
    ...events.filter(event => event.metadata?.terminal === "session_complete").map(time)]);
  const ordered = [...events.map(event => ({ at: time(event), event })), ...[...resets].map(at => ({ at, event: null }))]
    .sort((a, b) => a.at - b.at || Number(a.event === null) - Number(b.event === null));
  let mode: Mode = "unknown"; let ratio: number | null = null;
  let grace: Pick<Point, "graceStart" | "graceEnd"> = {};
  return ordered.flatMap(({ at, event }): Point[] => {
    assertLocal(finite(at));
    if (event === null) {
      const reset = (store.timerEvents ?? []).find(item => item.eventType === "session_reset" && item.timestamp === at);
      mode = reset?.metadata?.activeMode === "working" ? "work" : reset?.metadata?.activeMode === "breaking" ? "break" : "hold";
      ratio = finite(reset?.metadata?.breakFraction) ? 1 / reset.metadata.breakFraction : null;
      return [{ at, balance: 0, mode, ratio, reset: true }];
    }
    if (!pointTypes.has(event.type)) return [];
    grace = event.type === "break_started" || event.type === "salah_completed" && event.metadata?.sourceMode === "breaking" ? { graceStart: event.metadata?.breakZeroAt as number | undefined, graceEnd: event.metadata?.breakGraceEndsAt as number | undefined } : grace;
    const value = event.metadata?.nativeBalanceMinutes ?? event.metadata?.balanceMinutes ?? event.metadata?.balanceAtStart ?? event.metadata?.balanceAtEnd;
    const recordedRatio = ratioOf(event);
    assertLocal(recordedRatio === null || finite(recordedRatio));
    const modes: Partial<Record<ProductivityEvent["type"], Mode>> = {
      focus_started: "work", focus_stopped: event.metadata?.sourceMode === "breaking" ? "break" : "hold",
      break_started: "break", break_ended: mode === "break" ? "hold" : mode,
      tracking_paused: "hold", away_started: "hold", pause_started: "hold", off_duty_started: "hold",
      salah_started: "hold", salah_completed: event.metadata?.sourceMode==="working"?"work":event.metadata?.sourceMode==="breaking"?"break":"hold",
    };
    mode = modes[event.type] ?? mode;
    ratio = recordedRatio ?? (event.type === "focus_started" || event.type === "break_started" ? null : ratio);
    const correction = event.type === "break_balance_changed";
    mode = correction && mode !== "hold" ? "unknown" : mode;
    return [{ at, balance: finite(value) ? value : null, mode, ratio, reset: false, correction, ...grace }];
  });
}

export function prepareBreakHistory(store: ProductivityStore): BreakHistory {
  validateManualStore(store);
  const points = nativePoints(store);
  const manual = store.manualEntries ?? [];
  const rewards:Array<{at:number;delta:number;snapshot?:{before:number;after:number}}> = [...(store.economy?.grants ?? []).map(event => ({ at: event.at, delta: event.granted,snapshot:{before:event.walletBefore-(event.recoveryOffsetBefore??0),after:event.walletAfter-(event.recoveryOffsetBefore??0)} })), ...(store.achievements?.milestones??[]).map(event=>({at:event.at,delta:event.minutes})), ...(store.economy?.reversals ?? []).map(event => ({ at: event.at, delta: event.delta }))];
  const postings = [...manual.map((entry, index) => ({ index, at: Date.parse(entry.createdAt), apply: (native: number | null) => post(entry, Date.parse(entry.createdAt), native) })),
    ...rewards.map((event, index) => ({ index: manual.length + index, at: event.at, apply: (native: number | null) => movement(event.at, native, event.delta, "reward",event.snapshot) })),
    ...(store.walletReset?.events ?? []).map((event, index) => ({ index: manual.length + rewards.length + index, at: event.at, apply: (native: number | null) => movement(event.at, native, -event.expired, "expiration") }))]
    .sort((a, b) => a.at - b.at || a.index - b.index);
  const trace: Trace[] = [];
  let offset: number | null = 0; let posting = 0; let effective: number | null = null;
  // A clear without its recorded Reset Session time cannot locate the cleared prefix historically.
  offset = store.manualWalletCleared?.through && !points.some(point => point.reset) ? null : offset;
  const emit = (item: Trace) => { trace.push(item); effective = item.after; };
  const post = (entry: ManualEntry, at: number, native: number | null) => {
    native = entry.kind === "wallet_reset" ? entry.walletBoundary?.nativeBalance ?? native : native;
    const before = native !== null && offset !== null ? native + offset : null;
    const kinds = { work: "manual_work", break: "manual_break", wallet_adjustment: "adjustment", wallet_reset: "reset" } as const;
    const known = entry.kind==="work"&&entry.correction!==undefined||entry.revision === 0 && !entry.deleted;
    const anchor = native ?? entry.walletBoundary?.nativeBalance ?? null;
    const reset = known && entry.kind === "wallet_reset";
    offset = reset ? (anchor === null ? null : -anchor) : known && offset !== null ? offset + (entry.deleted?0:manualWalletDelta(entry)) : null;
    const after = reset ? 0 : native !== null && offset !== null ? native + offset : null;
    emit({ from: at, to: at, before, after, kind: known ? kinds[entry.kind] : "unknown",manualEntryId:entry.id,
      ratio: entry.kind === "work" ? entry.ratio : null,
      earned: known && !entry.deleted&&entry.kind === "work" ? entry.minutes / entry.ratio : 0,
      taken: known && entry.kind === "break" ? entry.minutes : 0,
      correction: known && entry.kind === "wallet_adjustment" ? entry.delta : 0 });
  };
  const movement = (at: number, native: number | null, delta: number, kind: "reward" | "expiration",snapshot?:{before:number;after:number}) => {
    const before = snapshot?.before??(native !== null && offset !== null ? native + offset : null);
    offset = offset === null ? null : offset + delta;
    emit({ from: at, to: at, before, after: snapshot?.after??(native !== null && offset !== null ? native + offset : null), kind, ratio: null, earned: 0, taken: 0 });
  };
  const linearInterval = (left: Point, right: Point) => {
    right = (right.reset || right.correction) && left.mode === "hold" ? { ...right, balance: left.balance, ratio: left.ratio }
      : right.correction ? { ...right, balance: null } : right;
    const elapsed = (right.at - left.at) / MINUTE;
    const delta = left.balance !== null && right.balance !== null ? right.balance - left.balance : null;
    assertLocal(delta === null || finite(delta));
    const earned = left.mode === "work" ? right.correction ? null : delta !== null ? delta >= 0 ? delta : null : left.ratio !== null && Number.isFinite(elapsed) ? elapsed / left.ratio : null : 0;
    const taken = left.mode === "break" ? Number.isFinite(elapsed) ? elapsed : null : 0;
    const ratio = left.ratio === right.ratio ? left.ratio : null;
    // Native crossing timestamps come from a one-second poll; its balance snapshot can differ by one poll.
    const linear = delta !== null && (left.mode === "hold" && delta === 0 || left.mode === "break" && (Math.abs(delta + elapsed) <= 1 / 60 + 1e-6 || left.graceStart !== undefined && left.graceEnd !== undefined && left.at >= left.graceStart && right.at <= left.graceEnd && delta === 0) ||
      left.mode === "work" && ratio !== null && Math.abs(delta - elapsed / ratio) <= 1 / 60 / ratio + 1e-6);
    const nativeAt = (at: number): number | null => linear ? left.mode === "hold" ? left.balance
      : left.balance! + delta! * (at - left.at) / (right.at - left.at) : null;
    let cursor = left.at;
    const span = (to: number) => {
      if (to <= cursor) return;
      const fraction = Number.isFinite(elapsed) ? (to - cursor) / (right.at - left.at) : 0;
      emit({ from: cursor, to, before: offset !== null && nativeAt(cursor) !== null ? nativeAt(cursor)! + offset : null,
        after: offset !== null && nativeAt(to) !== null ? nativeAt(to)! + offset : null, kind: left.mode, ratio: left.mode === "work" && !linear ? null : ratio,
        earned: earned === null ? null : earned * fraction, taken: taken === null ? null : taken * fraction,
        earnedWindow: { from: left.at, to: right.at, linear: left.mode !== "work" || ratio !== null && (delta === null || linear) } });
      cursor = to;
    };
    while (posting < postings.length && postings[posting].at <= right.at) {
      const item = postings[posting++]; span(item.at); item.apply(nativeAt(item.at));
    }
    span(right.at);
  };
  // Grace is a flat wallet interval inside normal elapsed Break, not a linear debt ramp.
  const interval = (left: Point, right: Point) => {
    const boundaries = left.mode === "break" && left.balance !== null && Number.isFinite(right.at)
      ? [left.graceStart, left.graceEnd].filter((at): at is number => at !== undefined && at > left.at && at < right.at).sort((a, b) => a - b) : [];
    const points = [left, ...boundaries.map(at => ({ ...left, at, balance: left.balance! - (at - left.at -
      graceMillis(left.at, at, left.graceStart!, left.graceEnd!)) / MINUTE })), right];
    points.slice(1).forEach((point, index) => linearInterval(points[index], point));
  };
  let previous: Point | null = null;
  for (const point of points) {
    if (previous !== null && point.at > previous.at) interval(previous, point);
    while (posting < postings.length && postings[posting].at <= point.at) {
      const item = postings[posting++]; item.apply(point.at === item.at ? point.balance : null);
    }
    offset = point.reset ? 0 : offset;
    const after = point.balance !== null && offset !== null ? point.balance + offset : null;
    emit({ from: point.at, to: point.at, before: effective, after, kind: point.reset ? "reset" : point.correction ? "adjustment" : "anchor",
      ratio: point.ratio, earned: 0, taken: 0, correction: point.correction && effective !== null && after !== null ? after - effective : 0 });
    previous = point;
  }
  const last = previous ?? { at: postings[posting]?.at ?? 0, balance: null, ratio: null, reset: false, mode: "unknown" as const };
  interval(last, { ...last, at: Infinity, ratio: null, balance: last.mode === "hold" ? last.balance : null });
  return { trace:projectRecoveryTrace(trace,store), manual, excluded:salahWindows(store.timelineEvents), expirations: store.walletReset?.events ?? [], corrections: store.sessionCorrections ?? [], ...deriveEpisodes(projectRecoveryTrace(projectWorkDebt(trace,manual),store)) };
}

function deriveEpisodes(trace: Trace[]): Pick<BreakHistory, "episodes" | "negative"> {
  const episodes: HistoricalDebtEpisode[] = []; const negative: NegativeSlice[] = [];
  let open: HistoricalDebtEpisode | null = null;
  const close = (at: number, resolution: Resolution) => {
    if (open === null) return;
    open.endedAt = at; open.resolution = resolution; open = null;
  };
  for (const item of trace) {
    const { before, after, from, to, kind, ratio } = item;
    if (before === null || after === null || kind === "anchor" || kind === "unknown") {
      if (Number.isFinite(to) && (kind !== "anchor" || before !== after)) close(from, "unknown");
      continue;
    }
    const movement = after - before;
    const crossing = movement === 0 ? from : from + (to - from) * -before / movement;
    const administrative = kind === "adjustment" || kind === "reset" || kind === "expiration";
    if (before >= 0 && after < 0) {
      open = { startedAt: to === from ? from : crossing, endedAt: null, startingDebtMinutes: to === from ? -after : 0,
        deepestDebtMinutes: -after, repaidMinutes: 0, resolution: "open", origin: administrative ? "correction" : "activity", ratio, correctedAt: administrative ? from : null };
      episodes.push(open);
    }
    const repaid = (kind === "work" || kind === "manual_work" || kind === "reward") && before < 0 ? Math.min(-before, Math.max(0, movement)) : 0;
    const overrun = (kind === "break" || kind === "manual_break") ? Math.max(0, -after) - Math.max(0, -before) : 0;
    if (open !== null) {
      open.correctedAt = administrative && movement !== 0 ? open.correctedAt ?? from : open.correctedAt;
      open.deepestDebtMinutes = Math.max(open.deepestDebtMinutes, -before, -after);
      open.repaidMinutes += repaid;
    }
    if (before < 0 || after < 0) {
      const start = to === from || before < 0 ? from : crossing;
      const end = to === from || after < 0 ? to : crossing;
      negative.push({ from: start, to: end, before: Math.max(0, -before), after: Math.max(0, -after), repaid, overrun,
        ratio, episode: open });
    }
    if (before < 0 && after >= 0) close(to === from ? to : crossing, kind === "reset" ? "reset" : administrative ? "adjustment" : open?.correctedAt !== null && open !== null ? "mixed" : "work");
  }
  return { episodes, negative };
}

const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b); const middle = Math.floor(sorted.length / 2);
  return sorted.length ? sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2 : null;
};
function clipped(item: { from: number; to: number }, start: number | null, end: number) {
  const from = Math.max(item.from, start ?? item.from); const to = Math.min(item.to, end);
  const instant = item.from === item.to;
  return { from, to, included: instant ? from === item.from && to === item.to : to > from,
    fraction: instant ? 1 : Number.isFinite(item.to) ? Math.max(0, to - from) / (item.to - item.from) : 0 };
}
function calendarSlices(from: number, to: number): Array<{ key: string; from: number; to: number }> {
  const result = [];
  for (let at = from; at < to;) {
    const next = new Date(at); next.setHours(0, 0, 0, 0); next.setDate(next.getDate() + 1);
    const end = Math.min(to, next.getTime()); result.push({ key: behaviorDate(at), from: at, to: end }); at = end;
  }
  return result;
}
const pattern = (key: string): BreakPattern => ({ key, earnedComplete:true,takenComplete:true,debtComplete:true,earnedMinutes: 0, takenMinutes: 0, episodeCount: 0, deepestDebtMinutes: 0, timeBelowZeroMinutes: 0, depthArea: 0 });

export function summarizeBreakHistory(history: BreakHistory, start: number | null, end: number): BreakAnalytics {
  assertLocal(finite(end) && (start === null || finite(start) && start <= end));
  const days = new Map<string, BreakPattern>(); const ratios = new Map<number | null, BreakPattern>();
  const day = (key: string) => { const row = days.get(key) ?? pattern(key); days.set(key, row); return row; };
  const ratio = (key: number | null) => { const row = ratios.get(key) ?? pattern(String(key)); ratios.set(key, row); return row; };
  let earned = 0; let taken = 0; let correction = 0; let known = 0; let unknown = 0;
  let earnedComplete = true; let takenComplete = true; let hasActivityData = false;
  let snapshotKnown=false,correctionComplete=true;
  for (const item of history.trace) {
    const clip = clipped(item, start, end);
    if (!clip.included) continue;
    snapshotKnown||=item.kind!=="anchor"&&item.before!==null&&item.after!==null;
    correctionComplete&&=item.kind!=="unknown"||item.manualEntryId===undefined;
    const native = item.kind === "work" || item.kind === "break";
    const duration = Math.max(0, clip.to - clip.from - excludedMillis(history.excluded??[],clip.from,clip.to)) / MINUTE;
    known += item.before !== null && item.after !== null ? duration : 0;
    unknown += item.before === null || item.after === null ? duration : 0;
    const earningSupported = item.earnedWindow?.linear !== false || clipped(item.earnedWindow, start, end).fraction === 1;
    earnedComplete = earnedComplete && !(item.kind === "work" && (item.earned === null || !earningSupported));
    takenComplete = takenComplete && !(item.kind === "break" && item.taken === null);
    const support={debtComplete:item.before!==null&&item.after!==null,earnedComplete:!(item.kind==="work"&&(item.earned===null||!earningSupported)),takenComplete:!(item.kind==="break"&&item.taken===null)};
    native&&Number.isFinite(item.to)&&(ratio(item.ratio).debtComplete&&=support.debtComplete,ratio(item.ratio).earnedComplete&&=support.earnedComplete,ratio(item.ratio).takenComplete&&=support.takenComplete);
    for(const slice of native?calendarSlices(clip.from,clip.to):[]){day(slice.key).debtComplete&&=support.debtComplete;day(slice.key).earnedComplete&&=support.earnedComplete;day(slice.key).takenComplete&&=support.takenComplete;}
    hasActivityData ||= native && duration > 0 && Number.isFinite(item.to);
    correction += item.correction ?? 0;
    if (!native || !Number.isFinite(item.to)) continue;
    const e = earningSupported ? (item.earned ?? 0) * clip.fraction : 0; const b = (item.taken ?? 0) * clip.fraction;
    earned += e; taken += b; ratio(item.ratio).earnedMinutes += e; ratio(item.ratio).takenMinutes += b;
    for (const slice of calendarSlices(clip.from, clip.to)) {
      const share = (slice.to - slice.from) / (clip.to - clip.from);
      day(slice.key).earnedMinutes += item.earnedWindow?.linear === false ? 0 : e * share; day(slice.key).takenMinutes += b * share;
    }
    if (item.earnedWindow?.linear === false) day(behaviorDate(item.earnedWindow.to)).earnedMinutes += e;
  }
  for (const entry of history.corrections ?? []) {
    for (const slice of entry.slices) {
      const from = Math.max(slice.start, start ?? slice.start); const to = Math.min(slice.end, end);
      if (from >= to) continue;
      const amount = (to - from) / MINUTE;
      const e = entry.kind === "work" ? amount * slice.fraction : 0;
      const b = entry.kind === "break" ? amount : 0;
      earned -= e; taken -= b;
      const key = entry.kind === "work" ? 1 / slice.fraction : null;
      ratio(key).earnedMinutes -= e; ratio(key).takenMinutes -= b;
      for (const part of calendarSlices(from, to)) {
        const share = (part.to - part.from) / (to - from);
        day(part.key).earnedMinutes -= e * share; day(part.key).takenMinutes -= b * share;
      }
    }
  }
  const manual = manualTotals({ manualEntries: history.manual }, start === null ? null : behaviorDate(start), behaviorDate(end));
  for (const entry of history.manual.filter(entry => !entry.deleted && (entry.kind === "work" || entry.kind === "break") &&
    (start === null || entry.date >= behaviorDate(start)) && entry.date <= behaviorDate(end))) {
    const posting=history.trace.find(item=>item.manualEntryId===entry.id),supported=posting!==undefined&&posting.before!==null&&posting.after!==null;
    day(entry.date).debtComplete&&=supported;ratio(entry.kind==="work"?entry.ratio:null).debtComplete&&=supported;
    const e = entry.kind === "work" ? entry.minutes / entry.ratio : 0; const b = entry.kind === "break" ? entry.minutes : entry.kind==="work"?-correctedBreak(entry.correction):0;
    day(entry.date).earnedMinutes += e; day(entry.date).takenMinutes += b;
    ratio(entry.kind === "work" ? entry.ratio : null).earnedMinutes += e; ratio(entry.kind === "work" ? entry.ratio : null).takenMinutes += b;
    hasActivityData = true;
  }
  earned += manual.earnedBreakMinutes; taken += manual.breakMinutes;
  const episodes = history.episodes.filter(episode => episode.startedAt <= end && (episode.endedAt === null || episode.endedAt > (start ?? -Infinity)));
  const activity = episodes.filter(episode => episode.origin === "activity");
  const starts = activity.filter(episode => episode.startedAt >= (start ?? -Infinity));
  for (const episode of starts) { day(behaviorDate(episode.startedAt)).episodeCount++; ratio(episode.ratio).episodeCount++; }
  let depth = 0; let below = 0; let area = 0; let overrun = 0; let repaid = 0; let unattributed = 0;
  const peaks = new Map<HistoricalDebtEpisode, number>(); const paid = new Map<HistoricalDebtEpisode, number>();
  for (const item of history.negative) {
    const clip = clipped(item, start, end);
    if (!clip.included) continue;
    const elapsed = (clip.to - clip.from - excludedMillis(history.excluded??[],clip.from,clip.to)) / MINUTE;
    overrun += item.overrun * clip.fraction; repaid += item.repaid * clip.fraction;
    unattributed += item.episode === null ? elapsed : 0;
    if (item.episode?.origin !== "activity") continue;
    const at = (instant: number) => item.from === item.to ? Math.max(item.before, item.after) : !Number.isFinite(item.to) ? item.before
      : item.before + (item.after - item.before) * (instant - item.from) / (item.to - item.from);
    const peak = Math.max(at(clip.from), at(clip.to)); const integral = (at(clip.from) + at(clip.to)) / 2 * elapsed;
    depth = Math.max(depth, peak); below += elapsed; area += integral;
    peaks.set(item.episode, Math.max(peaks.get(item.episode) ?? 0, peak));
    paid.set(item.episode, (paid.get(item.episode) ?? 0) + item.repaid * clip.fraction);
    ratio(item.ratio).deepestDebtMinutes = Math.max(ratio(item.ratio).deepestDebtMinutes, peak);
    ratio(item.ratio).timeBelowZeroMinutes += elapsed; ratio(item.ratio).depthArea += integral;
    const slices = item.from === item.to ? [{ key: behaviorDate(item.from), from: item.from, to: item.to }] : calendarSlices(clip.from, clip.to);
    for (const slice of slices) {
      const row = day(slice.key); row.deepestDebtMinutes = Math.max(row.deepestDebtMinutes, at(slice.from), at(slice.to));
      const included=(slice.to-slice.from-excludedMillis(history.excluded??[],slice.from,slice.to))/MINUTE;
      row.timeBelowZeroMinutes += included;
      row.depthArea += (at(slice.from) + at(slice.to)) / 2 * included;
    }
  }
  const resolved = (resolution: Resolution) => activity.filter(episode => episode.resolution === resolution && episode.endedAt! <= end);
  const repayments = resolved("work").map(episode => {const from=Math.max(episode.startedAt,start??episode.startedAt);return (episode.endedAt!-from-excludedMillis(history.excluded??[],from,episode.endedAt!))/MINUTE;});
  const daily = [...days.values()].sort((a, b) => a.key.localeCompare(b.key));
  const active = daily.filter(row => row.earnedMinutes > 0 || row.takenMinutes > 0);
  const result: BreakAnalytics = { correctionComplete,hasActivityData, earnedComplete, takenComplete, debtCoverage: known === 0 ? snapshotKnown?"partial":"none" : unknown > 0 || unattributed > 0 ? "partial" : "complete",
    carriedCreditMinutes: (history.expirations ?? []).filter(event => (start === null || event.at >= start) && event.at <= end).reduce((sum, event) => sum + (event.carried ?? 0), 0),
    expiredCreditMinutes: (history.expirations ?? []).filter(event => (start === null || event.at >= start) && event.at <= end).reduce((sum, event) => sum + event.expired, 0),
    breakEarnedMinutes: earned, breakTakenMinutes: taken, manualEarnedMinutes: manual.earnedBreakMinutes, manualTakenMinutes: manual.breakMinutes,
    netActivityMinutes: earned - taken, utilization: earned > 0 && earnedComplete && takenComplete ? taken / earned : null, correctionMinutes: correction,
    episodeCount: activity.length, startedEpisodeCount: starts.length, carriedEpisodeCount: activity.length - starts.length,
    correctionEpisodeCount: episodes.length - activity.length, deepestDebtMinutes: depth, timeBelowZeroMinutes: below,
    averageDebtDepthMinutes: below > 0 ? area / below : null, medianEpisodeDepthMinutes: median([...peaks.values()]),
    breakOverrunMinutes: overrun, debtRepaidMinutes: repaid, repaidEpisodeCount: repayments.length,
    unresolvedEpisodeCount: activity.filter(episode => episode.endedAt === null || episode.endedAt > end).length,
    adjustedEpisodeCount: resolved("adjustment").length, mixedEpisodeCount: resolved("mixed").length,
    correctionAffectedEpisodeCount: activity.filter(episode => episode.correctedAt !== null && episode.correctedAt <= end).length,
    resetEpisodeCount: resolved("reset").length, incompleteEpisodeCount: resolved("unknown").length,
    averageRepaymentMinutes: average(repayments), longestRepaymentMinutes: repayments.length ? repayments.reduce((max, value) => Math.max(max, value), 0) : null,
    episodes: activity.map(episode => ({ ...episode, endedAt: episode.endedAt !== null && episode.endedAt <= end ? episode.endedAt : null,
      resolution: episode.endedAt !== null && episode.endedAt <= end ? episode.resolution : "open",
      correctedAt: episode.correctedAt !== null && episode.correctedAt <= end ? episode.correctedAt : null,
      deepestDebtMinutes: peaks.get(episode) ?? 0, repaidMinutes: paid.get(episode) ?? 0 })), days: daily,
    ratios: [...ratios].map(([key, row]) => ({ ...row, ratio: key,
      averageDebtDepthMinutes: row.timeBelowZeroMinutes > 0 ? row.depthArea / row.timeBelowZeroMinutes : null })),
    activeDaysWithDebtPercent: active.length && known > 0 && unknown === 0 && unattributed === 0 ? active.filter(row => row.timeBelowZeroMinutes > 0 || row.deepestDebtMinutes > 0).length / active.length * 100 : null,
    averageDailyEarnedMinutes: earnedComplete ? average(active.map(row => row.earnedMinutes)) : null, averageDailyTakenMinutes: takenComplete ? average(active.map(row => row.takenMinutes)) : null };
  assertLocal(Object.values(result).filter(value => typeof value === "number").every(finite));
  return result;
}
