/** @jsxImportSource react */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { formatTime, formatMinutes } from "../../shared/utils.ts";
import type { SessionStats, TaskRecord, TimerState } from "../../shared/types.ts";
import { logEvent } from "../utils/event-log.ts";
import { setSessionIntent, setBreaksSinceIntent, incrementBreaksSinceIntent, getSessionIntent, getNotificationsEnabled, getNotificationThresholdHours, getTagTimeEnabled } from "../utils/passphrase.ts";
import { archiveSession } from "../utils/history-api.ts";
import { startTagTimeScheduler } from "../utils/tagtime-scheduler.ts";

// Component imports
import { SessionStatsDisplay } from "./SessionStats.tsx";
import { TimerDisplay } from "./TimerDisplay.tsx";
import { OnboardingTip } from "./OnboardingTip.tsx";
import type { UseOnboardingReturn } from "../hooks/useOnboarding.ts";

// Timer action utilities
import * as TimerActions from "../utils/timer-actions.ts";
import { notificationService } from "../utils/notification-service.ts";

interface TimerContainerProps {
  state: TimerState;
  setState: React.Dispatch<React.SetStateAction<TimerState>>;
  showNotification: (message: string, type?: "success" | "info" | "warning") => void;
  onFocusBoundary?: (kind: "start" | "stop", timestamp: number) => void;
  onProductivityEvent?: (type: "break_started" | "break_ended" | "pause_started" | "resume_started" | "away_started" | "off_duty_started" | "active_period_started", timestamp: number, metadata?: Record<string, string | number | null>) => void;
  onAwayReasonSelect?: (reason: string, reasonDetail?: string) => void;
  onBreakActivitySelect?: (activity: string, labelDetail?: string) => void;
  awayReasonOpen?: boolean;
  breakActivityOpen?: boolean;
  tasks: TaskRecord[];
  activeTaskId: string | null;
  onTaskChange: (taskId: string | null) => void;
  onboarding: UseOnboardingReturn;
  isVisible?: (section: string) => boolean;
}

