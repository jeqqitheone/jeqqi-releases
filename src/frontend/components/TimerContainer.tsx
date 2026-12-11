/** @jsxImportSource react */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { formatTime, formatMinutes } from "../../shared/utils.ts";
import type { ProductivityEventType, TaskRecord, TimerState } from "../../shared/types.ts";
import { logEvent } from "../utils/event-log.ts";
import { setSessionIntent, setBreaksSinceIntent, incrementBreaksSinceIntent, getNotificationsEnabled, getNotificationThresholdHours } from "../utils/passphrase.ts";

// Component imports
import { TimerDisplay } from "./TimerDisplay.tsx";
import { AdaptivePrompt } from "./AdaptivePrompt.tsx";
import type { UseOnboardingReturn } from "../hooks/useOnboarding.ts";

// Timer action utilities
import * as TimerActions from "../utils/timer-actions.ts";
import { notificationService } from "../utils/notification-service.ts";
import { presentEvent } from "../utils/presentation-events.ts";
import { playTimerCue } from "../utils/timer-sounds.ts";
import { isBreakEmpty, breakEndAt, breakMinutesAt, breakNativeAt, breakMetadata } from "../utils/timer-policy.ts";
import { timerStats } from "../utils/headline-stats.ts";

interface TimerContainerProps {
  state: TimerState;
  focus?: boolean;
  focusWallet?: boolean;
  focusReset?: boolean;
  walletBalance?: (balance: number) => number;
  runMinutes?: (at: number) => number;
  setState: React.Dispatch<React.SetStateAction<TimerState>>;
  showNotification: (message: string, type?: "success" | "info" | "warning") => void;
  onFocusBoundary?: (kind: "start" | "stop", timestamp: number, terminal?: string, sourceState?: TimerState) => void;
  onProductivityEvent?: (type: ProductivityEventType, timestamp: number, metadata?: Record<string, string | number | null>) => void;
  onEndSession?: () => void;
  onBeforeStartSession?: () => void;
  onSessionStarted?: (started: TimerState, timestamp: number) => void;
  onAwayReasonSelect?: (reason: string, reasonDetail?: string) => void;
  onBreakActivitySelect?: (activity: string, labelDetail?: string) => void;
  awayReasonOpen?: boolean;
  breakActivityOpen?: boolean;
  tasks: TaskRecord[];
  activeTaskId: string | null;
  onTaskChange: (taskId: string | null) => void;
  onboarding: UseOnboardingReturn;
  walletControls?: React.ReactNode;
}

