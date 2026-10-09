import { breakNativeAt, isBreakEmpty, breakZeroAt, runStartAt } from "./timer-policy.ts";
import type { TimerState } from "../../shared/types.ts";
import { appendProductivityEvent, beginFocus, commitFocus, type ProductivityStore } from "./productivity.ts";

// Wallet exhaustion is an episode marker, never a mode transition or a debt event.
export function recordWalletEmpty(store: ProductivityStore, state: TimerState, at: number): ProductivityStore {
  const id = `wallet-empty:${state.sessionId}:${runStartAt(state)}`;
  if (!isBreakEmpty(state, at) || store.timelineEvents.some(event => event.id === id)) return store;
  return appendProductivityEvent(store, "wallet_empty", breakZeroAt(state), { breakStartedAt: runStartAt(state), balanceMinutes: state.breakEndBalance ?? 0 }, id);
}

export function breakBalanceAt(state: TimerState, at: number): number {
  return state.mode === "working" && state.workStartTime
    ? state.savedBreakMinutes + Math.max(0, at - state.workStartTime) / 60000 * state.breakFraction
    : state.mode === "breaking" && state.breakStartTime
    ? breakNativeAt(state, at)
    : state.savedBreakMinutes;
}

export function recordBehaviorBoundary(store: ProductivityStore, state: TimerState, kind: "start" | "stop", at: number, terminal?: string): ProductivityStore {
  const withFocus = kind === "start" ? beginFocus(store, at, state) : commitFocus(store, at);
  return appendProductivityEvent(withFocus, kind === "start" ? "focus_started" : "focus_stopped", at, {
    behaviorVersion: 1,
    balanceMinutes: breakBalanceAt(state, at),
    taskId: store.activeTaskId,
    breakFraction: state.breakFraction,
    sourceMode: state.mode,
    ...(terminal ? { terminal } : {}),
  });
}
