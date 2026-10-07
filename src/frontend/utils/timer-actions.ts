import type { TimerState } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { canResetWallet, breakMinutesAt, breakNativeAt, breakBudget, inactiveBreak, runStartAt } from "./timer-policy.ts";
export { canResetWallet } from "./timer-policy.ts";
import { formatMinutes } from "../../shared/utils.ts";

export interface TimerActionResult {
  newState: TimerState;
  notification?: {
    message: string;
    type: "success" | "info" | "warning";
  };
  currentTime?: number;
}

/**
 * Starts a new work session by transitioning the timer to working mode.
 *
 * @param currentState - The current timer state
 * @returns A TimerActionResult containing the new state with work mode activated,
 *          a success notification, and the current timestamp
 */
export function startWork(currentState: TimerState): TimerActionResult {
  const now = Date.now();

  return {
    newState: {
      ...currentState,
      mode: "working",
      ...inactiveBreak,
      runStartedAt: now,
      workStartTime: now,
      breakStartTime: null,
      sessionStartedAt: now,
      sessionId: `session:${crypto.randomUUID()}`,
      sessionEndedAt: null,
      trackingPausedAt: null,
      totalWorkTime: 0,
      totalBreakTime: 0,
    },
    notification: {
      message: "Start Session",
      type: "success",
    },
    currentTime: now,
  };
}

/**
 * Transitions from work mode to break mode, calculating earned break time based on work duration.
 * Break time is calculated using the break fraction multiplied by the work duration.
 *
 * @param currentState - The current timer state (must be in working mode with workStartTime set)
 * @returns A TimerActionResult with break mode activated and calculated available break time,
 *          or unchanged state if not currently working
 */
export function takeBreak(currentState: TimerState, walletBalance = (balance: number) => balance): TimerActionResult {
  if (!currentState.workStartTime) {
    return { newState: currentState };
  }

  const now = Date.now();
  const workDuration = (now - currentState.workStartTime) / 1000 / 60; // minutes
  const earnedBreakTime = workDuration * currentState.breakFraction;
  const totalAvailableBreak = currentState.savedBreakMinutes + earnedBreakTime;
  if (walletBalance(totalAvailableBreak) <= 0) return { newState: currentState };

  return {
    newState: {
      ...currentState,
      mode: "breaking",
      runStartedAt: now,
      breakStartTime: now,
      workStartTime: null,
      savedBreakMinutes: totalAvailableBreak,
      ...breakBudget(totalAvailableBreak, walletBalance(totalAvailableBreak), walletBalance(0), now),
      totalWorkTime: currentState.totalWorkTime + workDuration,
    },
    notification: {
      message: `Break earned! You have ${formatMinutes(walletBalance(totalAvailableBreak))} available`,
      type: "success",
    },
    currentTime: now,
  };
}

/**
 * Resumes work from a break, calculating consumed break time and preserving any unused break time.
 * If break time remains unused, it's saved for later use.
 *
 * @param currentState - The current timer state (should be in breaking mode with breakStartTime set)
 * @returns A TimerActionResult with work mode activated, updated break time tracking,
 *          and notification about remaining break time
 */
export function resumeWork(currentState: TimerState, walletBalance = (balance: number) => balance): TimerActionResult {
  if (!currentState.breakStartTime) {
    return { newState: currentState, currentTime: Date.now() };
  }

  const now = Date.now();
  const breakDuration = breakMinutesAt(currentState, now); // minutes
  const remainingBreakTime = breakNativeAt(currentState, now);

  const availableBalance = walletBalance(remainingBreakTime);
  const notification = availableBalance >= 0
    ? `${formatMinutes(availableBalance)} break time saved for later. Back to work! Stay focused`
    : `Break balance: ${formatMinutes(availableBalance)}. Back to work! Stay focused`;

  return {
    newState: {
      ...currentState,
      mode: "working",
      ...inactiveBreak,
      runStartedAt: now,
      workStartTime: now,
      breakStartTime: null,
      savedBreakMinutes: remainingBreakTime,
      totalBreakTime: currentState.totalBreakTime + breakDuration,
      sessionStartedAt: currentState.sessionStartedAt ?? now,
    },
    notification: {
      message: notification,
      type: "success",
    },
    currentTime: now,
  };
}

