import type { ProductivityEvent, ProductivityEventType, TaskCategory } from "../../shared/types.ts";
import { actualFocusMinutes, focusSegmentsWithOpen, type ProductivityStore } from "./productivity.ts";

import { manualTotals, manualWalletOffset, manualWork } from "./manual-accounting.ts";
import { behaviorDate } from "./behavior-days.ts";

export interface AnalyticsSummary {
  rangeStart: number | null;
  rangeEnd: number;
  comparison: {
    focusMinutes: number;
    sessionCount: number;
    pauseRatePerFocusHour: number;
    taskSwitchCount: number;
  };
  focus: {
    totalMinutes: number;
    sessionCount: number;
    averageMinutes: number;
    medianMinutes: number;
    longestMinutes: number;
    activeDays: number;
    averagePerActiveDay: number;
  };
  pauses: {
    count: number;
    totalMinutes: number;
    averageMinutes: number;
    medianMinutes: number;
    cycles: number;
    perFocusHour: number;
    resumeCount: number;
    reasonCounts: Record<string, number>;
  };
  away: {
    count: number;
    totalMinutes: number;
    averageMinutes: number;
    medianMinutes: number;
    longestMinutes: number;
    reasonCounts: Record<string, number>;
    durationByReason: Record<string, number>;
    shareOfTrackedTime: number;
  };
  manual: ReturnType<typeof manualTotals>;
  tracked: {
    breakMinutes: number;
    totalMinutes: number;
    focusShare: number;
    breakShare: number;
    awayShare: number;
  };
  debt: DebtAnalytics;
  switching: {
    count: number;
    perFocusHour: number;
    sessionsWithOneTask: number;
    sessionCount: number;
  };
  estimates: {
    edits: number;
    increases: number;
    decreases: number;
    averageAdjustmentMinutes: number;
    completedOverEstimate: number;
    completedUnderEstimate: number;
  };
  tasks: Array<{ taskId: string | null; label: string; category: TaskCategory | "No task" | "No category"; minutes: number; sessions: number; percentage: number }>;
  ratings: { count: number; average: number | null };
  indicators: {
    focusContinuity: "Sustained" | "Mixed" | "Fragmented" | "Not enough history yet";
    taskStability: "Stable" | "Moderate switching" | "Frequent switching" | "Not enough history yet";
    workConsistency: "Consistent" | "Variable" | "Sporadic" | "Not enough history yet";
  };
}

export interface DebtEpisode {
  startedAt: number;
  endedAt: number | null;
  maximumDebtMinutes: number;
  wallClockMinutes: number;
  activeTrackedMinutes: number;
  focusMinutes: number;
  breakValueEarnedMinutes: number;
  ratio: number | null;
}

