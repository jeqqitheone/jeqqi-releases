import {FocusSessionHeading} from "./components/FocusSessionHeading.tsx";
import { layoutEditingBuild } from "./utils/layout-tags.ts";
import { useTaskDuty } from "./hooks/useTaskDuty.ts";
import { applyWalletReset } from "./utils/wallet-reset.ts";
/** @jsxImportSource react */

import { createRoot } from "react-dom/client";
import "./components/task-surfaces.css";
import "./components/ui-refinements.css";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from "react";
import type { ProductivityEventType, TimerState } from "../shared/types.ts";
import { OnboardingTip } from "./components/OnboardingTip.tsx";
import { Button } from "./components/Button.tsx";
import { AccountControl } from "./components/AccountControl.tsx";
import { Notification, NotificationLane } from "./components/Notification.tsx";
import { usePersonalizationAppearance } from "./hooks/usePersonalization.ts";
import { presentEvent } from "./utils/presentation-events.ts";
import { PresentationToast, TaskCelebration, useTaskCelebration } from "./components/TaskCelebration.tsx";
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
import { checkInForSession, appendProductivityEvent, beginFocus, loadProductivity, saveProductivity, switchTask, type ProductivityStore } from "./utils/productivity.ts";
import { breakBalanceAt, recordBehaviorBoundary, recordWalletEmpty } from "./utils/behavior-session.ts";
import {projectRecovery,renewRecovery,recoveryOutlook} from "./utils/debt-recovery.ts";
import { updateBehaviorDays } from "./utils/behavior-days.ts";
import { useBehaviorDay } from "./hooks/useBehaviorDay.ts";
import { saveState } from "./utils/state-persistence.ts";
import { assertLocal } from "./utils/local-records.ts";
import { AppErrorBoundary } from "./components/AppErrorBoundary.tsx";
import { WalletResetHelp } from "./components/WalletResetHelp.tsx";
import { correctSession, settleSession, reopenSession, runningMinutes, type CorrectionKind } from "./utils/session-corrections.ts";
import { isBreakEmpty, breakEndAt, breakGraceEndAt, breakZeroAt, breakMetadata } from "./utils/timer-policy.ts";
import {ScheduledActivityPause} from './components/ScheduledActivityPause.tsx';
import {useAchievements} from './hooks/useAchievements.ts';
import {AchievementToast} from './components/Achievements.tsx';
import {noteAchievementAction} from './utils/achievement-actions.ts';
import { persistAccounting } from "./utils/accounting-persistence.ts";
import { playTimerCue } from "./utils/timer-sounds.ts";
import { ManualAccounting } from "./components/ManualAccounting.tsx";
import { clearManualWallet, manualWalletBalance, type ManualCommand } from "./utils/manual-accounting.ts";
import { applyTimeAdjustment,rawSessionTotals } from "./utils/work-adjustments.ts";
import { timerStats } from "./utils/headline-stats.ts";
import { applyAppearance } from "./utils/appearance.ts";
import { BreakFractionSettings } from "./components/BreakFractionSettings.tsx";
import "./components/interactive-theme.css";
import "./components/dialog-theme.css";
import type { TutorialRequest } from "./utils/tutorial.ts";
import { HelpText } from "./components/HelpText.tsx";
import { BrandLogo } from "./components/BrandLogo.tsx";
import { SettingsLink } from "./components/SettingsLink.tsx";
import { DebtEntryNotice, DebtForecast, OffDutyAdvisory, dueAdvisory } from "./components/EconomyNotices.tsx";
import { LifetimeWorkCorrection } from "./components/LifetimeWorkCorrection.tsx";
import { correctLifetimeWork, type LifetimeCorrectionCommand } from "./utils/lifetime-corrections.ts";
import { HeadlineStats } from "./components/HeadlineStats.tsx";
import { localSessions, persistSession } from "./utils/local-history.ts";
import { useWorkProtection } from "./hooks/useWorkProtection.ts";
import { useNotionSync } from "./hooks/useNotionSync.ts";
import {nativeNotion} from "./utils/native-connections.ts";
import {useCanvasSync} from "./hooks/useCanvasSync.ts";
import {useCloudBackup} from "./hooks/useCloudBackup.ts";
import { SalahGate, useSalahRuntime } from "./components/SalahGate.tsx";
import { SalahBar } from "./components/SalahBar.tsx";
import "./components/continuation-layout.css";
import { HeaderCalendar } from "./components/CalendarWidget.tsx";
import { weekStartsOn } from "./utils/calendar.ts";
import "./components/header-utilities.css";
import "./components/workspace-ui.css";
import { walletSandboxActive, devWalletBuild } from "./utils/accounting-storage.ts";
import type { DevWalletChange } from "./utils/dev-wallet.ts";

