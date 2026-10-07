/** @jsxImportSource react */

import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from "react";
import type { ProductivityEventType, TimerState } from "../shared/types.ts";
import { OnboardingTip } from "./components/OnboardingTip.tsx";
import { Button } from "./components/Button.tsx";
import { AccountControl } from "./components/AccountControl.tsx";
import { Notification, NotificationLane } from "./components/Notification.tsx";
import { TimerContainer } from "./components/TimerContainer.tsx";
import { Container } from "./components/ui/index.ts";
import * as TimerActions from "./utils/timer-actions.ts";
import { useOnboarding } from "./hooks/useOnboarding.ts";
import { useFocusMode } from "./hooks/useFocusMode.ts";
import { getSessionIntent } from "./utils/passphrase.ts";
import { logEvent } from "./utils/event-log.ts";
import { initialTimerState, loadLocalTimerState } from "./utils/local-startup.ts";
import { getAuthUser } from "./utils/auth.ts";
import { getPreferences } from "./utils/settings-api.ts";
import { setBeeminderToken, setBeeminderIntentGoals, setBeeminderMinutesPerUnit, setTogglApiToken, setTogglWorkspaceId } from "./utils/passphrase.ts";
import { ProductivityHub } from "./components/ProductivityHub.tsx";
import { CheckInControl } from "./components/CheckInControl.tsx";
import { appendProductivityEvent, beginFocus, loadProductivity, saveProductivity, switchTask, type ProductivityStore } from "./utils/productivity.ts";
import { breakBalanceAt, recordBehaviorBoundary } from "./utils/behavior-session.ts";
import { updateBehaviorDays } from "./utils/behavior-days.ts";
import { useBehaviorDay } from "./hooks/useBehaviorDay.ts";
import { saveState } from "./utils/state-persistence.ts";
import { assertLocal } from "./utils/local-records.ts";
import { AppErrorBoundary } from "./components/AppErrorBoundary.tsx";
import { WalletResetHelp } from "./components/WalletResetHelp.tsx";
import { correctSession, settleSession, reopenSession, runningMinutes, type CorrectionKind } from "./utils/session-corrections.ts";
import { isBreakEmpty, breakEndAt, breakBudget } from "./utils/timer-policy.ts";
import { persistAccounting } from "./utils/accounting-persistence.ts";
import { playTimerCue } from "./utils/timer-sounds.ts";
import { ManualAccounting } from "./components/ManualAccounting.tsx";
import { applyManualCommand, clearManualWallet, manualWalletBalance, type ManualCommand } from "./utils/manual-accounting.ts";
import { applyAppearance } from "./utils/appearance.ts";
import { BreakFractionSettings } from "./components/BreakFractionSettings.tsx";
import { HelpText } from "./components/HelpText.tsx";
import { HeadlineStats } from "./components/HeadlineStats.tsx";
import { localSessions, persistSession } from "./utils/local-history.ts";
import { useColdTurkey } from "./hooks/useColdTurkey.ts";
import { useSchoolYoutube } from "./hooks/useSchoolYoutube.ts";
import { SchoolYoutubeAccess } from "./components/SchoolYoutubeAccess.tsx";

function FocusModeStatus({ store, timerState, breakBalance, now }: { store: ProductivityStore; timerState: TimerState; breakBalance: number; now: number }) {
  const activeTask = store.tasks.find((task) => task.id === store.activeTaskId);
  const checkpoints = store.checkpointMinutes;
  const elapsed = store.openTaskStartedAt == null ? 0 : (now - store.openTaskStartedAt) / 60000;
  const nextCheckpoint = checkpoints.find((checkpoint) => checkpoint > elapsed);
  return <div className="focus-mode-status" aria-live="polite"><div><strong>{activeTask?.title ?? "No task"}</strong> · {{ idle: "Ready to start", working: "Working", breaking: "Breaking", paused: "Away", tracking_paused: "Paused", off_duty: "Off Duty" }[timerState.mode]}</div><div>Break balance: {formatMinutesForFocusMode(breakBalance)}</div><div>{nextCheckpoint ? `Next checkpoint: ${nextCheckpoint}m` : "No checkpoint pending"}</div></div>;
}

function formatMinutesForFocusMode(minutes: number): string {
  const absolute = Math.abs(Math.round(minutes));
  const sign = minutes < 0 ? "-" : "+";
  return `${sign}${absolute}m`;
}