export const TimerContainer = React.memo(function TimerContainer({
  state,
  setState,
  showNotification,
  onFocusBoundary,
  onProductivityEvent,
  onAwayReasonSelect,
  onBreakActivitySelect,
  awayReasonOpen,
  breakActivityOpen,
  tasks,
  activeTaskId,
  onTaskChange,
  onboarding,
  isVisible = () => true,
}: TimerContainerProps) {
  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    if (state.mode === "idle") {
      return;
    }

    const interval = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [state.mode]);

  const startWork = useCallback(() => {
    setSessionIntent(null);
    setBreaksSinceIntent(0);
    onboarding.complete("started_timer");
    logEvent("work_started");
    const result = TimerActions.startWork(state);
    setState(result.newState);
    if (result.currentTime) {
      setCurrentTime(result.currentTime);
      onFocusBoundary?.("start", result.currentTime);
    }
    if (result.notification) {
      showNotification(result.notification.message, result.notification.type);
    }
  }, [state, setState, showNotification, onboarding, onFocusBoundary]);

  const takeBreak = useCallback(() => {
    incrementBreaksSinceIntent();
    logEvent("break_started");
    const result = TimerActions.takeBreak(state);
    setState(result.newState);
    if (result.currentTime) {
      setCurrentTime(result.currentTime);
      onFocusBoundary?.("stop", result.currentTime);
      onProductivityEvent?.("break_started", result.currentTime, { balanceAtStart: result.newState.savedBreakMinutes, ratio: result.newState.breakFraction ? 1 / result.newState.breakFraction : null });
    }
    if (result.notification) {
      showNotification(result.notification.message, result.notification.type);
    }
  }, [state, setState, showNotification, onFocusBoundary]);

  const resumeWork = useCallback(() => {
    logEvent("work_resumed");
    const result = TimerActions.resumeWork(state);
    setState(result.newState);
    if (result.currentTime) {
      setCurrentTime(result.currentTime);
      onFocusBoundary?.("start", result.currentTime);
      onProductivityEvent?.("break_ended", result.currentTime, { balanceAtEnd: result.newState.savedBreakMinutes });
    }
    if (result.notification) {
      showNotification(result.notification.message, result.notification.type);
    }
  }, [state, setState, showNotification, onFocusBoundary]);

  const handlePause = useCallback(() => {
    logEvent("pause_started");
    const result = TimerActions.pauseWork(state);
    setState(result.newState);
    if (result.currentTime) {
      setCurrentTime(result.currentTime);
      onFocusBoundary?.("stop", result.currentTime);
      onProductivityEvent?.("away_started", result.currentTime, { balanceAtStart: result.newState.savedBreakMinutes });
    }
    if (result.notification) {
      showNotification(result.notification.message, result.notification.type);
    }
  }, [state, setState, showNotification, onFocusBoundary]);

  const handleOffDuty = useCallback(() => {
    const now = Date.now();
    const result = TimerActions.startOffDuty(state);
    setState(result.newState);
    setCurrentTime(result.currentTime ?? now);
    onFocusBoundary?.("stop", now);
    onProductivityEvent?.("off_duty_started", now, { balanceAtEnd: result.newState.savedBreakMinutes });
    if (result.notification) showNotification(result.notification.message, result.notification.type);
  }, [state, setState, showNotification, onFocusBoundary, onProductivityEvent]);

  const handleResumeOffDuty = useCallback(() => {
    const result = TimerActions.resumeOffDuty(state);
    setState(result.newState);
    if (result.currentTime) {
      setCurrentTime(result.currentTime);
      onFocusBoundary?.("start", result.currentTime);
      onProductivityEvent?.("active_period_started", result.currentTime);
    }
    if (result.notification) showNotification(result.notification.message, result.notification.type);
  }, [state, setState, showNotification, onFocusBoundary, onProductivityEvent]);

  const handleResumePausedWork = useCallback(() => {
    const result = TimerActions.resumePausedWork(state);
    setState(result.newState);
    if (result.currentTime) {
      setCurrentTime(result.currentTime);
      onFocusBoundary?.("start", result.currentTime);
      onProductivityEvent?.("resume_started", result.currentTime);
    }
    if (result.notification) {
      showNotification(result.notification.message, result.notification.type);
    }
  }, [state, setState, showNotification, onFocusBoundary]);

  const takeBigBreak = useCallback(() => {
    logEvent("big_break_started");
    // Archive current session (intent survives â€” staleness model handles relevance)
    if (state.sessionStartedAt) {
      const now = Date.now();
      let workTime = state.totalWorkTime;
      if (state.mode === "working" && state.workStartTime) {
        workTime += (now - state.workStartTime) / 1000 / 60;
      }
      archiveSession({
        intent: getSessionIntent(),
        workTime,
        breakTime: state.totalBreakTime,
        breakFraction: state.breakFraction,
        sessionStartedAt: state.sessionStartedAt,
      });
    }

    const result = TimerActions.takeBigBreak(state);
    setState({
      ...result.newState,
      sessionStartedAt: null,
      totalWorkTime: 0,
      totalBreakTime: 0,
    });
    if (result.currentTime) {
      onFocusBoundary?.("stop", result.currentTime);
    }
    if (result.notification) {
      showNotification(result.notification.message, result.notification.type);
    }
  }, [state, setState, showNotification, onFocusBoundary]);

  const effectiveSavedBreakMinutes = useMemo(() => {
    if (state.mode === "working" && state.workStartTime) {
      const workMinutes = (currentTime - state.workStartTime) / 1000 / 60;
      return state.savedBreakMinutes + workMinutes * state.breakFraction;
    }
    if (state.mode === "breaking" && state.breakStartTime) {
      const breakMinutes = (currentTime - state.breakStartTime) / 1000 / 60;
      return state.savedBreakMinutes - breakMinutes;
    }
    return state.savedBreakMinutes;
  }, [state.mode, state.workStartTime, state.breakStartTime, state.savedBreakMinutes, state.breakFraction, currentTime]);

  const currentSessionTime = useMemo(() => {
    if (state.mode === "working" && state.workStartTime) {
      return Math.max(0, Math.floor((currentTime - state.workStartTime) / 1000));
    }
    if (state.mode === "breaking" && state.breakStartTime) {
      return Math.max(0, Math.floor((currentTime - state.breakStartTime) / 1000));
    }
    return 0;
  }, [state.mode, state.workStartTime, state.breakStartTime, currentTime]);

  // Calculate session stats - memoized to prevent unnecessary recalculations
  const stats = useMemo((): SessionStats => {
    let workTime = state.totalWorkTime;
    let breakTime = state.totalBreakTime;

    if (state.mode === "working" && state.workStartTime) {
      workTime += (currentTime - state.workStartTime) / 1000 / 60;
    }
    if (state.mode === "breaking" && state.breakStartTime) {
      const currentBreakTime = (currentTime - state.breakStartTime) / 1000 / 60;
      breakTime += currentBreakTime;
    }

    const totalTime = workTime + breakTime;
    const efficiency = totalTime > 0 ? (workTime / totalTime) * 100 : 0;

    return { workTime, breakTime, efficiency };
  }, [
    state.totalWorkTime,
    state.totalBreakTime,
    state.mode,
    state.workStartTime,
    state.breakStartTime,
    state.savedBreakMinutes,
    currentTime,
  ]);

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
      notificationService.notify("focusCheckpoint", "Third Timer", `Your timer has been running for over ${hours} hour${hours === 1 ? "" : "s"}`);
      notifiedRef.current = true;
    }
  }, [stats.workTime, stats.breakTime, state.sessionStartedAt]);

  // TagTime ping scheduler
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!getTagTimeEnabled()) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    return startTagTimeScheduler(() => stateRef.current.mode);
  }, []);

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
      <TimerDisplay
        state={state}
        currentSessionTime={currentSessionTime}
        savedBreakMinutes={effectiveSavedBreakMinutes}
        formatTime={formatTime}
        formatMinutes={formatMinutes}
        onStartWork={startWork}
        onTakeBreak={takeBreak}
        onResumeWork={resumeWork}
        onPause={handlePause}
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
      />

      {(onboarding.isTipVisible("seen_stats") || isVisible("stats")) && onboarding.has("started_timer") && !onboarding.isTipVisible("started_timer") && (stats.workTime > 0 || stats.breakTime > 0) && (
        <SessionStatsDisplay stats={stats} formatMinutes={formatMinutes}>
          {onboarding.isTipVisible("seen_stats") && (
            <OnboardingTip onDismiss={() => {
              onboarding.dismissTip("seen_stats");
              onboarding.complete("seen_break_fraction");
            }}>
              <p><strong>Work Time</strong> and <strong>Break Time</strong> track your session.</p>
              <p><strong>Efficiency</strong> shows the percentage of time spent working.</p>
            </OnboardingTip>
          )}
        </SessionStatsDisplay>
      )}
    </>
  );
});


