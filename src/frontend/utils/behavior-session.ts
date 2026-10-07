import { breakNativeAt } from "./timer-policy.ts";
import type { TimerState } from "../../shared/types.ts";
import { appendProductivityEvent, beginFocus, commitFocus, type ProductivityStore } from "./productivity.ts";

export function breakBalanceAt(state: TimerState, at: number): number {
  return state.mode === "working" && state.workStartTime
    ? state.savedBreakMinutes + (at - state.workStartTime) / 60000 * state.breakFraction
    : state.mode === "breaking" && state.breakStartTime
    ? breakNativeAt(state, at)
    : state.savedBreakMinutes;
}

export function recordBehaviorBoundary(store: ProductivityStore, state: TimerState, kind: "start" | "stop", at: number, terminal?: string): ProductivityStore {
  const withFocus = kind === "start" ? beginFocus(store, at) : commitFocus(store, at);
  return appendProductivityEvent(withFocus, kind === "start" ? "focus_started" : "focus_stopped", at, {
    behaviorVersion: 1,
    balanceMinutes: breakBalanceAt(state, at),
    taskId: store.activeTaskId,
    breakFraction: state.breakFraction,
    sourceMode: state.mode,
    ...(terminal ? { terminal } : {}),
  });
}