/**
 * Handles interruptions during work sessions by automatically transitioning to break mode.
 * Calculates earned break time based on work completed before interruption.
 *
 * @param currentState - The current timer state (must be in working mode to have effect)
 * @returns A TimerActionResult with break mode activated if work was interrupted,
 *          or unchanged state if not currently working
 */
export function pauseWork(currentState: TimerState): TimerActionResult {
  if (!(currentState.mode === "working" && currentState.workStartTime)) {
    return { newState: currentState };
  }

  const now = Date.now();
  const workDuration = (now - currentState.workStartTime) / 1000 / 60;
  const earnedBreakTime = workDuration * currentState.breakFraction;

  return {
    newState: {
      ...currentState,
      mode: "paused",
      breakStartTime: null,
      workStartTime: null,
      savedBreakMinutes: currentState.savedBreakMinutes + earnedBreakTime,
      totalWorkTime: currentState.totalWorkTime + workDuration,
    },
    notification: {
      message: "Work paused",
      type: "warning",
    },
    currentTime: now,
  };
}

export function resumePausedWork(currentState: TimerState): TimerActionResult {
  if (currentState.mode !== "paused") {
    return { newState: currentState, currentTime: Date.now() };
  }

  const now = Date.now();
  return {
    newState: {
      ...currentState,
      mode: "working",
      ...inactiveBreak,
      runStartedAt: now,
      workStartTime: now,
      breakStartTime: null,
    },
    notification: {
      message: "Work resumed",
      type: "success",
    },
    currentTime: now,
  };
}

export function startOffDuty(currentState: TimerState, now = Date.now()): TimerActionResult {
  const baseState = { ...currentState };

  if (baseState.mode === "working" && baseState.workStartTime) {
    const workDuration = (now - baseState.workStartTime) / 1000 / 60;
    const earnedBreakTime = workDuration * baseState.breakFraction;
    return {
      newState: {
        ...baseState,
        mode: "off_duty",
        ...inactiveBreak,
        runStartedAt: null,
      sessionEndedAt: now,
        workStartTime: null,
        breakStartTime: null,
        savedBreakMinutes: baseState.savedBreakMinutes + earnedBreakTime,
        totalWorkTime: baseState.totalWorkTime + workDuration,
      },
      notification: { message: "Off Duty", type: "info" },
      currentTime: now,
    };
  }

  if (baseState.mode === "breaking" && baseState.breakStartTime !== null) {
    const breakDuration = breakMinutesAt(baseState, now);
    baseState.savedBreakMinutes = breakNativeAt(baseState, now);
    baseState.totalBreakTime += breakDuration;
  }

  return {
    newState: {
      ...baseState,
      mode: "off_duty",
      ...inactiveBreak,
      runStartedAt: null,
      sessionEndedAt: now,
      workStartTime: null,
      breakStartTime: null,
    },
    notification: { message: "Off Duty", type: "info" },
    currentTime: now,
  };
}

export function resumeOffDuty(currentState: TimerState): TimerActionResult {
  return startWork(currentState);
}

/**
 * Initiates a big break (meal time) that consumes all accumulated break time.
 * If currently working, the work session is ended and time is added to total work time.
 *
 * @param currentState - The current timer state
 * @returns A TimerActionResult with break mode activated and all saved break time consumed
 */
