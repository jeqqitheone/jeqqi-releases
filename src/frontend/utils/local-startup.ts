import type { TimerState } from "../../shared/types.ts";
import { graceSeconds } from "./break-grace.ts";
import { getPreferences } from "./settings-api.ts";
import { loadState } from "./state-persistence.ts";
import { loadProductivity } from "./productivity.ts";
import { syncManualSession } from "./work-adjustments.ts";

export function initialTimerState(): TimerState {
  return {
    mode: "idle",
    workStartTime: null,
    breakStartTime: null,
    savedBreakMinutes: 0,
    breakGraceEndsAt: null,
    breakGraceUsed: false,
    breakFraction: 1 / 3,
    totalWorkTime: 0,
    totalBreakTime: 0,
    sessionStartedAt: null,
  };
}

export async function loadLocalTimerState(): Promise<TimerState> {
  const [state, preferences] = await Promise.all([loadState(), getPreferences()]);
  const seconds = graceSeconds(preferences);
  const { breakDebtGraceSeconds: _previous, ...saved } = state ?? initialTimerState();
  return syncManualSession(loadProductivity(),{ ...saved, ...(preferences.break_debt_grace_seconds === undefined ? {} : { breakDebtGraceSeconds: seconds }) });
}
