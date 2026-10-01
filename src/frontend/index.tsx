/** @jsxImportSource react */

import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { TimerState } from "../shared/types.ts";
import { BreakFractionSettings } from "./components/BreakFractionSettings.tsx";
import { OnboardingTip } from "./components/OnboardingTip.tsx";
import { Button } from "./components/Button.tsx";
import { Footer } from "./components/Footer.tsx";
import { HelpText } from "./components/HelpText.tsx";
import { Notification } from "./components/Notification.tsx";
import { TimerContainer } from "./components/TimerContainer.tsx";
import { HistoryView } from "./components/HistoryView.tsx";
import { Container } from "./components/ui/index.ts";
import * as TimerActions from "./utils/timer-actions.ts";
import { archiveSession } from "./utils/history-api.ts";
import { useOnboarding } from "./hooks/useOnboarding.ts";
import { useFocusMode } from "./hooks/useFocusMode.ts";
import { addPassphrase, getOwnerToken, getSessionIntent } from "./utils/passphrase.ts";
import { logEvent, initEventFlushing } from "./utils/event-log.ts";
import { loadState, saveState, debouncedSaveState } from "./utils/state-persistence.ts";
import { useStateSync } from "./hooks/useStateSync.ts";
import { ConflictDialog } from "./components/ConflictDialog.tsx";
import { isUserIdValidForToday } from "./utils/user-id.ts";
import { getAuthUser, linkAccount } from "./utils/auth.ts";
import { getPreferences } from "./utils/settings-api.ts";
import { setBeeminderToken, setBeeminderIntentGoals, setBeeminderMinutesPerUnit, setTogglApiToken, setTogglWorkspaceId } from "./utils/passphrase.ts";
import { ProductivityHub } from "./components/ProductivityHub.tsx";
import { appendProductivityEvent, beginFocus, commitFocus, loadProductivity, saveProductivity, switchTask, type ProductivityStore } from "./utils/productivity.ts";

function FocusModeStatus({ store, timerState, breakBalance, now }: { store: ProductivityStore; timerState: TimerState; breakBalance: number; now: number }) {
  const activeTask = store.tasks.find((task) => task.id === store.activeTaskId);
  const checkpoints = store.checkpointMinutes;
  const elapsed = store.openTaskStartedAt == null ? 0 : (now - store.openTaskStartedAt) / 60000;
  const nextCheckpoint = checkpoints.find((checkpoint) => checkpoint > elapsed);
  return <div className="focus-mode-status" aria-live="polite"><div><strong>{activeTask?.title ?? "No task"}</strong> Â· {timerState.mode}</div><div>Break balance: {formatMinutesForFocusMode(breakBalance)}</div><div>{nextCheckpoint ? `Next checkpoint: ${nextCheckpoint}m` : "No checkpoint pending"}</div></div>;
}

function formatMinutesForFocusMode(minutes: number): string {
  const absolute = Math.abs(Math.round(minutes));
  const sign = minutes < 0 ? "-" : "+";
  return `${sign}${absolute}m`;
}

function PauseReasonPrompt({ onSelect }: { onSelect: (reason: string, reasonDetail?: string) => void }) {
  const reasons = ["Food", "Bathroom", "Ibadah", "Gym", "School", "Interruption", "Needed to step away", "Other", "Skip"];
  const [customDetail, setCustomDetail] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const handleSelect = (reason: string) => {
    if (reason === "Other") {
      setShowCustom(true);
      return;
    }
    setShowCustom(false);
    setCustomDetail("");
    onSelect(reason);
  };

  return <div className="pause-reason-prompt" role="dialog" aria-label="Optional Away reason"><span>Why are you Away? (optional)</span>{reasons.map((reason) => <button key={reason} type="button" onClick={() => handleSelect(reason)}>{reason}</button>)}{showCustom && <input value={customDetail} onChange={(event) => setCustomDetail(event.target.value)} placeholder="Details" onKeyDown={(event) => { if (event.key === "Enter") { onSelect("Other", customDetail.trim()); setShowCustom(false); setCustomDetail(""); } }} />}{showCustom && <button type="button" onClick={() => { onSelect("Other", customDetail.trim()); setShowCustom(false); setCustomDetail(""); }}>Save</button>}</div>;
}