declare const __JEQQI_DEV_WALLET__: boolean;
const DevLayout = typeof __JEQQI_DEV_WALLET__ !== "undefined" && __JEQQI_DEV_WALLET__
  ? lazy(() => import("./components/DevLayout.tsx").then(module => ({ default: module.DevLayout }))) : () => null;

const DevWalletTest = typeof __JEQQI_DEV_WALLET__ !== "undefined" && __JEQQI_DEV_WALLET__
  ? lazy(() => import("./components/DevWalletTest.tsx").then(module => ({ default: module.DevWalletTest }))) : () => null;

const DevFeatureTests = typeof __JEQQI_DEV_WALLET__ !== "undefined" && __JEQQI_DEV_WALLET__
  ? lazy(() => import("./components/DevFeatureTests.tsx").then(module => ({ default: module.DevFeatureTests }))) : () => null;
const VisualSchedule = lazy(() => import('./components/VisualSchedule.tsx').then(module=>({default:module.VisualSchedule})));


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
  const [tutorialActive, setTutorialActive] = useState(false);
  const [tutorialRequest, setTutorialRequest] = useState<TutorialRequest | null>(null);
  const [dueWarning, setDueWarning] = useState<ProductivityStore["tasks"]>([]);
  const closeDueWarning = useCallback(() => setDueWarning([]), []);

  const [isLoading, setIsLoading] = useState(true);
  const [scheduleOpen,setScheduleOpen]=useState(false);
  const [productivity, dispatchProductivity] = useState<ProductivityStore>(() => loadProductivity());
  const setProductivity = useCallback((update: SetStateAction<ProductivityStore>) => {
    revision.current++;
    dispatchProductivity(update);
  }, []);
  const achievementError=useAchievements(state,productivity,isLoading,setProductivity,setState);
  useEffect(()=>{focusMode.enabled&&noteAchievementAction('focus-mode');},[focusMode.enabled]);
  useTaskDuty(state.mode,isLoading,setProductivity);
  useNotionSync(nativeNotion,productivity.notion,setProductivity);
  useCanvasSync(setProductivity);
  useCloudBackup();
  useSalahRuntime({state,store:productivity,loading:isLoading});
  const [clock, setClock] = useState(Date.now());
  const [pauseReasonOpen, setPauseReasonOpen] = useState(false);
  const [breakActivityOpen, setBreakActivityOpen] = useState(false);
  const renderedRevision = revision.current;
  const behaviorError = useBehaviorDay(() => ({ state, store: productivity, loading: isLoading || revision.current !== renderedRevision }), async (nextState, nextStore, cutoff) => {
    persistAccounting(nextStore, nextState);
    setProductivity(nextStore);
    setState(nextState);
    if (cutoff !== undefined) {
      persistSession({ ...rawSessionTotals(nextState), breakFraction: nextState.breakFraction,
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

  const handleFocusBoundary = useCallback((kind: "start" | "stop", timestamp: number, terminal?: string, sourceState = state) => {
    setProductivity((previous) => {
      const next = updateBehaviorDays(recordBehaviorBoundary(previous, sourceState, kind, timestamp, terminal), state, timestamp);
      saveProductivity(next);
      return next;
    });
  }, [state]);

  const handleSessionStarted = useCallback((started: TimerState, at: number) => {
    setProductivity(previous => {
      const next = checkInForSession(previous, started, at);
      persistAccounting(next, started);
      return next;
    });
  }, []);

  const handleTaskChange = useCallback((taskId: string | null) => {
    setProductivity((previous) => {
      const next = switchTask(previous, taskId, Date.now(), state.mode === "working", state);
      saveProductivity(next);
      return next;
    });
  }, [state]);

  const handleProductivityEvent = useCallback((type: ProductivityEventType, timestamp: number, metadata?: Record<string, string | number | null>) => {
    setProductivity((previous) => {
      const next = updateBehaviorDays(type === "wallet_empty" ? recordWalletEmpty(previous, state, timestamp) : appendProductivityEvent(previous, type, timestamp, metadata), state, timestamp);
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
      const next = { ...previous, timelineEvents: previous.timelineEvents.map((event, eventIndex) => eventIndex === actualIndex ? { ...event, metadata: { ...event.metadata, activity, reason:activity, ...(detail ? { labelDetail: detail, detail } : {}) } } : event) };
      saveProductivity(next);
      return next;
    });
    setBreakActivityOpen(false);
  }, []);

  useEffect(() => {
    if (!isLoading && state.mode === "working" && (productivity.openTaskStartedAt == null || productivity.economy?.open === null && !walletSandboxActive()) && state.workStartTime) {
      setProductivity((previous) => {
        const next = beginFocus(previous, state.workStartTime!, state);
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
      const reset = applyWalletReset(loadProductivity(), savedState, Date.now());
      persistAccounting(reset.store, reset.state);
      setProductivity(reset.store);
      setState(reset.state);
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
  const celebration = useTaskCelebration();
  usePersonalizationAppearance();

  const showNotification = useCallback(
    (message: string, type: "success" | "info" | "warning" = "info") => {
      setNotification({ message, type });
      type === "warning" && void presentEvent("warning", `warning:${Date.now()}:${message}`);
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
    persistSession({ ...rawSessionTotals(state), breakFraction: state.breakFraction,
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
    const exhausted = recordWalletEmpty(restEnded, state, now);
    if (isBreakEmpty(state, now)) void playTimerCue("empty", `${state.sessionId}:${state.runStartedAt ?? state.breakStartTime}:empty`);
    const completed = appendProductivityEvent(appendProductivityEvent(exhausted,
      "off_duty_started", now, { balanceAtEnd: ended.savedBreakMinutes }), "session_ended", now);
    saveProductivity(updateBehaviorDays(completed, ended, now));
    persistSession({ ...rawSessionTotals(ended), breakFraction: ended.breakFraction,
      sessionStartedAt: ended.sessionStartedAt, sessionId: ended.sessionId, endedAt: now, explicitSession: true, intent });
    setProductivity(loadProductivity());
    setState(ended);
    setDueWarning(dueAdvisory(completed, now));
    setHistoryVersion(value => value + 1);
  }, [state, productivity]);

  const clearWallet = useCallback(() => {
    const now = Date.now();
    if (!TimerActions.canResetWallet(now)) return;
    const cleared = TimerActions.clearBreakWallet(state, now).newState;
    const endedFocus = state.mode === "working" ? recordBehaviorBoundary(productivity, state, "stop", now, "day_boundary") : productivity;
    const clearedFocus = state.mode === "working" ? recordBehaviorBoundary(endedFocus, cleared, "start", now) : endedFocus;
    const endedBreak = state.mode === "breaking" ? appendProductivityEvent(clearedFocus, "break_ended", breakEndAt(state, now), { balanceAtEnd: breakBalanceAt(state, now) }) : clearedFocus;
    const restarted = state.mode === "breaking" ? appendProductivityEvent(endedBreak, "break_started", now, { balanceAtStart: 0, ratio: 1 / state.breakFraction, ...breakMetadata(cleared) }) : endedBreak;
    const next = renewRecovery(clearManualWallet(restarted),now,cleared);
    logEvent("session_reset", { totalWorkTime: cleared.totalWorkTime, totalBreakTime: cleared.totalBreakTime, activeMode: state.mode, breakFraction: state.breakFraction });
    saveProductivity(next);
    setProductivity(loadProductivity());
    setState(cleared);
    previousBalanceRef.current = 0;
    setConfirmWalletClear(false);
  }, [state, productivity]);

  const nativeBreakBalance = breakBalanceAt(state, clock);
  const walletBalance = useCallback((balance: number) => manualWalletBalance(projectRecovery(productivity,state,Date.now()), balance), [productivity,state]);
  const currentBreakBalance = manualWalletBalance(projectRecovery(productivity,state,clock),nativeBreakBalance);
  const recoveryForecast = useMemo(()=>recoveryOutlook(productivity,state,currentBreakBalance,clock),[productivity.economy,productivity.timelineEvents,productivity.sessionCorrections,state,currentBreakBalance,clock]);
  const runMinutes = useCallback((at: number) => state.mode==="working"?timerStats(state,at).workTime:runningMinutes(productivity, state, at), [productivity, state]);
  const coldTurkey = useWorkProtection(state, isLoading);
  const handleManualCommand = (command: ManualCommand) => {
    const at = Date.now();
    const current=correctionRuntime.current;
    if (current.store.manualEntries?.some(entry => entry.operationIds.includes(command.id))) return;
    if (command.action !== "delete" && command.data.kind === "wallet_reset" && !TimerActions.canResetWallet(at)) return;
    const result=applyTimeAdjustment(current.store,current.state,command,at),next=result.store,nextState=result.state;
    const balance = manualWalletBalance(next, breakBalanceAt(nextState,at));
    assertLocal(Number.isFinite(balance));
    const reopened = next;
    persistAccounting(reopened, nextState);
    previousBalanceRef.current = balance;
    correctionRuntime.current={store:reopened,state:nextState};
    setProductivity(reopened);
    if (nextState !== current.state) { setState(nextState); void saveState(nextState).then(result => assertLocal(result.success)); }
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
  const handleCompletionAccounting = (next: ProductivityStore, at: number) => {
    const base = state.mode === "breaking" ? settleSession(next, state, at) : { store: next, state };
    const reopened = state.mode === "breaking" ? reopenSession(base.store, base.state, at) : base.store;
    const before = manualWalletBalance(productivity, breakBalanceAt(state, at));
    const after = manualWalletBalance(reopened, breakBalanceAt(base.state, at));
    const recorded = before < 0 && after >= 0 ? appendProductivityEvent(reopened, "debt_repaid", at, { balanceMinutes: after, source: "performance_reward" }) : reopened;
    previousBalanceRef.current = after;
    persistAccounting(recorded, base.state); setProductivity(recorded); setState(base.state);
  };
  const handleLifetimeCorrection = (command: LifetimeCorrectionCommand) => {
    const at = Date.now();
    const current = correctionRuntime.current;
    const corrected = correctLifetimeWork(current.store, current.state, command, at);
    const first = Math.min(...(corrected.store.sessionCorrections ?? []).filter(entry => entry.correctionId === command.id).flatMap(entry => entry.slices.map(slice => slice.start)));
    const next = updateBehaviorDays(corrected.store, corrected.state, at, first);
    previousBalanceRef.current = manualWalletBalance(next, breakBalanceAt(corrected.state, at));
    persistAccounting(next, corrected.state);
    correctionRuntime.current = { state: corrected.state, store: next };
    setProductivity(next); setState(corrected.state); setHistoryVersion(value => value + 1);
  };
  const emptyHandled = useRef<string | null>(null);
  const restoredAt = useRef(Date.now());
  useEffect(() => {
    if (isLoading || state.mode !== "breaking" || state.breakStartTime === null) return;
    const limit = state.breakLimitAt ?? state.breakStartTime + Math.max(0, walletBalance(state.savedBreakMinutes)) * 60000;
    if (clock < limit) return;
    const id = `${state.sessionId}:${state.runStartedAt ?? state.breakStartTime}:empty`;
    if (emptyHandled.current === id) return;
    emptyHandled.current = id;
    const at = limit;
    const next = recordWalletEmpty(productivity, state, at);
    saveProductivity(next); setProductivity(next);
    if (at > restoredAt.current) void playTimerCue("empty", id);
  }, [state, productivity, clock, isLoading, walletBalance]);

  const [debtNotice, setDebtNotice] = useState<number | null>(null);
  const closeDebtNotice = useCallback(() => setDebtNotice(null), []);
  const showHeader = tutorialActive || focusMode.isVisible("header");
  const previousBalanceRef = useRef<number | null>(null);
  const previousProjectionRef = useRef({ state, at: clock });
  const handleDevWalletChange = ({ state: nextState, store }: DevWalletChange) => {
    assertLocal(devWalletBuild() && coldTurkey.devControl.canEnableReal && !coldTurkey.devControl.realEnabled && ["idle", "off_duty"].includes(state.mode));
    previousBalanceRef.current = manualWalletBalance(store, nextState.savedBreakMinutes);
    previousProjectionRef.current = { state: nextState, at: Date.now() };
    emptyHandled.current = null;
    setProductivity(store); setState(nextState); setClock(Date.now());
    setHistoryVersion(value => value + 1);
  };
  useEffect(() => {
    const previous = previousBalanceRef.current;
    if (previous != null && ((previous < 0 && currentBreakBalance >= 0) || (previous >= 0 && currentBreakBalance < 0))) {
      const projection = previousProjectionRef.current;
      const payoff=projectRecovery(productivity,state,clock).economy?.recovery?.claims.flatMap(row=>row.parts).find(part=>part.to>=projection.at&&part.to<=clock&&part.walletBefore<0&&part.walletAfter>=-1e-9);
      const crossingTime = currentBreakBalance < 0 && projection.state.mode === "breaking" ? Math.max(breakZeroAt(projection.state), breakGraceEndAt(projection.state)) :
        payoff===undefined?projection.at + Math.abs(previous) / projection.state.breakFraction * 60000:payoff.to;
      previous >= 0 && currentBreakBalance < 0 && state.mode === "breaking" && setDebtNotice(clock);
      const type = currentBreakBalance < 0 ? "debt_began" : "debt_repaid";
      setProductivity((store) => {
        const next = appendProductivityEvent(store, type, crossingTime, { balanceMinutes: 0 - walletBalance(0), ratio: state.breakFraction ? 1 / state.breakFraction : null });
        saveProductivity(next);
        return next;
      });
    }
    currentBreakBalance >= 0 && setDebtNotice(null);
    previousBalanceRef.current = isLoading ? null : currentBreakBalance;
    previousProjectionRef.current = { state, at: Math.max(clock, state.workStartTime ?? state.breakStartTime ?? clock) };
  }, [currentBreakBalance, isLoading, state, clock]);

  if (isLoading) {
    return (
      <Container size="md" className="text-center">
        <div className="mb-8" data-layout-id={layoutEditingBuild ? "app-div-14fd26" : undefined}>
          <h1 className="mb-2 text-4xl font-bold text-gray-800" data-layout-id={layoutEditingBuild ? "app-j-e-q-q-i-422d67" : undefined}>J.E.Q.Q.I.</h1>
          <p className="text-gray-600" data-layout-id={layoutEditingBuild ? "app-loading-b9780b" : undefined}>Loading...</p>
        </div>
      </Container>
    );
  }

  return (
    <><Container size="lg" className={`main-screen ${focusMode.enabled&&!tutorialActive?"focus-screen":""}`}>
      {!focusMode.enabled&&<Suspense fallback={null}><DevLayout /></Suspense>}
      {/* TODO: human review of the Latin diagnostic copy. */}
      {behaviorError !== null && <p role="alert" className="main-error text-sm text-red-600" data-layout-id={layoutEditingBuild ? "app-main-error-239b86" : undefined}>Behavior Day or system idle update failed: {behaviorError}</p>}
      <div className="main-header text-center" data-layout-id={layoutEditingBuild ? "app-main-header-5eaa1a" : undefined}>
          <div className="header-controls flex flex-wrap justify-end items-center gap-2" data-layout-id={layoutEditingBuild ? "app-header-controls-fc41c5" : undefined}>{showHeader && <><HelpText onActiveChange={setTutorialActive} request={tutorialRequest} /><AccountControl authUser={authUser} /><SettingsLink /></>}</div>
          {showHeader && <div className="header-brand" data-layout-id={layoutEditingBuild ? "app-header-brand-c0bd43" : undefined}><button className="header-action view-schedule-button" type="button" aria-label="View Schedule" onClick={()=>setScheduleOpen(true)} data-layout-id={layoutEditingBuild?'view-schedule-control':undefined}>View Schedule →</button><BrandLogo /><div className="brand-wordmark" data-layout-id={layoutEditingBuild ? "app-brand-wordmark-06657e" : undefined}>
          <h1 className="mb-0 text-4xl font-bold text-gray-800" data-layout-id={layoutEditingBuild ? "app-j-e-q-q-i-fac87e" : undefined}>J.E.Q.Q.I.</h1>
          <p className="text-[0.6rem] text-gray-500" data-layout-id={layoutEditingBuild ? "app-just-efficient-q-ffc25d" : undefined}>Just Efficient Quiet Quality Intervals</p>
          </div></div>}
          {showHeader && <SalahBar/>}
          {showHeader && <div className="header-extras" data-layout-id={layoutEditingBuild ? "app-header-extras-edd702" : undefined}>

          <ScheduledActivityPause state={state} store={productivity} loading={isLoading} setState={setState} setStore={setProductivity}/><AchievementToast store={productivity} setStore={setProductivity} protectedState={focusMode.enabled||state.scheduledPause!==undefined}/>{achievementError&&<p data-layout-id={layoutEditingBuild ? "index-p-ef7d3199" : undefined} role="alert">{achievementError}</p>}<CheckInControl store={productivity} setStore={setProductivity} now={clock} />
          <HeaderCalendar weekStart={weekStartsOn(productivity)}/>
          </div>}
      <div className="main-focus-control" data-layout-parent-id={layoutEditingBuild ? "app-main-header-5eaa1a" : undefined} data-layout-id={layoutEditingBuild ? "app-main-focus-contr-08b357" : undefined}>
        <span data-layout-id={layoutEditingBuild ? "index-span-9a978f94" : undefined} className="focus-indicator">Focus Mode</span>
        <button
          type="button"
          onClick={focusMode.toggle}
          aria-pressed={focusMode.enabled}
          className="header-action text-xs text-gray-500"
          title={focusMode.enabled ? "Focus mode ON — click to show all sections" : "Focus mode OFF — click to hide sections"}
         data-layout-id={layoutEditingBuild ? "app-header-action-0145ee" : undefined}>
          {focusMode.enabled ? "Exit Focus" : "Focus"}
        </button>
      </div>

        </div>
      <NotificationLane>{dueWarning.length > 0 && <OffDutyAdvisory tasks={dueWarning} onClose={closeDueWarning} />}{celebration.event && (celebration.event.kind === "allTasksComplete" ? <TaskCelebration summary={celebration.event.summary} presentation={celebration.event} onClose={celebration.close} /> : <PresentationToast summary={celebration.event.summary} presentation={celebration.event} onClose={celebration.close} />)}{notification && (
        <Notification
          key={`${notification.type}:${notification.message}`}
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}</NotificationLane>
      <div className="main-layout" data-focus-mode={focusMode.enabled && !tutorialActive} data-active-task={(!focusMode.enabled || tutorialActive) && productivity.tasks.some(task => task.id === productivity.activeTaskId)} data-layout-id={layoutEditingBuild ? "app-main-layout-064cd7" : undefined}>
      <NotificationLane className="debt-notification-lane">{debtNotice !== null && currentBreakBalance < 0 && <DebtEntryNotice key={debtNotice} onClose={closeDebtNotice} />}</NotificationLane>
      <div className="working-column" data-layout-id={layoutEditingBuild ? "app-working-column-5ac7ce" : undefined}>
      <FocusSessionHeading store={productivity} state={state} now={clock} visible={focusMode.isVisible}/>
      <TimerContainer
        focus={focusMode.enabled&&!tutorialActive}
        focusWallet={focusMode.isVisible("wallet")}
        focusReset={focusMode.isVisible("resetSession")}
        state={state}
        walletBalance={walletBalance}
        runMinutes={runMinutes}
        setState={setState}
        showNotification={showNotification}
        onFocusBoundary={handleFocusBoundary}
        onProductivityEvent={handleProductivityEvent}
        onSessionStarted={handleSessionStarted}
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
        walletControls={<div className="reset-session-control text-center space-y-2" data-layout-id={layoutEditingBuild ? "app-reset-session-co-481675" : undefined}><DebtForecast balance={currentBreakBalance} fraction={state.breakFraction} focusedMinutes={recoveryForecast.focusedMinutes} recovery={recoveryForecast.enabled} />
        {(onboarding.isTipVisible("seen_reset_session") || focusMode.isVisible("resetSession")) && (
          <>
            <div className="wallet-reset-row" data-layout-id={layoutEditingBuild ? "app-wallet-reset-row-fb6234" : undefined}><button type="button" className="wallet-clear-button" aria-label="Clear Break Wallet" title="Clear Break Wallet" disabled={!TimerActions.canResetWallet(clock)} onClick={() => setConfirmWalletClear(true)} data-layout-id={layoutEditingBuild ? "app-clear-break-wall-aba626" : undefined}>
              Clear
            </button>
            <WalletResetHelp store={productivity} /></div>
            {/* TODO: human review of the wallet clear confirmation. */}
            {confirmWalletClear && <div className="wallet-clear-confirmation" data-layout-id={layoutEditingBuild ? "app-wallet-clear-con-6c7363" : undefined}><Button type="button" onClick={clearWallet} variant="danger" size="sm" layoutId={layoutEditingBuild ? "app-confirm-ba330e" : undefined}>Confirm</Button><Button type="button" onClick={() => setConfirmWalletClear(false)} variant="secondary" size="sm" layoutId={layoutEditingBuild ? "app-cancel-cd15c8" : undefined}>Cancel</Button></div>}
            {onboarding.isTipVisible("seen_reset_session") && (
              <div className="mt-2" data-layout-id={layoutEditingBuild ? "app-div-09954d" : undefined}>
                <OnboardingTip onDismiss={() => onboarding.dismissTip("seen_reset_session")}>
                  <p data-layout-id={layoutEditingBuild ? "app-use-to-clear-you-c4e80f" : undefined}>Use <strong data-layout-id={layoutEditingBuild ? "app-clear-break-wall-afc16a" : undefined}>Clear Break Wallet</strong> to clear your break balance.</p>
                </OnboardingTip>
              </div>
            )}
          </>
        )}
      </div>}
      />
      {devWalletBuild() && <Suspense fallback={null}><DevWalletTest features={<Suspense fallback={null}><DevFeatureTests onTutorial={setTutorialRequest} /></Suspense>} state={state} store={productivity} mock={coldTurkey.devControl.canEnableReal && !coldTurkey.devControl.realEnabled} onChange={handleDevWalletChange} /></Suspense>}
      <fieldset data-layout-id={layoutEditingBuild ? "index-fieldset-bfd9f1ec" : undefined} className="scheduled-timer-controls" disabled={state.scheduledPause!==undefined} data-layout-transparent={layoutEditingBuild?true:undefined}>{(tutorialActive || focusMode.isVisible("breakFraction")) && <BreakFractionSettings currentBreakFraction={state.breakFraction} onBreakFractionChange={handleBreakFractionChange} />}
      {(tutorialActive || focusMode.isVisible("stats")) && <HeadlineStats state={state} store={productivity} history={history} now={Date.now()} onboarding={onboarding}
        lifetimeActions={<LifetimeWorkCorrection store={productivity} timerState={state} now={clock} onApply={handleLifetimeCorrection} />}
        sessionActions={<ManualAccounting store={productivity} timerState={state} now={clock} onApply={handleManualCommand} onCorrect={handleCorrection} />}
      />}</fieldset>
      </div>
      <div className="context-column" data-layout-id={layoutEditingBuild ? "app-context-column-01b620" : undefined}>
        <fieldset data-layout-id={layoutEditingBuild ? "index-fieldset-5fa1a50c" : undefined} className="scheduled-timer-controls" disabled={state.scheduledPause!==undefined} data-layout-transparent={layoutEditingBuild?true:undefined}><ProductivityHub
          store={productivity}
          setStore={setProductivity}
          timerState={state}
          breakBalance={currentBreakBalance}
          historyVersion={historyVersion}
          onCompletionAccounting={handleCompletionAccounting}
          onAllTasksCompleted={(message, eventId) => { setNotification(null); celebration.show(message, eventId); }}
        /></fieldset>
      </div>
      </div>
    </Container>{scheduleOpen&&<Suspense fallback={<div data-layout-id={layoutEditingBuild ? "index-div-e81dee61" : undefined} role="status" className="schedule-opening">Opening schedule…</div>}><VisualSchedule onClose={()=>setScheduleOpen(false)}/></Suspense>}</>
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}
const root = createRoot(rootElement);
root.render(<AppErrorBoundary><SalahGate><App /></SalahGate></AppErrorBoundary>);


