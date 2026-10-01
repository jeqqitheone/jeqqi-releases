import type { TimerState } from "../../shared/types.ts";
import { loadState } from "./state-persistence.ts";

export function initialTimerState(): TimerState {
  return {
    mode: "idle",
    workStartTime: null,
    breakStartTime: null,
    savedBreakMinutes: 0,
    breakFraction: 1 / 3,
    totalWorkTime: 0,
    totalBreakTime: 0,
    sessionStartedAt: null,
  };
}

export async function loadLocalTimerState(): Promise<TimerState> {
  return await loadState() ?? initialTimerState();
}