function BreakActivityPrompt({ onSelect }: { onSelect: (activity: string, labelDetail?: string) => void }) {
  const activities = ["Leisure", "Food", "Gym", "Other", "Skip"];
  const [customDetail, setCustomDetail] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const handleSelect = (activity: string) => {
    if (activity === "Other") {
      setShowCustom(true);
      return;
    }
    setShowCustom(false);
    setCustomDetail("");
    onSelect(activity);
  };

  return <div className="pause-reason-prompt" role="dialog" aria-label="Optional Break activity"><span>Break activity (optional)</span>{activities.map((activity) => <button key={activity} type="button" onClick={() => handleSelect(activity)}>{activity}</button>)}{showCustom && <input value={customDetail} onChange={(event) => setCustomDetail(event.target.value)} placeholder="Details" onKeyDown={(event) => { if (event.key === "Enter") { onSelect("Other", customDetail.trim()); setShowCustom(false); setCustomDetail(""); } }} />}{showCustom && <button type="button" onClick={() => { onSelect("Other", customDetail.trim()); setShowCustom(false); setCustomDetail(""); }}>Save</button>}</div>;
}

function App() {
  const [state, setState] = useState<TimerState>(() => {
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
  });

  const [authUser] = useState(() => getAuthUser());
  const onboarding = useOnboarding();
  const focusMode = useFocusMode();

  const [isLoading, setIsLoading] = useState(true);
  const [productivity, setProductivity] = useState<ProductivityStore>(() => loadProductivity());
  const [clock, setClock] = useState(Date.now());
  const [pauseReasonOpen, setPauseReasonOpen] = useState(false);
  const [breakActivityOpen, setBreakActivityOpen] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
    const applyTheme = () => {
      const dark = productivity.appearance === "dark" || (productivity.appearance === "system" && prefersDark);
      document.documentElement.classList.toggle("thirdtimer-dark", dark);
    };
    applyTheme();
    saveProductivity(productivity);
  }, [productivity]);

  const handleFocusBoundary = useCallback((kind: "start" | "stop", timestamp: number) => {
    setProductivity((previous) => {
      const withFocus = kind === "start" ? beginFocus(previous, timestamp) : commitFocus(previous, timestamp);
      const next = appendProductivityEvent(withFocus, kind === "start" ? "focus_started" : "focus_stopped", timestamp);
      saveProductivity(next);
      return next;
    });
  }, []);

  const handleTaskChange = useCallback((taskId: string | null) => {
    setProductivity((previous) => {
      const next = switchTask(previous, taskId, Date.now(), state.mode === "working");
      const recorded = appendProductivityEvent(next, "task_changed", Date.now(), { oldTaskId: previous.activeTaskId, newTaskId: taskId });
      saveProductivity(recorded);
      return recorded;
    });
  }, [state.mode]);

  const handleProductivityEvent = useCallback((type: "break_started" | "break_ended" | "pause_started" | "resume_started" | "away_started" | "off_duty_started" | "active_period_started", timestamp: number, metadata?: Record<string, string | number | null>) => {
    setProductivity((previous) => {
      const next = appendProductivityEvent(previous, type, timestamp, metadata);
      saveProductivity(next);
      return next;
    });
    if (type === "away_started" || type === "pause_started") {
      setPauseReasonOpen(true);
    }
    if (type === "break_started") setBreakActivityOpen(true);
  }, []);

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

  // Multi-device sync for authenticated users
  const { conflictState, resolveConflict } = useStateSync({
    authUser,
    state,
    setState,
    isLoading,
  });

  // Auto-link ownerToken when authenticated
  useEffect(() => {
    if (!authUser) return;
    const ownerToken = getOwnerToken();
    const linkedKey = `studiokare_linked_${authUser.id}_${ownerToken}`;
    if (!localStorage.getItem(linkedKey)) {
      linkAccount(ownerToken).then((ok) => {
        if (ok) localStorage.setItem(linkedKey, "1");
      });
    }
  }, [authUser]);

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

  // Hydrate group memberships from server for authenticated users
  useEffect(() => {
    if (!authUser) return;
    fetch("/api/me/groups")
      .then((r) => r.json())
      .then((data) => {
        const groups: string[] = data.groups ?? [];
        for (const g of groups) {
          addPassphrase(g);
        }
      })
      .catch(() => {}); // non-fatal
  }, [authUser]);

  // Load state on app initialization, archive stale sessions from previous days
  useEffect(() => {
    const initializeState = async () => {
      try {
        // Check for day rollover: if stored user_id is from a previous day,
        // archive that stale session before the new user_id is generated
        const storedUserId = localStorage.getItem("timer_user_id");
        if (storedUserId && !isUserIdValidForToday(storedUserId)) {
          // Load the stale state using the old user_id directly
          try {
            const resp = await fetch(`/api/state/${storedUserId}`);
            if (resp.ok) {
              const staleState = await resp.json();
              if (staleState && (staleState.totalWorkTime > 0 || staleState.mode === "working")) {
                // Intent from localStorage is the best we have for day-rollover
                const intent = getSessionIntent();
                // Include in-progress work/break so we don't lose the last block
                let workTime = staleState.totalWorkTime;
                let breakTime = staleState.totalBreakTime;
                const now = Date.now();
                if (staleState.mode === "working" && staleState.workStartTime) {
                  workTime += (now - staleState.workStartTime) / 1000 / 60;
                }
                if (staleState.mode === "breaking" && staleState.breakStartTime) {
                  breakTime += Math.min(
                    (now - staleState.breakStartTime) / 1000 / 60,
                    staleState.savedBreakMinutes,
                  );
                }
                await archiveSession({
                  intent,
                  workTime,
                  breakTime,
                  breakFraction: staleState.breakFraction,
                  sessionStartedAt: staleState.sessionStartedAt ?? null,
                });
              }
            }
          } catch {
            // Non-critical: skip archival if fetch fails
          }
          // Clear the stale user_id so getUserId() generates a fresh one
          localStorage.removeItem("timer_user_id");
        }

        const savedState = await loadState();

        // If authenticated but no auth state exists yet, adopt today's anonymous session
        if (authUser && !savedState) {
          const anonUserId = localStorage.getItem("timer_user_id");
          if (anonUserId) {
            // anonUserId is always today's here â€” stale ones were removed above
            try {
              const anonResp = await fetch(`/api/state/${anonUserId}`);
              if (anonResp.ok) {
                const anonState: TimerState | null = await anonResp.json();
                if (anonState && (anonState.totalWorkTime > 0 || anonState.mode === "working" || anonState.mode === "breaking")) {
                  await saveState(anonState);
                  localStorage.removeItem("timer_user_id");
                  setState(anonState);
                  return;
                }
              }
            } catch {
              // Non-critical: skip adoption if fetch fails
            }
          }
        }

        if (savedState) {
          setState(savedState);
        }
      } catch (error) {
        console.warn("Failed to load initial state:", error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeState();
  }, []);

  // Save state whenever it changes (anonymous users only â€” auth users use useStateSync)
  useEffect(() => {
    if (!isLoading && !authUser) {
      debouncedSaveState(state);
    }
  }, [state, isLoading, authUser]);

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

  const [showHistory, setShowHistory] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);

  const resetSession = useCallback(async () => {
    // Capture intent from localStorage BEFORE resetting anything
    const intent = getSessionIntent();

    // Calculate final work/break including any in-progress segment
    let finalWorkTime = state.totalWorkTime;
    let finalBreakTime = state.totalBreakTime;
    const now = Date.now();
    handleFocusBoundary("stop", now);
    if (state.mode === "working" && state.workStartTime) {
      finalWorkTime += (now - state.workStartTime) / 1000 / 60;
    }
    if (state.mode === "breaking" && state.breakStartTime) {
      const breakDuration = (now - state.breakStartTime) / 1000 / 60;
      finalBreakTime += breakDuration;
    }

    logEvent("session_reset", { totalWorkTime: finalWorkTime, totalBreakTime: finalBreakTime });

    if (finalWorkTime > 0) {
      const ok = await archiveSession({
        intent,
        workTime: finalWorkTime,
        breakTime: finalBreakTime,
        breakFraction: state.breakFraction,
        sessionStartedAt: state.sessionStartedAt,
      });
      if (ok) {
        setHistoryVersion((v) => v + 1);
      }
    }

    const result = TimerActions.resetSession(state);
    setState(result.newState);
    if (result.notification) {
      showNotification(result.notification.message, result.notification.type);
    }
  }, [state, showNotification, handleFocusBoundary]);

  const currentBreakBalance = state.mode === "working" && state.workStartTime
    ? state.savedBreakMinutes + (clock - state.workStartTime) / 60000 * state.breakFraction
    : state.mode === "breaking" && state.breakStartTime
    ? state.savedBreakMinutes - (clock - state.breakStartTime) / 60000
    : state.savedBreakMinutes;

  const previousBalanceRef = useRef<number | null>(null);
  useEffect(() => {
    const previous = previousBalanceRef.current;
    if (previous != null && ((previous < 0 && currentBreakBalance >= 0) || (previous >= 0 && currentBreakBalance < 0))) {
      const crossingFraction = Math.abs(previous) / Math.abs(currentBreakBalance - previous);
      const crossingTime = Date.now() - Math.min(1, Math.max(0, crossingFraction)) * 1000;
      const type = currentBreakBalance < 0 ? "debt_began" : "debt_repaid";
      setProductivity((store) => {
        const next = appendProductivityEvent(store, type, crossingTime, { balanceMinutes: currentBreakBalance, ratio: state.breakFraction ? 1 / state.breakFraction : null });
        saveProductivity(next);
        return next;
      });
    }
    previousBalanceRef.current = currentBreakBalance;
  }, [currentBreakBalance]);

  const handleBreakFractionChange = useCallback((fraction: number) => {
    setState((prev) => {
      logEvent("break_fraction_changed", { oldValue: prev.breakFraction, newValue: fraction });
      return {
        ...prev,
        breakFraction: fraction,
      };
    });
  }, []);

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
    <Container size="md">
      {conflictState && (
        <ConflictDialog
          localState={state}
          remoteState={conflictState}
          onResolve={resolveConflict}
        />
      )}
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}
      {focusMode.isVisible("header") && (
        <div className="mb-8 text-center">
          <div className="flex justify-end gap-2 mb-3"><a href="/settings.html" className="text-sm text-gray-500 underline">Settings</a>{authUser ? <span className="text-sm text-gray-500">Account</span> : <span className="text-sm text-gray-500">Login</span>}</div>
          <h1 className="mb-0 text-4xl font-bold text-gray-800">J.E.Q.Q.I.</h1>
          <p className="text-[0.6rem] text-gray-500">Jeqqi's Efficient Quiet Quality Intervals</p>
          <p className="text-gray-600">A Third Time Timer</p>
        </div>
      )}
      <div className="flex justify-end mb-2">
        <button
          type="button"
          onClick={focusMode.toggle}
          className={`text-xs px-2 py-1 rounded border transition-colors ${
            focusMode.enabled
              ? "bg-blue-100 border-blue-300 text-blue-700"
              : "bg-gray-100 border-gray-300 text-gray-500"
          }`}
          title={focusMode.enabled ? "Focus mode ON â€” click to show all sections" : "Focus mode OFF â€” click to hide sections"}
        >
          {focusMode.enabled ? "Focus ON" : "Focus"}
        </button>
      </div>
      <TimerContainer
        state={state}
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
        onTaskChange={handleTaskChange}
        onboarding={onboarding}
        isVisible={focusMode.isVisible}
      />
      {focusMode.enabled ? (
        <FocusModeStatus store={productivity} timerState={state} breakBalance={currentBreakBalance} now={clock} />
      ) : (
        <ProductivityHub
          store={productivity}
          setStore={setProductivity}
          timerState={state}
          breakBalance={currentBreakBalance}
        />
      )}
      {(onboarding.isTipVisible("seen_break_fraction") || focusMode.isVisible("breakFraction")) && onboarding.has("started_timer") && (state.mode !== "idle" || state.totalWorkTime > 0) && (
        <>
          <BreakFractionSettings
            currentBreakFraction={state.breakFraction}
            onBreakFractionChange={handleBreakFractionChange}
          />
          {onboarding.isTipVisible("seen_break_fraction") && (
            <div className="mb-4">
              <OnboardingTip onDismiss={() => { onboarding.dismissTip("seen_break_fraction"); onboarding.complete("seen_reset_session"); }}>
                <p>The <strong>break fraction</strong> controls how much break you earn per work time â€” e.g. 1/3 means 20 minutes of work earns ~7 minutes of break.</p>
              </OnboardingTip>
            </div>
          )}
        </>
      )}
      <div className="text-center space-y-2">
        {(onboarding.isTipVisible("seen_reset_session") || focusMode.isVisible("resetSession")) && (state.mode !== "idle" || state.totalWorkTime > 0) && (
          <>
            <Button type="button" onClick={resetSession} variant="danger" size="md">
              Reset Session
            </Button>
            {onboarding.isTipVisible("seen_reset_session") && (
              <div className="mt-2">
                <OnboardingTip onDismiss={() => onboarding.dismissTip("seen_reset_session")}>
                  <p>Use <strong>Reset Session</strong> to end your current session and start fresh. Your session will be saved to history.</p>
                </OnboardingTip>
              </div>
            )}
          </>
        )}
        {focusMode.isVisible("history") && (
          <div>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="text-sm text-gray-500 hover:text-gray-700 underline"
            >
              {showHistory ? "Hide History" : "View History"}
            </button>
          </div>
        )}
      </div>
      {focusMode.isVisible("history") && showHistory && <HistoryView refreshKey={historyVersion} />}
      {focusMode.isVisible("helpText") && <HelpText />}
      {focusMode.isVisible("footer") && <Footer timerState={state} authUser={authUser} showNotification={showNotification} />}
    </Container>
  );
}

initEventFlushing();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}
const root = createRoot(rootElement);
root.render(<App />);


