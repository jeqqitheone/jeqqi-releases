import type { TimerState } from "../../shared/types.ts";

export const DEFAULT_BREAK_GRACE_SECONDS = 60;
export const inactiveBreak = { breakLimitAt: null, breakBudgetMinutes: null, breakEndBalance: null, breakGraceEndsAt: null, breakGraceUsed: false };
export const runStartAt = (state: TimerState) => state.mode === "working" ? state.runStartedAt ?? state.workStartTime
  : state.mode === "breaking" ? state.runStartedAt ?? state.breakStartTime : null;
export const canResetWallet = (at = Date.now()) => [0, 6].includes(new Date(at).getDay());
export const isBreakEmpty = (state: TimerState, at: number) => state.mode === "breaking" && state.breakStartTime !== null && at >= breakZeroAt(state);
export const breakEndAt = (_state: TimerState, at: number) => at;
// Exact quantities accompany the wall-clock cutoff so fractional credit cannot leave rounding debt.
// The former cutoff now anchors zero; it no longer ends Break or caps elapsed time.
const graceUsed = (state: TimerState | undefined, at: number) => state?.breakGraceUsed === true || state !== undefined && at >= breakZeroAt(state);
export const breakBudget = (native: number, available: number, offset: number, at: number, seconds = DEFAULT_BREAK_GRACE_SECONDS, previous?: TimerState) => ({
  breakBudgetMinutes: Math.max(0, available),
  breakEndBalance: Math.min(native, 0 - offset),
  breakLimitAt: at + Math.max(0, available) * 60000,
  breakGraceUsed: graceUsed(previous, at) || available < 0,
  breakGraceEndsAt: (graceUsed(previous, at) ? breakGraceEndAt(previous!) : available < 0 ? at : at + Math.max(0, available) * 60000 + seconds * 1000),
});
export const breakMinutesAt = (state: TimerState, at: number) => state.mode === "breaking" && state.breakStartTime !== null
  ? Math.max(0, at - state.breakStartTime) / 60000 : 0;
export const breakZeroAt = (state: TimerState) => state.breakLimitAt ?? state.breakStartTime! + Math.max(0, state.savedBreakMinutes) * 60000;
export const breakGraceEndAt = (state: TimerState) => state.breakGraceEndsAt ?? breakZeroAt(state) +
  (state.savedBreakMinutes < 0 ? 0 : (state.breakDebtGraceSeconds ?? DEFAULT_BREAK_GRACE_SECONDS) * 1000);
export const graceMillis = (from: number, to: number, start: number, end: number) => Math.max(0, Math.min(to, end) - Math.max(from, start));
export const breakNativeAt = (state: TimerState, at: number) => isBreakEmpty(state, at) && state.breakEndBalance != null
  ? state.breakEndBalance - Math.max(0, at - Math.max(state.breakLimitAt!, breakGraceEndAt(state))) / 60000
  : state.savedBreakMinutes - breakMinutesAt(state, at) + graceMillis(state.breakStartTime!, at, breakZeroAt(state), breakGraceEndAt(state)) / 60000;
export const breakMetadata = (state: TimerState) => ({ breakZeroAt: breakZeroAt(state),
  breakGraceEndsAt: breakGraceEndAt(state) });