export function takeBigBreak(currentState: TimerState): TimerActionResult {
  const now = Date.now();
  // The voluntary Break budget supersedes the legacy all-at-once consumption described above.
  const result = transitionTracking(currentState, "breaking", now);
  if (result.newState === currentState) return result;
  const newState = result.newState;

  if (currentState.mode === "working" && currentState.workStartTime) {
    const workDuration = (now - currentState.workStartTime) / 1000 / 60;
    newState.totalWorkTime = currentState.totalWorkTime + workDuration;
  }

  return {
    newState: {
      ...newState,
      mode: "breaking",
      runStartedAt: now,
      breakStartTime: now,
      workStartTime: null,
      savedBreakMinutes: newState.savedBreakMinutes, // Big breaks consume all saved time
    },
    notification: {
      message: "Big break started (meal time)",
      type: "info",
    },
    currentTime: now,
  };
}

/**
 * Resets the timer session to its initial idle state, clearing all time tracking.
 * Preserves the break fraction setting but resets all other timing data.
 *
 * @param currentState - The current timer state
 * @returns A TimerActionResult with the timer reset to idle state and all timing data cleared
 */
export function resetSession(currentState: TimerState): TimerActionResult {
  if (!canResetWallet()) return { newState: currentState };
  return {
    newState: {
      mode: "idle",
      workStartTime: null,
      breakStartTime: null,
      savedBreakMinutes: 0,
      breakFraction: currentState.breakFraction, // preserve break fraction
      totalWorkTime: 0,
      totalBreakTime: 0,
      sessionStartedAt: null,
    },
    notification: {
      message: "Session reset",
      type: "info",
    },
  };
}



// Settle the outgoing interval once; all active states share the same session.
export function transitionTracking(currentState: TimerState, mode: "working" | "breaking" | "paused" | "tracking_paused", now = Date.now(), walletBalance = (balance: number) => balance): TimerActionResult {
  assertLocal(!["idle", "off_duty"].includes(currentState.mode));
  if (mode === currentState.mode) return { newState: currentState };
  const settled = startOffDuty(currentState, now).newState;
  const available = walletBalance(settled.savedBreakMinutes);
  if (mode === "breaking" && available <= 0) return { newState: currentState };
  return { newState: { ...settled, mode,
    runStartedAt: ["working", "breaking"].includes(mode) ? now : null,
    ...(mode === "breaking" ? breakBudget(settled.savedBreakMinutes, available, walletBalance(0), now) : inactiveBreak),
    sessionEndedAt: null,
    workStartTime: mode === "working" ? now : null,
    breakStartTime: mode === "breaking" ? now : null,
    trackingPausedAt: mode === "tracking_paused" ? now : null,
  }, currentTime: now };
}

export function pauseTracking(currentState: TimerState): TimerActionResult {
  return transitionTracking(currentState, "tracking_paused");
}

export function clearBreakWallet(currentState: TimerState, now = Date.now()): TimerActionResult {
  if (!canResetWallet(now)) return { newState: currentState };
  const settled = startOffDuty(currentState, now).newState;
  return { newState: { ...settled, mode: currentState.mode,
    runStartedAt: runStartAt(currentState),
    sessionEndedAt: currentState.sessionEndedAt,
    workStartTime: currentState.mode === "working" ? now : null,
    breakStartTime: currentState.mode === "breaking" ? now : null,
    savedBreakMinutes: 0,
    ...(currentState.mode === "breaking" ? breakBudget(0, 0, 0, now) : inactiveBreak),
  }, currentTime: now };
}

export function expireBreak(state: TimerState, now = Date.now(), walletBalance = (balance: number) => balance): TimerActionResult | null {
  if (state.mode !== "breaking" || state.breakLimitAt == null || now < state.breakLimitAt) return null;
  const at = state.breakLimitAt;
  const settled = startOffDuty(state, at).newState;
  return { newState: { ...settled, savedBreakMinutes: walletBalance(state.savedBreakMinutes) <= 0 ? state.savedBreakMinutes : 0 - walletBalance(0), mode: "tracking_paused", sessionEndedAt: null, trackingPausedAt: at,
    breakLimitAt: null }, currentTime: at };
}