export const TimerContainer = React.memo(function TimerContainer({
  state,
  focus=false,
  focusWallet=true,
  focusReset=false,
  walletBalance = balance => balance,
  runMinutes,
  setState,
  showNotification,
  onFocusBoundary,
  onEndSession,
  onBeforeStartSession,
  onSessionStarted,
  onProductivityEvent,
  onAwayReasonSelect,
  onBreakActivitySelect,
  awayReasonOpen,
  breakActivityOpen,
  tasks,
  activeTaskId,
  onTaskChange,
  onboarding,
  walletControls,
}: TimerContainerProps) {
  const [, setCurrentTime] = useState(Date.now());
  const currentTime = Date.now();

  useEffect(() => {
    if (state.mode === "idle") {
      return;
    }

    const interval = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [state.mode]);

  // TODO: human review of the session lifecycle action labels supplied in the specification.
  const startWork = useCallback(() => {
    onBeforeStartSession?.();
    setSessionIntent(null);
    setBreaksSinceIntent(0);
    onboarding.complete("started_timer");
    logEvent("work_started");
    const result = TimerActions.startWork(state);
    setState(result.newState);
    void playTimerCue("work", `${result.newState.sessionId}:${result.currentTime}:work`, "sessionStarted", result.notification!.message);
    setCurrentTime(result.currentTime!);
    onFocusBoundary?.("start", result.currentTime!, undefined, result.newState);
    onProductivityEvent?.("session_started", result.currentTime!, { balanceAtStart: result.newState.savedBreakMinutes, sessionId: result.newState.sessionId! });
    onSessionStarted?.(result.newState, result.currentTime!);

  }, [state, setState, showNotification, onboarding, onFocusBoundary, onProductivityEvent, onBeforeStartSession, onSessionStarted]);

  const transition = useCallback((mode: "working" | "breaking" | "paused" | "tracking_paused") => {
    const result = TimerActions.transitionTracking(state, mode, Date.now(), walletBalance);
    if (result.newState === state) return;
    const at = result.currentTime!;
    if (mode === "breaking") { incrementBreaksSinceIntent(); logEvent("break_started"); void presentEvent("startBreak", `${state.sessionId}:${at}:break`); }
    if (mode === "working" && state.mode !== "working") void playTimerCue("work", `${state.sessionId}:${at}:work`, "resumeWork");
    setState(result.newState);
    setCurrentTime(at);
    if (state.mode === "working") onFocusBoundary?.("stop", at, ...(mode === "tracking_paused" ? ["tracking_paused"] : []));
    const closing = { breaking: "break_ended", paused: "resume_started", tracking_paused: "tracking_resumed" } as const;
    const end = closing[state.mode as keyof typeof closing];
    if (end) onProductivityEvent?.(end, state.mode === "breaking" ? breakEndAt(state, at) : at, { balanceAtEnd: result.newState.savedBreakMinutes });
    if (isBreakEmpty(state, at)) {
      onProductivityEvent?.("wallet_empty", state.breakLimitAt!, { breakStartedAt: state.breakStartTime });
      void playTimerCue("empty", `${state.sessionId}:${state.runStartedAt ?? state.breakStartTime}:empty`);
    }
    if (mode === "working") onFocusBoundary?.("start", at, undefined, result.newState);
    const starting = { breaking: "break_started", paused: "away_started", tracking_paused: "tracking_paused" } as const;
    const start = starting[mode as keyof typeof starting];
    if (start) onProductivityEvent?.(start, at, { balanceAtStart: result.newState.savedBreakMinutes, ratio: 1 / state.breakFraction, ...(mode === "breaking" ? breakMetadata(result.newState) : {}) });
    const notifications = {
      "working:breaking": () => TimerActions.takeBreak(state, walletBalance).notification!,
      "breaking:working": () => TimerActions.resumeWork(state, walletBalance).notification!,
      "working:paused": () => TimerActions.pauseWork(state).notification!,
      "paused:working": () => TimerActions.resumePausedWork(state).notification!,
    };
    const notification = notifications[`${state.mode}:${mode}` as keyof typeof notifications]?.();
    if (notification) showNotification(notification.message, notification.type);
  }, [state, setState, onFocusBoundary, onProductivityEvent, walletBalance, showNotification]);

  const takeBreak = useCallback(() => {
    transition("breaking");
  }, [transition]);
  const resumeWork = useCallback(() => { logEvent("work_resumed"); transition("working"); }, [transition]);
  const handlePause = useCallback(() => { logEvent("pause_started"); transition("paused"); }, [transition]);
  const handlePauseTracking = useCallback(() => transition("tracking_paused"), [transition]);
  const handleOffDuty = useCallback(() => {
    if (onEndSession) { onEndSession(); return; }
    const now = Date.now();
    const result = TimerActions.startOffDuty(state, now);
    setState(result.newState);
    setCurrentTime(now);
    onFocusBoundary?.("stop", now);
    onProductivityEvent?.("off_duty_started", now, { balanceAtEnd: result.newState.savedBreakMinutes });
  }, [state, setState, onFocusBoundary, onProductivityEvent, onEndSession]);
  const handleResumeOffDuty = startWork;
  const handleResumePausedWork = resumeWork;

  const effectiveSavedBreakMinutes = useMemo(() => {
    if (state.mode === "working" && state.workStartTime) {
      const workMinutes = Math.max(0, currentTime - state.workStartTime) / 1000 / 60;
      return state.savedBreakMinutes + workMinutes * state.breakFraction;
    }
    if (state.mode === "breaking" && state.breakStartTime) {
      return breakNativeAt(state, currentTime);
    }
    return state.savedBreakMinutes;
  }, [state, currentTime]);

  const currentSessionTime = useMemo(() => {
    if (runMinutes) return Math.floor(runMinutes(currentTime) * 60);
    if (state.mode === "working" && state.workStartTime) {
      return Math.max(0, Math.floor((currentTime - state.workStartTime) / 1000));
    }
    if (state.mode === "breaking" && state.breakStartTime) {
      return Math.floor(breakMinutesAt(state, currentTime) * 60);
    }
    return 0;
  }, [state, currentTime, runMinutes]);

  // Calculate session stats - memoized to prevent unnecessary recalculations
  const stats = useMemo(() => timerStats(state, currentTime), [state, currentTime]);

  // Long-running timer notification
  const notifiedRef = useRef(false);

  useEffect(() => {
    notifiedRef.current = false;
  }, [state.sessionStartedAt]);

  useEffect(() => {
    if (notifiedRef.current) return;
    if (!getNotificationsEnabled()) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const thresholdMinutes = getNotificationThresholdHours() * 60;
    if (stats.workTime + stats.breakTime >= thresholdMinutes) {
      const hours = getNotificationThresholdHours();
      notificationService.notify("focusCheckpoint", "J.E.Q.Q.I.", `Your timer has been running for over ${hours} hour${hours === 1 ? "" : "s"}`);
      notifiedRef.current = true;
    }
  }, [stats.workTime, stats.breakTime, state.sessionStartedAt]);

  // TagTime ping scheduler
  // Auto-complete "seen_stats" when session stats first become visible
  useEffect(() => {
    if (
      onboarding.has("started_timer") &&
      !onboarding.isTipVisible("started_timer") &&
      (stats.workTime > 0 || stats.breakTime > 0) &&
      !onboarding.has("seen_stats")
    ) {
      onboarding.complete("seen_stats");
    }
  }, [onboarding, stats.workTime, stats.breakTime]);

  return (
    <>
      <AdaptivePrompt state={state} onPauseTracking={handlePauseTracking}/>
      <TimerDisplay
        state={state}
        focus={focus}
        focusWallet={focusWallet}
        focusReset={focusReset}
        currentSessionTime={currentSessionTime}
        savedBreakMinutes={walletBalance(effectiveSavedBreakMinutes)}
        formatTime={formatTime}
        formatMinutes={formatMinutes}
        onStartWork={startWork}
        onTakeBreak={takeBreak}
        onResumeWork={resumeWork}
        onPause={handlePause}
        onPauseTracking={handlePauseTracking}
        onResumePausedWork={handleResumePausedWork}
        onOffDuty={handleOffDuty}
        onResumeOffDuty={handleResumeOffDuty}
        onAwayReasonSelect={onAwayReasonSelect}
        onBreakActivitySelect={onBreakActivitySelect}
        awayReasonOpen={awayReasonOpen}
        breakActivityOpen={breakActivityOpen}
        tasks={tasks}
        activeTaskId={activeTaskId}
        onTaskChange={onTaskChange}
        onboarding={onboarding}
        walletControls={walletControls}
      />


    </>
  );
});


