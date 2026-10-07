import type { TimerState } from "../../shared/types.ts";

export const inactiveBreak = { breakLimitAt: null, breakBudgetMinutes: null, breakEndBalance: null };
export const runStartAt = (state: TimerState) => state.mode === "working" ? state.runStartedAt ?? state.workStartTime
  : state.mode === "breaking" ? state.runStartedAt ?? state.breakStartTime : null;
export const canResetWallet = (at = Date.now()) => [0, 6].includes(new Date(at).getDay());
export const isBreakEmpty = (state: TimerState, at: number) => state.mode === "breaking" && state.breakLimitAt != null && at >= state.breakLimitAt;
export const breakEndAt = (state: TimerState, at: number) => Math.min(at, state.breakLimitAt ?? at);
// Exact quantities accompany the wall-clock cutoff so fractional credit cannot leave rounding debt.
export const breakBudget = (native: number, available: number, offset: number, at: number) => ({
  breakBudgetMinutes: Math.max(0, available),
  breakEndBalance: Math.min(native, 0 - offset),
  breakLimitAt: at + Math.max(0, available) * 60000,
});
export const breakMinutesAt = (state: TimerState, at: number) => state.mode === "breaking" && state.breakStartTime !== null
  ? isBreakEmpty(state, at) && state.breakBudgetMinutes != null ? state.breakBudgetMinutes
    : Math.min(state.breakBudgetMinutes ?? Infinity, Math.max(0, breakEndAt(state, at) - state.breakStartTime) / 60000) : 0;
export const breakNativeAt = (state: TimerState, at: number) => isBreakEmpty(state, at) && state.breakEndBalance != null
  ? state.breakEndBalance : state.savedBreakMinutes - breakMinutesAt(state, at);