function App() {
  // Polls must wait for queued timer/productivity updates to reach a render.
  const revision = useRef(0);
  const [state, dispatchState] = useState<TimerState>(initialTimerState);
  const setState = useCallback((update: SetStateAction<TimerState>) => {
    revision.current++;
    dispatchState(update);
  }, []);

  const [authUser] = useState(() => getAuthUser());
  const onboarding = useOnboarding();
  const focusMode = useFocusMode();

  const [isLoading, setIsLoading] = useState(true);
  const [productivity, dispatchProductivity] = useState<ProductivityStore>(() => loadProductivity());
  const setProductivity = useCallback((update: SetStateAction<ProductivityStore>) => {
    revision.current++;
    dispatchProductivity(update);
  }, []);
  const [clock, setClock] = useState(Date.now());
  const [pauseReasonOpen, setPauseReasonOpen] = useState(false);
  const [breakActivityOpen, setBreakActivityOpen] = useState(false);
  const renderedRevision = revision.current;
  const behaviorError = useBehaviorDay(() => ({ state, store: productivity, loading: isLoading || revision.current !== renderedRevision }), async (nextState, nextStore, cutoff) => {
    saveProductivity(nextStore);
    setProductivity(nextStore);
    if (cutoff !== undefined) {
      persistSession({ workTime: nextState.totalWorkTime, breakTime: nextState.totalBreakTime, breakFraction: nextState.breakFraction,
        sessionStartedAt: nextState.sessionStartedAt, sessionId: nextState.sessionId, endedAt: cutoff, explicitSession: true });
      setProductivity(loadProductivity());
      previousBalanceRef.current = manualWalletBalance(nextStore, nextState.savedBreakMinutes);
      setState(nextState);
      const result = await saveState(nextState);
      assertLocal(result.success);
    }
  });

  useEffect(() => {
    const interval = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    applyAppearance(productivity.appearance);
    saveProductivity(productivity);
  }, [productivity]);

  const handleFocusBoundary = useCallback((kind: "start" | "stop", timestamp: number, terminal?: string) => {
    setProductivity((previous) => {
      const next = updateBehaviorDays(recordBehaviorBoundary(previous, state, kind, timestamp, terminal), state, timestamp);
      saveProductivity(next);
      return next;
    });
  }, [state]);

  const handleTaskChange = useCallback((taskId: string | null) => {
    setProductivity((previous) => {
      const next = switchTask(previous, taskId, Date.now(), state.mode === "working");
      saveProductivity(next);
      return next;
    });
  }, [state.mode]);

  const handleProductivityEvent = useCallback((type: ProductivityEventType, timestamp: number, metadata?: Record<string, string | number | null>) => {
    setProductivity((previous) => {
      const next = updateBehaviorDays(appendProductivityEvent(previous, type, timestamp, metadata), state, timestamp);
      saveProductivity(next);
      return next;
    });
    if (type === "away_started" || type === "pause_started") {
      setPauseReasonOpen(true);
    }
    if (type === "break_started") setBreakActivityOpen(true);
  }, [state]);

  useEffect(() => {
    if (state.mode !== "paused") setPauseReasonOpen(false);
    if (state.mode !== "breaking") setBreakActivityOpen(false);
  }, [state.mode]);

  const handlePauseReason = useCallback((reason: string, reasonDetail?: string) => {
    const detail = reason === "Other" ? reasonDetail?.trim() ?? "" : undefined;
    setProductivity((previous) => {
      const index = [...previous.timelineEvents].reverse().findIndex((event) => (event.type === "away_started" || event.type === "pause_started") && !event.metadata?.reason);
      if (index < 0) return previous;
      const actualIndex = previous.timelineEvents.length - 1 - index;
      const next = { ...previous, timelineEvents: previous.timelineEvents.map((event, eventIndex) => eventIndex === actualIndex ? { ...event, metadata: { ...event.metadata, reason, ...(detail ? { reasonDetail: detail, detail } : {}) } } : event) };
      saveProductivity(next);
      return next;
    });
    setPauseReasonOpen(false);
  }, []);

  const handleBreakActivity = useCallback((activity: string, labelDetail?: string) => {
    const detail = activity === "Other" ? labelDetail?.trim() ?? "" : undefined;
    setProductivity((previous) => {
      const index = [...previous.timelineEvents].reverse().findIndex((event) => event.type === "break_started" && !event.metadata?.activity);
      if (index < 0) return previous;
      const actualIndex = previous.timelineEvents.length - 1 - index;
      const next = { ...previous, timelineEvents: previous.timelineEvents.map((event, eventIndex) => eventIndex === actualIndex ? { ...event, metadata: { ...event.metadata, activity, ...(detail ? { labelDetail: detail, detail } : {}) } } : event) };
      saveProductivity(next);
      return next;
    });
    setBreakActivityOpen(false);
  }, []);

  useEffect(() => {
    if (!isLoading && state.mode === "working" && productivity.openTaskStartedAt == null && state.workStartTime) {
      setProductivity((previous) => {
        const next = beginFocus(previous, state.workStartTime!);
        saveProductivity(next);
        return next;
      });
    }
  }, [isLoading, state.mode, state.workStartTime, productivity.openTaskStartedAt]);

  // Hydrate Beeminder preferences from server for authenticated users
  useEffect(() => {
    if (!authUser) return;
    getPreferences().then((prefs) => {
      if (prefs.beeminder_token) setBeeminderToken(prefs.beeminder_token);
      if (prefs.beeminder_intent_goals) setBeeminderIntentGoals(prefs.beeminder_intent_goals);
      if (prefs.beeminder_minutes_per_unit) setBeeminderMinutesPerUnit(Number(prefs.beeminder_minutes_per_unit));
      if (prefs.toggl_api_token) setTogglApiToken(prefs.toggl_api_token);
      if (prefs.toggl_workspace_id) setTogglWorkspaceId(prefs.toggl_workspace_id);
    }).catch(() => {}); // non-fatal
  }, [authUser]);

  useEffect(() => {
    loadLocalTimerState().then((savedState) => {
      setState(savedState);
      setIsLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!isLoading) {
      void saveState(state).then(result => assertLocal(result.success));
    }
  }, [state, isLoading]);

  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "info" | "warning";
  } | null>(null);

  const showNotification = useCallback(
    (message: string, type: "success" | "info" | "warning" = "info") => {
      setNotification({ message, type });
    },
    [],
  );

  // Show notification and clean up URL if redirected back after email change
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("email_changed")) {
      showNotification("Email address updated successfully", "success");
      const url = new URL(window.location.href);
      url.searchParams.delete("email_changed");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const [historyVersion, setHistoryVersion] = useState(0);
  const history = useMemo(() => localSessions(), [productivity, historyVersion]);

  const handleBreakFractionChange = (fraction: number) => {
      // Load current state, update break fraction, save back
    const at = Date.now();
    const settled = settleSession(productivity, state, at);
    const changed = { ...settled.state, breakFraction: fraction };
    const next = reopenSession(settled.store, changed, at);
    persistAccounting(next, changed); setProductivity(next); setState(changed);
  };

  const archiveFrozenSession = useCallback(() => {
    if (state.mode !== "off_duty" || state.sessionStartedAt === null ||
      (productivity.sessionHistory ?? []).some(row => state.sessionId ? row.id === state.sessionId : Date.parse(row.startedAt) === state.sessionStartedAt)) return;
    const boundary = [...productivity.timelineEvents].reverse().find(event => event.type === "off_duty_started");
    persistSession({ workTime: state.totalWorkTime, breakTime: state.totalBreakTime, breakFraction: state.breakFraction,
      sessionStartedAt: state.sessionStartedAt, sessionId: state.sessionId, endedAt: state.sessionEndedAt ?? (boundary ? Date.parse(boundary.timestamp) : Date.now()) });
    setHistoryVersion(value => value + 1);
  }, [state, productivity]);

  const [confirmWalletClear, setConfirmWalletClear] = useState(false);
  const endSession = useCallback(() => {
    // Capture intent from localStorage BEFORE resetting anything
    const intent = getSessionIntent();

    // Calculate final work/break including any in-progress segment
    const now = Date.now();
    const ended = TimerActions.startOffDuty(state, now).newState;
    const stopped = recordBehaviorBoundary(productivity, state, "stop", now, "off_duty");
    const restEnded = state.mode === "breaking" ? appendProductivityEvent(stopped, "break_ended", breakEndAt(state, now), { balanceAtEnd: ended.savedBreakMinutes }) : stopped;
    const exhausted = isBreakEmpty(state, now) ? appendProductivityEvent(restEnded, "wallet_empty", breakEndAt(state, now), { breakStartedAt: state.breakStartTime }) : restEnded;
    if (isBreakEmpty(state, now)) void playTimerCue("empty", `${state.sessionId}:${state.breakStartTime}:empty`);
    const completed = appendProductivityEvent(appendProductivityEvent(exhausted,
      "off_duty_started", now, { balanceAtEnd: ended.savedBreakMinutes }), "session_ended", now);
    saveProductivity(updateBehaviorDays(completed, ended, now));
    persistSession({ workTime: ended.totalWorkTime, breakTime: ended.totalBreakTime, breakFraction: ended.breakFraction,
      sessionStartedAt: ended.sessionStartedAt, sessionId: ended.sessionId, endedAt: now, explicitSession: true, intent });
    setProductivity(loadProductivity());
    setState(ended);
    setHistoryVersion(value => value + 1);
  }, [state, productivity]);

  const clearWallet = useCallback(() => {
    const now = Date.now();
    if (!TimerActions.canResetWallet(now)) return;
    const cleared = TimerActions.clearBreakWallet(state, now).newState;
    const endedFocus = state.mode === "working" ? recordBehaviorBoundary(productivity, state, "stop", now, "day_boundary") : productivity;
    const clearedFocus = state.mode === "working" ? recordBehaviorBoundary(endedFocus, cleared, "start", now) : endedFocus;
    const endedBreak = state.mode === "breaking" ? appendProductivityEvent(clearedFocus, "break_ended", breakEndAt(state, now), { balanceAtEnd: breakBalanceAt(state, now) }) : clearedFocus;
    const restarted = state.mode === "breaking" ? appendProductivityEvent(endedBreak, "break_started", now, { balanceAtStart: 0, ratio: 1 / state.breakFraction }) : endedBreak;
    const next = clearManualWallet(restarted);
    logEvent("session_reset", { totalWorkTime: cleared.totalWorkTime, totalBreakTime: cleared.totalBreakTime, activeMode: state.mode, breakFraction: state.breakFraction });
    saveProductivity(next);
    setProductivity(loadProductivity());
    setState(cleared);
    previousBalanceRef.current = 0;
    setConfirmWalletClear(false);
  }, [state, productivity]);

  const nativeBreakBalance = breakBalanceAt(state, clock);
  const walletBalance = useCallback((balance: number) => manualWalletBalance(productivity, balance), [productivity]);
  const currentBreakBalance = walletBalance(nativeBreakBalance);
  const runMinutes = useCallback((at: number) => runningMinutes(productivity, state, at), [productivity, state]);
  const coldTurkey = useColdTurkey(() => ({ state, breakBalance: currentBreakBalance, loading: isLoading }));
  const schoolYoutube = useSchoolYoutube({ task: productivity.tasks.find(task => task.id === productivity.activeTaskId) ?? null,
    state, adapterUsable: false, pending: isLoading || revision.current !== renderedRevision },
    { runtimeId: coldTurkey.devControl.runtimeId, mock: coldTurkey.devControl.dev && !coldTurkey.devControl.realEnabled, generalName: coldTurkey.settings.blockName }, coldTurkey.observedAt);
  const handleManualCommand = (command: ManualCommand) => {
    const at = Date.now();
    if (productivity.manualEntries?.some(entry => entry.operationIds.includes(command.id))) return;
    if (command.action !== "delete" && command.data.kind === "wallet_reset" && !TimerActions.canResetWallet(at)) return;
    const base = state.mode === "breaking" ? settleSession(productivity, state, at) : { store: productivity, state };
    const native = breakBalanceAt(base.state, at);
    const corrected = command.action === "add" && command.data.kind === "wallet_reset"
      ? { ...command, data: { ...command.data, balanceBefore: manualWalletBalance(base.store, native) } } : command;
    const next = applyManualCommand(base.store, corrected, at, native);
    const balance = manualWalletBalance(next, native);
    assertLocal(Number.isFinite(balance));
    const nextState = state.mode === "breaking" ? { ...base.state, ...breakBudget(base.state.savedBreakMinutes, balance, manualWalletBalance(next, 0), at) } : state;
    const reopened = state.mode === "breaking" ? reopenSession(next, nextState, at) : next;
    previousBalanceRef.current = balance;
    persistAccounting(reopened, nextState); setProductivity(reopened);
    if (nextState !== state) { setState(nextState); void saveState(nextState).then(result => assertLocal(result.success)); }
  };

  const correctionRuntime = useRef({ state, store: productivity });
  correctionRuntime.current = { state, store: productivity };
  const handleCorrection = (kind: CorrectionKind, minutes: number, note?: string) => {
    const at = Date.now();
    const current = correctionRuntime.current;
    const corrected = correctSession(current.store, current.state, kind, minutes, at, note);
    const next = updateBehaviorDays(corrected.store, corrected.state, at, Math.min(...corrected.store.sessionCorrections!.at(-1)!.slices.map(slice => slice.start)));
    previousBalanceRef.current = manualWalletBalance(next, corrected.state.savedBreakMinutes);
    persistAccounting(next, corrected.state);
    correctionRuntime.current = { state: corrected.state, store: next };
    setProductivity(next); setState(corrected.state);
  };
  const emptyHandled = useRef<string | null>(null);
  const restoredAt = useRef(Date.now());
  useEffect(() => {
    if (isLoading || state.mode !== "breaking" || state.breakStartTime === null) return;
    const limit = state.breakLimitAt ?? state.breakStartTime + Math.max(0, walletBalance(state.savedBreakMinutes)) * 60000;
    const result = TimerActions.expireBreak({ ...state, breakLimitAt: limit }, clock, walletBalance);
    if (result === null) return;
    const id = `${state.sessionId}:${state.breakStartTime}:empty`;
    if (emptyHandled.current === id) return;
    emptyHandled.current = id;
    const at = result.currentTime!;
    let next = appendProductivityEvent(productivity, "break_ended", at, { balanceAtEnd: result.newState.savedBreakMinutes });
    next = appendProductivityEvent(next, "wallet_empty", at, { breakStartedAt: state.breakStartTime });
    next = appendProductivityEvent(next, "tracking_paused", at, { balanceAtStart: result.newState.savedBreakMinutes });
    next = updateBehaviorDays(next, result.newState, clock);
    persistAccounting(next, result.newState);
    setProductivity(next); setState(result.newState);
    if (at > restoredAt.current) void playTimerCue("empty", id);
  }, [state, productivity, clock, isLoading, walletBalance]);

  const previousBalanceRef = useRef<number | null>(null);
  useEffect(() => {
    const previous = previousBalanceRef.current;
    if (previous != null && ((previous < 0 && currentBreakBalance >= 0) || (previous >= 0 && currentBreakBalance < 0))) {
      const crossingFraction = Math.abs(previous) / Math.abs(currentBreakBalance - previous);
      const crossingTime = Date.now() - Math.min(1, Math.max(0, crossingFraction)) * 1000;
      const type = currentBreakBalance < 0 ? "debt_began" : "debt_repaid";
      setProductivity((store) => {
        const next = appendProductivityEvent(store, type, crossingTime, { balanceMinutes: nativeBreakBalance, ratio: state.breakFraction ? 1 / state.breakFraction : null });
        saveProductivity(next);
        return next;
      });
    }
    previousBalanceRef.current = isLoading ? null : currentBreakBalance;
  }, [currentBreakBalance, isLoading]);

  if (isLoading) {
    return (
      <Container size="md" className="text-center">
        <div className="mb-8">
          <h1 className="mb-2 text-4xl font-bold text-gray-800">J.E.Q.Q.I.</h1>
          <p className="text-gray-600">Loading...</p>
        </div>
      </Container>
    );
  }

  return (
    <Container size="lg" className="main-screen">
      {/* TODO: human review of the Latin diagnostic copy. */}
      {behaviorError !== null && <p role="alert" className="main-error text-sm text-red-600">Behavior Day or system idle update failed: {behaviorError}</p>}
      {focusMode.isVisible("header") && (
        <div className="main-header text-center">
          <div className="header-controls flex flex-wrap justify-end items-center gap-2"><a href="/settings.html" className="text-sm text-gray-500 underline">Settings</a><AccountControl authUser={authUser} /></div>
          <div className="header-brand">
          <h1 className="mb-0 text-4xl font-bold text-gray-800">J.E.Q.Q.I.</h1>
          <p className="text-[0.6rem] text-gray-500">Jeqqi's Efficient Quiet Quality Intervals</p>
          </div>
          <div className="header-extras">
          <CheckInControl store={productivity} setStore={setProductivity} now={clock} />
          <HelpText />
          </div>
        </div>
      )}
      <NotificationLane>{notification && (
        <Notification
          key={`${notification.type}:${notification.message}`}
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}</NotificationLane>
      <div className="main-focus-control flex justify-end mb-2">
        <button
          type="button"
          onClick={focusMode.toggle}
          className={`text-xs px-2 py-1 rounded border transition-colors ${
            focusMode.enabled
              ? "bg-blue-100 border-blue-300 text-blue-700"
              : "bg-gray-100 border-gray-300 text-gray-500"
          }`}
          title={focusMode.enabled ? "Focus mode ON — click to show all sections" : "Focus mode OFF — click to hide sections"}
        >
          {focusMode.enabled ? "Focus ON" : "Focus"}
        </button>
      </div>
      <div className="main-layout" data-focus-mode={focusMode.enabled} data-active-task={!focusMode.enabled && productivity.tasks.some(task => task.id === productivity.activeTaskId)}>
      <div className="working-column">
      <TimerContainer
        state={state}
        walletBalance={walletBalance}
        runMinutes={runMinutes}
        setState={setState}
        showNotification={showNotification}
        onFocusBoundary={handleFocusBoundary}
        onProductivityEvent={handleProductivityEvent}
        onAwayReasonSelect={handlePauseReason}
        onBreakActivitySelect={handleBreakActivity}
        awayReasonOpen={pauseReasonOpen}
        breakActivityOpen={breakActivityOpen}
        tasks={productivity.tasks}
        activeTaskId={productivity.activeTaskId}
        onEndSession={endSession}
        onBeforeStartSession={archiveFrozenSession}
        onTaskChange={handleTaskChange}
        onboarding={onboarding}
        walletControls={<div className="reset-session-control text-center space-y-2">
        {(onboarding.isTipVisible("seen_reset_session") || focusMode.isVisible("resetSession")) && (
          <>
            <div className="wallet-reset-row"><button type="button" className="wallet-clear-button" aria-label="Clear Break Wallet" title="Clear Break Wallet" disabled={!TimerActions.canResetWallet(clock)} onClick={() => setConfirmWalletClear(true)}>
              Clear
            </button>
            <WalletResetHelp /></div>
            {/* TODO: human review of the wallet clear confirmation. */}
            {confirmWalletClear && <div className="wallet-clear-confirmation"><Button type="button" onClick={clearWallet} variant="danger" size="sm">Confirm</Button><Button type="button" onClick={() => setConfirmWalletClear(false)} variant="secondary" size="sm">Cancel</Button></div>}
            {onboarding.isTipVisible("seen_reset_session") && (
              <div className="mt-2">
                <OnboardingTip onDismiss={() => onboarding.dismissTip("seen_reset_session")}>
                  <p>Use <strong>Clear Break Wallet</strong> to clear your break balance.</p>
                </OnboardingTip>
              </div>
            )}
          </>
        )}
      </div>}
      />
      {focusMode.isVisible("breakFraction") && <BreakFractionSettings currentBreakFraction={state.breakFraction} onBreakFractionChange={handleBreakFractionChange} />}
      {focusMode.isVisible("stats") && <HeadlineStats state={state} store={productivity} history={history} now={Date.now()} onboarding={onboarding}
        sessionActions={<ManualAccounting store={productivity} timerState={state} now={clock} onApply={handleManualCommand} onCorrect={handleCorrection} />}
      />}
      </div>
      <div className="context-column">
      {focusMode.enabled ? (
        <><FocusModeStatus store={productivity} timerState={state} breakBalance={currentBreakBalance} now={clock} />
          <SchoolYoutubeAccess runtime={schoolYoutube} now={clock} working={state.mode === "working"} /></>
      ) : (
        <ProductivityHub
          store={productivity}
          setStore={setProductivity}
          timerState={state}
          breakBalance={currentBreakBalance}
          historyVersion={historyVersion}
          schoolYoutube={schoolYoutube}
          onAllTasksCompleted={message => showNotification(message, "success")}
        />
      )}
      </div>
      </div>
    </Container>
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}
const root = createRoot(rootElement);
root.render(<AppErrorBoundary><App /></AppErrorBoundary>);