export interface DebtAnalytics {
  currentBalanceMinutes: number;
  nativeBalanceMinutes: number;
  manualCorrectionMinutes: number;
  episodeCount: number;
  completedEpisodeCount: number;
  openEpisodeCount: number;
  totalBreakOverrunMinutes: number;
  totalDebtAccumulatedMinutes: number;
  deepestNegativeBalanceMinutes: number;
  maximumDebtPerEpisode: number[];
  averageMaximumDebtMinutes: number;
  medianMaximumDebtMinutes: number;
  activeTrackedMinutesBelowZero: number;
  wallClockMinutesBelowZero: number;
  averageEpisodeDurationMinutes: number;
  medianEpisodeDurationMinutes: number;
  longestEpisodeMinutes: number;
  focusMinutesWhileNegative: number;
  breakValueEarnedTowardDebtMinutes: number;
  averageFocusToRepayMinutes: number;
  averageElapsedToRepayMinutes: number;
  episodesByDay: Record<string, number>;
  episodesByWeek: Record<string, number>;
  timeOfDay: Record<string, number>;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function segmentMinutes(segment: { startedAt: string; endedAt: string }): number {
  return Math.max(0, (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000);
}

function inRange(timestamp: number, start: number | null, end: number): boolean {
  return (start == null || timestamp >= start) && timestamp <= end;
}

function eventTime(event: ProductivityEvent): number {
  return Date.parse(event.timestamp);
}

function buildRangeEvents(store: ProductivityStore, start: number | null, end: number): ProductivityEvent[] {
  return store.timelineEvents.filter((event) => inRange(eventTime(event), start, end));
}

function intervalMinutes(start: number, end: number, rangeStart: number | null, rangeEnd: number): number {
  const clippedStart = Math.max(start, rangeStart ?? start);
  const clippedEnd = Math.min(end, rangeEnd);
  return Math.max(0, (clippedEnd - clippedStart) / 60000);
}

function buildStateIntervals(events: ProductivityEvent[], starts: ProductivityEventType[], ends: ProductivityEventType[], rangeStart: number | null, rangeEnd: number): Array<{ start: number; end: number; event: ProductivityEvent; endEvent?: ProductivityEvent }> {
  const ordered = [...events].sort((left, right) => eventTime(left) - eventTime(right));
  const intervals: Array<{ start: number; end: number; event: ProductivityEvent; endEvent?: ProductivityEvent }> = [];
  for (let index = 0; index < ordered.length; index++) {
    const event = ordered[index];
    if (!starts.includes(event.type)) continue;
    const endEvent = ordered.slice(index + 1).find((candidate) => ends.includes(candidate.type));
    intervals.push({ start: eventTime(event), end: endEvent ? Math.min(eventTime(endEvent), rangeEnd) : rangeEnd, event, endEvent });
  }
  return intervals.filter((interval) => interval.end > interval.start && (rangeStart == null || interval.end >= rangeStart) && interval.start <= rangeEnd);
}

function overlapMinutes(leftStart: number, leftEnd: number, rightStart: number, rightEnd: number): number {
  return Math.max(0, Math.min(leftEnd, rightEnd) - Math.max(leftStart, rightStart)) / 60000;
}

function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function weekKey(timestamp: number): string {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - date.getDay());
  return dayKey(date.getTime());
}

function buildDebtAnalytics(events: ProductivityEvent[], focusSegments: ReturnType<typeof focusSegmentsWithOpen>, currentBalance: number, rangeStart: number | null, rangeEnd: number, breakIntervals: Array<{ start: number; end: number; event: ProductivityEvent; endEvent?: ProductivityEvent }>, awayIntervals: Array<{ start: number; end: number; event: ProductivityEvent; endEvent?: ProductivityEvent }>): DebtAnalytics {
  const transitions = events.filter((event) => event.type === "debt_began" || event.type === "debt_repaid").sort((left, right) => eventTime(left) - eventTime(right));
  const episodes: DebtEpisode[] = [];
  for (const event of transitions) {
    if (event.type === "debt_began") {
      const existing = episodes.find((episode) => episode.endedAt == null);
      if (existing) continue;
      const balance = Number(event.metadata?.balanceMinutes ?? 0);
      episodes.push({ startedAt: eventTime(event), endedAt: null, maximumDebtMinutes: Math.max(0, -balance), wallClockMinutes: 0, activeTrackedMinutes: 0, focusMinutes: 0, breakValueEarnedMinutes: 0, ratio: typeof event.metadata?.ratio === "number" ? Number(event.metadata.ratio) : null });
    } else {
      const open = [...episodes].reverse().find((episode) => episode.endedAt == null);
      if (open) open.endedAt = eventTime(event);
    }
  }
  const current = currentBalance < 0;
  if (current && !episodes.some((episode) => episode.endedAt == null)) {
    episodes.push({ startedAt: rangeStart ?? rangeEnd, endedAt: null, maximumDebtMinutes: Math.abs(currentBalance), wallClockMinutes: 0, activeTrackedMinutes: 0, focusMinutes: 0, breakValueEarnedMinutes: 0, ratio: null });
  }
  for (const episode of episodes) {
    const end = episode.endedAt ?? rangeEnd;
    episode.maximumDebtMinutes = Math.max(episode.maximumDebtMinutes, ...breakIntervals.filter((interval) => interval.start <= end && interval.end >= episode.startedAt).map((interval) => Math.max(0, -Number(interval.endEvent?.metadata?.balanceAtEnd ?? 0))), episode.endedAt == null ? Math.abs(Math.min(0, currentBalance)) : 0);
    episode.wallClockMinutes = Math.max(0, (Math.min(end, rangeEnd) - Math.max(episode.startedAt, rangeStart ?? episode.startedAt)) / 60000);
    episode.activeTrackedMinutes = focusSegments.reduce((sum, segment) => sum + overlapMinutes(Date.parse(segment.startedAt), Date.parse(segment.endedAt), episode.startedAt, end), 0);
    episode.focusMinutes = episode.activeTrackedMinutes;
    episode.breakValueEarnedMinutes = episode.focusMinutes * (episode.ratio == null ? 0 : 1 / episode.ratio);
  }
  const completed = episodes.filter((episode) => episode.endedAt != null);
  const durations = completed.map((episode) => episode.wallClockMinutes);
  const maximums = episodes.map((episode) => episode.maximumDebtMinutes).filter((value) => value > 0);
  const overrun = breakIntervals.reduce((sum, interval) => {
    const startBalance = Number(interval.event.metadata?.balanceAtStart ?? 0);
    const endBalance = Number(interval.endEvent?.metadata?.balanceAtEnd ?? 0);
    return sum + (startBalance >= 0 ? Math.max(0, -endBalance) : 0);
  }, 0);
  const focusBelowZero = episodes.reduce((sum, episode) => sum + episode.focusMinutes, 0);
  const repaymentFocus = completed.filter((episode) => episode.breakValueEarnedMinutes >= episode.maximumDebtMinutes).map((episode) => episode.focusMinutes);
  const timeOfDay = episodes.reduce((result, episode) => { const hour = String(new Date(episode.startedAt).getHours()); result[hour] = (result[hour] ?? 0) + 1; return result; }, {} as Record<string, number>);
  return {
    currentBalanceMinutes: currentBalance,
    nativeBalanceMinutes: currentBalance,
    manualCorrectionMinutes: 0,
    episodeCount: episodes.length,
    completedEpisodeCount: completed.length,
    openEpisodeCount: episodes.length - completed.length,
    totalBreakOverrunMinutes: overrun,
    totalDebtAccumulatedMinutes: maximums.reduce((sum, value) => sum + value, 0),
    deepestNegativeBalanceMinutes: maximums.length ? -Math.max(...maximums) : 0,
    maximumDebtPerEpisode: maximums,
    averageMaximumDebtMinutes: maximums.length ? maximums.reduce((sum, value) => sum + value, 0) / maximums.length : 0,
    medianMaximumDebtMinutes: median(maximums),
    activeTrackedMinutesBelowZero: focusBelowZero + episodes.reduce((sum, episode) => sum + breakIntervals.reduce((inner, interval) => inner + overlapMinutes(interval.start, interval.end, episode.startedAt, episode.endedAt ?? rangeEnd), 0) + awayIntervals.reduce((inner, interval) => inner + overlapMinutes(interval.start, interval.end, episode.startedAt, episode.endedAt ?? rangeEnd), 0), 0),
    wallClockMinutesBelowZero: episodes.reduce((sum, episode) => sum + episode.wallClockMinutes, 0),
    averageEpisodeDurationMinutes: durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : 0,
    medianEpisodeDurationMinutes: median(durations),
    longestEpisodeMinutes: Math.max(0, ...durations),
    focusMinutesWhileNegative: focusBelowZero,
    breakValueEarnedTowardDebtMinutes: episodes.reduce((sum, episode) => sum + episode.breakValueEarnedMinutes, 0),
    averageFocusToRepayMinutes: repaymentFocus.length ? repaymentFocus.reduce((sum, value) => sum + value, 0) / repaymentFocus.length : 0,
    averageElapsedToRepayMinutes: completed.length ? durations.reduce((sum, value) => sum + value, 0) / completed.length : 0,
    episodesByDay: episodes.reduce((result, episode) => { const key = dayKey(episode.startedAt); result[key] = (result[key] ?? 0) + 1; return result; }, {} as Record<string, number>),
    episodesByWeek: episodes.reduce((result, episode) => { const key = weekKey(episode.startedAt); result[key] = (result[key] ?? 0) + 1; return result; }, {} as Record<string, number>),
    timeOfDay,
  };
}

export function buildAnalyticsSummary(store: ProductivityStore, rangeStart: number | null, rangeEnd = Date.now(), currentBalance = manualWalletOffset(store), nativeBalance = currentBalance - manualWalletOffset(store)): AnalyticsSummary {
  const allSegments = focusSegmentsWithOpen(store, rangeEnd);
  const segments = allSegments.filter((segment) => inRange(Date.parse(segment.startedAt), rangeStart, rangeEnd));
  const events = store.timelineEvents.filter((event) => eventTime(event) <= rangeEnd);
  const focusDurations = segments.map(segmentMinutes);
  const nativeFocus = focusDurations.reduce((sum, value) => sum + value, 0);
  const from = rangeStart === null ? null : behaviorDate(rangeStart);
  const to = behaviorDate(rangeEnd);
  const manual = manualTotals(store, from, to);
  const work = manualWork(store, from, to);
  const focusMinutes = nativeFocus + manual.focusMinutes;
  const activeDays = new Set([...segments.map(segment => behaviorDate(Date.parse(segment.startedAt))), ...work.map(entry => entry.date)]).size;
  const resumes = events.filter((event) => event.type === "resume_started");
  const awayIntervals = buildStateIntervals(events, ["pause_started", "away_started"], ["resume_started", "off_duty_started"], rangeStart, rangeEnd);
  const breakIntervals = buildStateIntervals(events, ["break_started"], ["break_ended", "off_duty_started"], rangeStart, rangeEnd);
  const awayEvents = awayIntervals.map((interval) => interval.event);
  const awayDurations = awayIntervals.map((interval) => intervalMinutes(interval.start, interval.end, rangeStart, rangeEnd));
  const reasonCounts = awayEvents.reduce((counts, event) => {
    const reason = String(event.metadata?.reason ?? "Unspecified");
    counts[reason] = (counts[reason] ?? 0) + 1;
    return counts;
  }, {} as Record<string, number>);
  const durationByReason = awayIntervals.reduce((totals, interval) => {
    const event = interval.event;
    const reason = String(event.metadata?.reason ?? "Unspecified");
    totals[reason] = (totals[reason] ?? 0) + intervalMinutes(interval.start, interval.end, rangeStart, rangeEnd);
    return totals;
  }, {} as Record<string, number>);
  const awayMinutes = awayDurations.reduce((sum, value) => sum + value, 0);
  const breakMinutes = breakIntervals.reduce((sum, interval) => sum + intervalMinutes(interval.start, interval.end, rangeStart, rangeEnd), 0) + manual.breakMinutes;
  const trackedMinutes = focusMinutes + breakMinutes + awayMinutes;
  const debt = buildDebtAnalytics(events, segments, nativeBalance, rangeStart, rangeEnd, breakIntervals, awayIntervals);
  const switches = events.filter((event) => event.type === "task_changed");
  const estimateEvents = events.filter((event) => event.type === "estimate_changed");
  const estimateAdjustments = estimateEvents.map((event) => Number(event.metadata?.deltaMinutes ?? 0));
  const taskMap = new Map<string, { label: string; category: TaskCategory | "No task" | "No category"; minutes: number; sessions: number }>();
  for (const segment of segments) {
    const task = store.tasks.find((item) => item.id === segment.taskId);
    const key = segment.taskId ?? "__no_task__";
    const existing = taskMap.get(key) ?? { label: task?.title ?? "No task", category: task?.category ?? (segment.taskId === null ? "No task" : "No category"), minutes: 0, sessions: 0 };
    existing.minutes += segmentMinutes(segment);
    existing.sessions++;
    taskMap.set(key, existing);
  }
  for (const entry of work) {
    const task = store.tasks.find(item => item.id === entry.taskId);
    const key = entry.taskId ?? "__no_task__";
    const existing = taskMap.get(key) ?? { label: task?.title ?? entry.taskTitle ?? "No task", category: task?.category ?? (entry.taskId === null ? "No task" : "No category"), minutes: 0, sessions: 0 };
    existing.minutes += entry.minutes;
    taskMap.set(key, existing);
  }
  const taskRows = [...taskMap.entries()].map(([taskId, row]) => ({ taskId: taskId === "__no_task__" ? null : taskId, ...row, percentage: focusMinutes ? row.minutes / focusMinutes * 100 : 0 }));
  const rated = segments.filter((segment) => segment.focusRating != null);
  const completed = store.tasks.filter((task) => task.status === "completed" && task.estimateMinutes != null);
  const completedOverEstimate = completed.filter((task) => actualFocusMinutes(store, task.id, rangeEnd) > (task.estimateMinutes ?? 0)).length;
  const completedUnderEstimate = completed.filter((task) => actualFocusMinutes(store, task.id, rangeEnd) < (task.estimateMinutes ?? 0)).length;
  const comparisonLength = rangeStart == null ? null : rangeEnd - rangeStart;
  const comparisonStart = comparisonLength == null ? null : rangeStart! - comparisonLength;
  const comparisonSegments = comparisonStart == null ? [] : focusSegmentsWithOpen(store, comparisonStart).filter((segment) => inRange(Date.parse(segment.startedAt), comparisonStart, rangeStart!));
  const comparisonEvents = comparisonStart == null ? [] : buildRangeEvents(store, comparisonStart, rangeStart!);
  const comparisonNativeFocus = comparisonSegments.reduce((sum, segment) => sum + segmentMinutes(segment), 0);
  const comparisonFocus = comparisonNativeFocus + (comparisonStart === null ? 0 : manualTotals(store, behaviorDate(comparisonStart), behaviorDate(rangeStart! - 1)).focusMinutes);
  const comparisonPauses = comparisonEvents.filter((event) => event.type === "pause_started" || event.type === "away_started").length;
  const comparisonSwitches = comparisonEvents.filter((event) => event.type === "task_changed").length;
  const pauseRate = nativeFocus > 0 ? awayEvents.length / (nativeFocus / 60) : 0;
  const comparisonPauseRate = comparisonNativeFocus > 0 ? comparisonPauses / (comparisonNativeFocus / 60) : 0;
  const switchingRate = nativeFocus > 0 ? switches.length / (nativeFocus / 60) : 0;
  const focusContinuity = segments.length < 3 ? "Not enough history yet" : pauseRate <= 1 && switchingRate <= 1 ? "Sustained" : pauseRate <= 3 && switchingRate <= 3 ? "Mixed" : "Fragmented";
  const taskStability = segments.length < 3 ? "Not enough history yet" : switchingRate < 1 ? "Stable" : switchingRate <= 3 ? "Moderate switching" : "Frequent switching";
  const coefficient = focusDurations.length > 1 && nativeFocus > 0 ? median(focusDurations) / (nativeFocus / focusDurations.length) : 0;
  const workConsistency = segments.length < 3 ? "Not enough history yet" : coefficient > 0.75 ? "Consistent" : coefficient > 0.45 ? "Variable" : "Sporadic";
  return {
    rangeStart,
    rangeEnd,
    comparison: { focusMinutes: comparisonFocus, sessionCount: comparisonSegments.length, pauseRatePerFocusHour: comparisonPauseRate, taskSwitchCount: comparisonSwitches },
    focus: { totalMinutes: focusMinutes, sessionCount: segments.length, averageMinutes: segments.length ? nativeFocus / segments.length : 0, medianMinutes: median(focusDurations), longestMinutes: Math.max(0, ...focusDurations), activeDays: activeDays, averagePerActiveDay: activeDays ? focusMinutes / activeDays : 0 },
    pauses: { count: awayEvents.length, totalMinutes: awayMinutes, averageMinutes: awayDurations.length ? awayMinutes / awayDurations.length : 0, medianMinutes: median(awayDurations), cycles: Math.min(awayEvents.length, resumes.length), perFocusHour: pauseRate, resumeCount: resumes.length, reasonCounts },
    away: { count: awayIntervals.length, totalMinutes: awayMinutes, averageMinutes: awayDurations.length ? awayMinutes / awayDurations.length : 0, medianMinutes: median(awayDurations), longestMinutes: Math.max(0, ...awayDurations), reasonCounts, durationByReason, shareOfTrackedTime: trackedMinutes ? awayMinutes / trackedMinutes * 100 : 0 },
    manual,
    tracked: { breakMinutes, totalMinutes: trackedMinutes, focusShare: trackedMinutes ? focusMinutes / trackedMinutes * 100 : 0, breakShare: trackedMinutes ? breakMinutes / trackedMinutes * 100 : 0, awayShare: trackedMinutes ? awayMinutes / trackedMinutes * 100 : 0 },
    debt: { ...debt, currentBalanceMinutes: currentBalance, nativeBalanceMinutes: nativeBalance, manualCorrectionMinutes: currentBalance - nativeBalance },
    switching: { count: switches.length, perFocusHour: switchingRate, sessionsWithOneTask: segments.filter((segment) => !switches.some((event) => Math.abs(eventTime(event) - Date.parse(segment.startedAt)) < segmentMinutes(segment) * 60000)).length, sessionCount: segments.length },
    estimates: { edits: estimateEvents.length, increases: estimateAdjustments.filter((value) => value > 0).length, decreases: estimateAdjustments.filter((value) => value < 0).length, averageAdjustmentMinutes: estimateAdjustments.length ? estimateAdjustments.reduce((sum, value) => sum + value, 0) / estimateAdjustments.length : 0, completedOverEstimate, completedUnderEstimate },
    tasks: taskRows,
    ratings: { count: rated.length, average: rated.length ? rated.reduce((sum, segment) => sum + (segment.focusRating ?? 0), 0) / rated.length : null },
    indicators: { focusContinuity, taskStability, workConsistency },
  };
}

export function buildAnalysisLines(summary: AnalyticsSummary): string[] {
  if (summary.focus.sessionCount < 3) return ["Not enough history yet"];
  const lines = [
    `Focus continuity: ${summary.indicators.focusContinuity} (${summary.pauses.perFocusHour.toFixed(1)} pauses/hour; average uninterrupted segment ${Math.round(summary.focus.averageMinutes)}m).`,
    `Task stability: ${summary.indicators.taskStability} (${summary.switching.perFocusHour.toFixed(1)} switches/hour).`,
    `Work consistency: ${summary.indicators.workConsistency} (${Math.round(summary.focus.activeDays)} active days; median session ${Math.round(summary.focus.medianMinutes)}m).`,
  ];
  if (summary.comparison.focusMinutes > 0) lines.push(`Compared with the previous period: ${Math.round(summary.focus.totalMinutes)}m focus now versus ${Math.round(summary.comparison.focusMinutes)}m before.`);
  if (summary.pauses.count > 0) lines.push(`Pause reasons: ${Object.entries(summary.pauses.reasonCounts).map(([reason, count]) => `${reason} ${count}`).join(", ")}.`);
  if (summary.estimates.edits === 0) lines.push("Planning stability: no estimate edits recorded in this period.");
  else lines.push(`Planning stability: ${summary.estimates.edits} estimate edits, average adjustment ${Math.round(summary.estimates.averageAdjustmentMinutes)}m.`);
  return lines;
}


