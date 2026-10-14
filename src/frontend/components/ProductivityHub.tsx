import { weekStartsOn } from "../utils/calendar.ts";
import {SubtaskRow} from "./SubtaskRow.tsx";
import {renameSubtask} from "../utils/subtasks.ts";
import { TaskElapsed } from "./TaskElapsed.tsx";
import { CARRYOVER_PRESETS, RESET_PRESETS } from "../utils/wallet-reset.ts";
import { captureTaskCompletion, taskTurnaround } from "../utils/task-elapsed.ts";
import { PERIODS, periodGroups, type TaskPeriod } from "../utils/task-periods.ts";
import "./task-workflow.css";
/** @jsxImportSource react */

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { TaskCategory, ExpectedEffort, TaskRecord, TimerState } from "../../shared/types.ts";
import { formatMinutes, formatTaskDate, formatTaskTime } from "../../shared/utils.ts";
import { buildAnalyticsSummary } from "../utils/analytics-engine.ts";
import { DataAnalysisPanel } from "./DataAnalysisReport.tsx";
import { taskSchedule, type TaskSchedule } from "../utils/task-schedule.ts";
import { Card, CardHeader } from "./Card.tsx";
import { Button } from "./Button.tsx";
import { Input } from "./ui/index.ts";
import { HistoryView } from "./HistoryView.tsx";
import { presentEvent } from "../utils/presentation-events.ts";
import { AnalyticsDetails } from "./AnalyticsDetails.tsx";
import { InfoHelp } from "./WalletResetHelp.tsx";
import { BehaviorScorePanel } from "./BehaviorScorePanel.tsx";
import { ManualHistory } from "./ManualAccounting.tsx";
import {
  actionableTasks,
  completionFeedback,
  formatDuration,
  appendProductivityEvent,
  actualFocusMinutes,
  createTask,
  commitFocus,
  focusSegmentsWithOpen,
  focusSegmentsInRange,
  parseDurationInput,
  TASK_CATEGORIES,
  saveProductivity,
  switchTask,
  type ProductivityStore,
} from "../utils/productivity.ts";

import { prepareBreakHistory, summarizeBreakHistory } from "../utils/break-analytics.ts";
import { BreakAnalyticsPanel } from "./BreakAnalyticsPanel.tsx";
import { manualTotals, manualWork } from "../utils/manual-accounting.ts";
import { SchoolYoutubeAccess, SchoolTaskYoutube } from "./SchoolYoutubeAccess.tsx";
import type { SchoolYoutubeRuntime } from "../hooks/useSchoolYoutube.ts";
import { DEFAULT_SCHOOL, schoolTaskPatch } from "../utils/school-youtube.ts";
import { effortLabel } from "../utils/task-effort.ts";
import { ExpectedEffortSelector } from "./ExpectedEffortSelector.tsx";
import { TaskBrowserControls } from "./TaskBrowserControls.tsx";
import { RewardAnalytics, RewardHistory, rewardToastSummary } from "./RewardSummary.tsx";
import { LifetimeCorrectionHistory } from "./LifetimeWorkCorrection.tsx";
import { grantReward } from "../utils/rewards.ts";
import { breakBalanceAt } from "../utils/behavior-session.ts";
import { manualWalletBalance } from "../utils/manual-accounting.ts";
import { hourLabel } from "../utils/hour-label.ts";
import { loadBrowser, saveBrowser, queryTasks, type BrowserPreferences } from "../utils/task-browser.ts";

interface ProductivityHubProps {
  store: ProductivityStore;
  setStore: React.Dispatch<React.SetStateAction<ProductivityStore>>;
  timerState: TimerState;
  breakBalance: number;
  historyVersion?: number;
  schoolYoutube?: SchoolYoutubeRuntime;
  showSchoolPanel?: boolean;
  onAllTasksCompleted?: (message: string, eventId: string) => void;
  onCompletionAccounting?: (store: ProductivityStore, at: number) => void;
}

type View = "tasks" | "dashboard" | "history" | "taskHistory" | "timeline";
type Range = "today" | "7d" | "30d" | "month" | "year" | "all";

function dayKey(value: string | number | Date): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatEta(timestamp: number | null): string {
  if (timestamp == null) return "Set an estimate to calculate";
  return new Date(timestamp).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function rangeStart(range: Range, now = new Date()): number | null {
  const start = new Date(now);
  if (range === "today") start.setHours(0, 0, 0, 0);
  if (range === "7d") start.setDate(start.getDate() - 6), start.setHours(0, 0, 0, 0);
  if (range === "30d") start.setDate(start.getDate() - 29), start.setHours(0, 0, 0, 0);
  if (range === "month") start.setDate(1), start.setHours(0, 0, 0, 0);
  if (range === "year") start.setMonth(0, 1), start.setHours(0, 0, 0, 0);
  return range === "all" ? null : start.getTime();
}

function durationText(minutes: number): string {
  return formatDuration(minutes);
}

function completionSummary(store: ProductivityStore, at: number): string {
  const count = store.tasks.filter(item => item.status === "completed" && item.completedAt !== null && dayKey(item.completedAt) === dayKey(at)).length + 1;
  const focused = formatDuration(buildAnalyticsSummary(store, rangeStart("today", new Date(at)), at).focus.totalMinutes)
    .replace(/ h\b/g, "h").replace(/ min\b/g, "m").replace(/ sec\b/g, "s");
  return `${count} ${count === 1 ? "task" : "tasks"} · ${focused} focused`;
}

function updateStore(setStore: ProductivityHubProps["setStore"], update: (store: ProductivityStore) => ProductivityStore): void {
  setStore((previous) => {
    const next = update(previous);
    saveProductivity(next);
    return next;
  });
}

export function ProductivityHub({ store, setStore, timerState, breakBalance, historyVersion = 0, schoolYoutube, showSchoolPanel = true, onAllTasksCompleted, onCompletionAccounting }: ProductivityHubProps) {
  const [view, setView] = useState<View>("tasks");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (timerState.mode !== "working" || store.openTaskStartedAt == null) return;
    const elapsedMinutes = (now - store.openTaskStartedAt) / 60000;
    const checkpoints = store.checkpointMinutes;
    const missing = checkpoints.filter((checkpoint) => !store.timelineEvents.some((event) => event.type === "checkpoint_reached" && event.metadata?.checkpointMinutes === checkpoint && event.metadata?.focusStartedAt === store.openTaskStartedAt));
    if (missing.length === 0) return;
    const reached = missing.filter((checkpoint) => elapsedMinutes >= checkpoint);
    if (reached.length === 0) return;
    updateStore(setStore, (previous) => reached.reduce((next, checkpoint) => appendProductivityEvent(next, "checkpoint_reached", now, { checkpointMinutes: checkpoint, focusStartedAt: store.openTaskStartedAt }), previous));
  }, [timerState.mode, store.openTaskStartedAt, store.timelineEvents.length, now]);

  useEffect(() => {
    if (store.dailyGoalMinutes <= 0) return;
    const today = dayKey(now);
    const todayFocus = focusSegmentsInRange(store, rangeStart("today", new Date(now)), now)
      .reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0);
    const alreadyRecorded = store.timelineEvents.some((event) => event.type === "goal_reached" && event.metadata?.date === today);
    if (todayFocus < store.dailyGoalMinutes || alreadyRecorded) return;
    updateStore(setStore, (previous) => appendProductivityEvent(previous, "goal_reached", now, { date: today, goalMinutes: store.dailyGoalMinutes }));
  }, [store.dailyGoalMinutes, store.timelineEvents.length, now]);

  const activeTask = store.tasks.find((task) => task.id === store.activeTaskId) ?? null;
  const activeActual = activeTask ? actualFocusMinutes(store, activeTask.id, now) : 0;

  return (
    <TasksView store={store} setStore={setStore} timerState={timerState} breakBalance={breakBalance} schoolYoutube={schoolYoutube} showSchoolPanel={showSchoolPanel} now={now} activeTask={activeTask} activeActual={activeActual} view={view} onAllTasksCompleted={onAllTasksCompleted} onCompletionAccounting={onCompletionAccounting}
      navigation={<nav className="productivity-nav" aria-label="Workspace views">
        {([
          ["tasks", "Tasks"],
          ["dashboard", "Dashboard"],
          ["history", "History"],
          ["taskHistory", "Task history"],
          ["timeline", "Timeline"],
        ] as Array<[View, string]>).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setView(id)} aria-pressed={view === id} className={view === id ? "productivity-nav-active" : ""}>{label}</button>
        ))}
      </nav>}
    >
      {view === "dashboard" && <div data-workspace-view="dashboard"><DashboardWorkspace store={store} breakBalance={breakBalance} now={now} /></div>}
      {view === "history" && <div data-workspace-view="history"><HistoryView refreshKey={historyVersion + (store.manualEntries ?? []).reduce((sum, entry) => sum + entry.revision + 1, 0)} /><Card><ManualHistory store={store} /><LifetimeCorrectionHistory store={store} /><RewardHistory store={store} /></Card></div>}
      {view === "taskHistory" && <div data-workspace-view="taskHistory"><TaskHistoryView store={store} setStore={setStore} now={now} /></div>}
      {view === "timeline" && <div data-workspace-view="timeline"><LocalTimelineView store={store} /></div>}
    </TasksView>
  );
}

function LocalTimelineView({ store }: { store: ProductivityStore }) {
  const events = [...store.timelineEvents].sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp));
  const labels: Record<string, string> = {
    focus_started: "Started focus",
    focus_stopped: "Stopped focus",
    break_started: "Started break",
    break_ended: "Ended break",
    pause_started: "Away began",
    away_started: "Away began",
    resume_started: "Returned from Away",
    off_duty_started: "Went Off Duty",
    active_period_started: "Active work period started",
    session_started: "Start Session",
    session_ended: "End Session",
    tracking_paused: "Pause Tracking",
    tracking_resumed: "Resume Work",
    task_changed: "Changed task",
    task_completed: "Completed task",
    task_reopened: "Reopened task",
    estimate_changed: "Changed estimate",
    goal_reached: "Reached daily focus goal",
    check_in_logged: "Log Today",
    break_balance_changed: "Break balance changed",
    debt_began: "Debt began",
    debt_repaid: "Debt repaid",
    checkpoint_reached: "Focus checkpoint reached",
    session_time_corrected: "Corrected session time",
    wallet_empty: "Break Wallet: 0",
    subtask_renamed: "Subtask renamed",
    wallet_auto_reset: "Break Wallet auto-reset",
  };
  return <Card><CardHeader>Timeline</CardHeader>{events.length === 0 ? <p className="text-sm text-gray-500">Not enough history yet</p> : <div className="space-y-1">{events.map((event) => <div key={event.id} className="flex justify-between gap-2 text-sm border-b border-gray-100 py-1"><span>{labels[event.type] ?? event.type}{event.type === "wallet_auto_reset" ? `: Before ${formatDuration(Number(event.metadata?.balanceBefore))} · Carryover ${formatDuration(Number(event.metadata?.carriedCreditMinutes??0))} · Expired ${formatDuration(Number(event.metadata?.expiredCreditMinutes))} · After ${formatDuration(Number(event.metadata?.balanceAfter))} · ${RESET_PRESETS[event.metadata?.schedule as keyof typeof RESET_PRESETS]} · ${CARRYOVER_PRESETS[event.metadata?.carryoverPreset as keyof typeof CARRYOVER_PRESETS]??"Off"}${event.metadata?.carryoverPercent!==undefined?` · ${event.metadata.carryoverPercent}% · max ${event.metadata.carryoverMaximumMinutes}m`:""}` : ""}{event.type === "subtask_renamed" ? `: "${event.metadata?.before}" → "${event.metadata?.after}"` : ""}{event.metadata?.checkpointMinutes ? `: ${event.metadata.checkpointMinutes}m` : ""}{event.type === "session_time_corrected" ? `: ${event.metadata?.kind} -${formatDuration(Number(event.metadata?.minutes))} · wallet ${formatDuration(Number(event.metadata?.walletDelta))}` : ""}</span><span className="text-gray-500 whitespace-nowrap">{new Date(event.timestamp).toLocaleString()}</span></div>)}</div>}</Card>;
}

function TasksView({ store, setStore, timerState, breakBalance, schoolYoutube, showSchoolPanel, now, activeTask, activeActual, view, navigation, children, onAllTasksCompleted, onCompletionAccounting }: ProductivityHubProps & { now: number; activeTask: TaskRecord | null; activeActual: number; view: View; navigation: React.ReactNode; children: React.ReactNode }) {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TaskCategory>("Personal");
  const [requiresYoutube, setRequiresYoutube] = useState(false);
  const eligibilityDelay = schoolYoutube?.status.store.settings.eligibilityDelay ?? DEFAULT_SCHOOL.eligibilityDelay;
  const [estimate, setEstimate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [expectedEffort, setExpectedEffort] = useState<ExpectedEffort>(5);
  const [estimateError, setEstimateError] = useState("");
  const [period,setPeriod] = useState<TaskPeriod>("All");
  const [browser, setBrowser] = useState(loadBrowser);
  const changeBrowser = (preferences: BrowserPreferences) => { saveBrowser(preferences); setBrowser({ preferences, warning: null }); };
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [completedId, setCompletedId] = useState<string | null>(null);
  const completion = useRef({ pending: new Set<string>(), tasks: store.tasks });
  completion.current.tasks = store.tasks;
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    completion.current.pending = new Set([...completion.current.pending].filter(id => store.tasks.some(task => task.id === id && task.status === "open")));
    setPendingIds(completion.current.pending);
  }, [store.tasks]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEstimate, setEditEstimate] = useState("");
  const completedTask = store.tasks.find(task => task.id === completedId);
  const activeSchedule = activeTask ? taskSchedule(activeTask, activeActual, timerState, breakBalance, now) : null;

  const add = () => {
    if (!title.trim()) return;
    const parsed = parseDurationInput(estimate);
    if (parsed.error) { setEstimateError(parsed.error); return; }
    const task = schoolTaskPatch(createTask(title, category, parsed.minutes, { dueDate: dueDate || null, dueTime: dueTime || null, expectedEffort }), { requiresYoutube }, eligibilityDelay, Date.now());
    updateStore(setStore, previous => {
      const added = { ...previous, tasks: [...previous.tasks, task] };
      return previous.activeTaskId === null ? switchTask(added, task.id, Date.now(), timerState.mode === "working", timerState) : added;
    });
    setTitle(""); setCategory("Personal"); setEstimate(""); setDueDate(""); setDueTime(""); setExpectedEffort(5); setEstimateError("");
    setCreating(false);
    setRequiresYoutube(false);
  };

  const select = (taskId: string) => updateStore(setStore, (previous) => switchTask(previous, taskId, Date.now(), timerState.mode === "working", timerState));
  const complete = (task: TaskRecord) => {
    const at = Date.now();
    const completing = task.status !== "completed";
    setCompletedId(completing ? task.id : null);
    const previousActionable = actionableTasks(store, at);
    const previousActionableCount = previousActionable.length;
    const currentActionableCount = previousActionable.filter(item => item.id !== task.id).length;
    const allFinished = completing && previousActionableCount > 0 && currentActionableCount === 0;
    const transition = (previous: ProductivityStore) => {
      const committed = timerState.mode === "working" && previous.activeTaskId === task.id ? commitFocus(previous, at) : previous;
      const captured = completing ? captureTaskCompletion(committed,task.id,at,timerState,actualFocusMinutes(committed,task.id,at)) : committed;
      const updated = { ...captured, tasks: captured.tasks.map(item => item.id === task.id ? { ...item, status: completing ? "completed" as const : "open" as const, completedAt: completing ? new Date(at).toISOString() : null } : item) };
      const recorded = appendProductivityEvent(updated, completing ? "task_completed" : "task_reopened", at, { taskId: task.id });
      const rewarded = completing ? grantReward(recorded, task.id, at, manualWalletBalance(previous, breakBalanceAt(timerState, at))) : recorded;
      return completing && previous.activeTaskId === task.id ? switchTask(rewarded, null, at, timerState.mode === "working", timerState) : rewarded;
    };
    const predicted = transition(store);
    const grant = predicted.economy?.grants.find(item => item.taskId === task.id && item.at === at);
    const reward = grant ? rewardToastSummary(grant) : "";
    onCompletionAccounting ? onCompletionAccounting(predicted, at) : updateStore(setStore, transition);
    completing && void presentEvent("taskComplete", `task-presentation:${task.id}:${at}`, [task.title, reward].filter(Boolean).join("\n"));
    allFinished && onAllTasksCompleted?.([completionSummary(store, at), reward.split("\n")[0]].filter(Boolean).join("\n"), `task-completed:${task.id}:${at}`);
  };
  const requestCompletion = (task: TaskRecord) => {
    // One pending gate serves both controls; current status rejects stale handlers after completion.
    if (completion.current.pending.has(task.id) || !completion.current.tasks.some(item => item.id === task.id && item.status === "open")) return;
    completion.current.pending.add(task.id);
    setPendingIds(new Set(completion.current.pending));
    complete(task);
  };
  const remove = (task: TaskRecord) => updateStore(setStore, (previous) => {
    const committed = previous.activeTaskId === task.id
      ? switchTask(previous, null, Date.now(), timerState.mode === "working", timerState)
      : previous;
    return {
      ...committed,
      tasks: committed.tasks.filter((item) => item.id !== task.id),
      segments: committed.segments.map((segment) => segment.taskId === task.id ? { ...segment, taskId: null } : segment),
      activeTaskId: committed.activeTaskId === task.id ? null : committed.activeTaskId,
    };
  });
  const adjustEstimate = (task: TaskRecord, delta: number) => updateStore(setStore, (previous) => appendProductivityEvent({ ...previous, tasks: previous.tasks.map((item) => item.id === task.id ? { ...item, estimateMinutes: Math.max(0, (item.estimateMinutes ?? 0) + delta) } : item) }, "estimate_changed", Date.now(), { taskId: task.id, deltaMinutes: delta }));
  const saveEstimate = (task: TaskRecord) => {
    const parsed = parseDurationInput(editEstimate);
    if (parsed.error) { setEstimateError(parsed.error); return; }
    const minutes = parsed.minutes == null ? null : Math.max(0, parsed.minutes);
    const oldMinutes = task.estimateMinutes ?? 0;
    updateStore(setStore, (previous) => appendProductivityEvent({ ...previous, tasks: previous.tasks.map((item) => item.id === task.id ? { ...item, estimateMinutes: minutes } : item) }, "estimate_changed", Date.now(), { taskId: task.id, deltaMinutes: minutes == null ? -oldMinutes : minutes - oldMinutes }));
    setEditingId(null);
  };
  const updateTask = (task: TaskRecord, patch: Partial<Omit<TaskRecord, "originalExpectedEffort">>) => updateStore(setStore, (previous) => ({ ...previous, tasks: previous.tasks.map((item) => item.id === task.id ? schoolTaskPatch(item, patch, eligibilityDelay, Date.now()) : item) }));
  const addSubtask = (task: TaskRecord) => {
    const subtaskTitle = subtaskDrafts[task.id]?.trim();
    if (!subtaskTitle) return;
    updateTask(task, { subtasks: [...task.subtasks, { id: crypto.randomUUID(), title: subtaskTitle, completed: false, order: task.subtasks.length }] });
    setSubtaskDrafts((previous) => ({ ...previous, [task.id]: "" }));
  };
  const calendarDay = dayKey(now);
  const visibleTasks = useMemo(() => queryTasks(store, browser.preferences, now), [store, browser.preferences, calendarDay]);

  const weekStart = weekStartsOn(store);
  const groups = useMemo(()=>periodGroups(visibleTasks,period,now,weekStart),[visibleTasks,period,calendarDay,weekStart]);
  const displayedCount = groups.reduce((n,group)=>n+group.tasks.length,0);

  return (
    <section className="productivity-shell">
      {activeTask && (
        <Card className="active-task-panel">
          <div className="active-task-identity"><div className="active-task-heading"><CardHeader>Active task</CardHeader>{actionableTasks(store, now).some(task => task.id === activeTask.id) && <CompactComplete key={activeTask.id} task={activeTask} onComplete={requestCompletion} busy={pendingIds.has(activeTask.id)} />}</div>
          <div className="active-task-title-row"><div className="text-lg font-semibold">{activeTask.title}</div><TaskScheduleBadge schedule={activeSchedule!} /></div>
          <div className="task-summary">{activeTask.category && <>{activeTask.category} · </>}Expected Effort: {activeTask.expectedEffort}/10 · {effortLabel(activeTask.expectedEffort)}</div>
          </div>
          <div className="active-task-work"><div className="active-task-progress"><TaskProgress task={activeTask} actual={activeActual} schedule={activeSchedule!} /><TaskElapsed store={store} task={activeTask} now={now}/></div>
          <div className="active-task-actions"><div className="flex flex-wrap gap-1">
            {[-30, -15, 15, 30].map((delta) => <button key={delta} type="button" onClick={() => adjustEstimate(activeTask, delta)} className="quick-adjust">{delta > 0 ? "+" : ""}{delta}m</button>)}
            <button type="button" className="quick-adjust" onClick={() => { setEditingId(activeTask.id); setEditEstimate(activeTask.estimateMinutes == null ? "" : formatDuration(activeTask.estimateMinutes)); }}>Edit estimate</button>
          </div>
          {editingId === activeTask.id && <div className="flex gap-2 mt-2"><Input type="text" value={editEstimate} onChange={setEditEstimate} placeholder="e.g. 1h 30m" /><Button type="button" size="sm" onClick={() => saveEstimate(activeTask)}>Save estimate</Button></div>}
          {editingId === activeTask.id && estimateError && <p className="text-sm text-red-600 mt-2">{estimateError}</p>}
          </div>
          </div>
          <DeadlineStatus task={activeTask} schedule={activeSchedule!} compact />
        </Card>
      )}
      <section className="task-browser">
      {navigation}
      <div className="workspace-content" data-view={view} role="region" aria-label="Workspace" tabIndex={0}>
      {/* TODO: human review of the English task-management summary. */}
      <section className="task-management" data-workspace-view="tasks" aria-label="Tasks" hidden={view !== "tasks"}>
        <div className="tasks-toolbar">
          <h2>Tasks ({displayedCount})</h2>
          <TaskBrowserControls preferences={browser.preferences} warning={browser.warning} onChange={changeBrowser} />
          {/* TODO: human review of the English task-creation and Cancel labels. */}
          <details className="task-create" open={creating} onToggle={event => setCreating(event.currentTarget.open)}>
            <summary>+ Add Task</summary>
        <div className="task-create-panel"><div className="task-create-form">
          <textarea value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Task title" rows={2} className="task-title-input" />
          <select value={category} onChange={(event) => { setCategory(event.target.value as TaskCategory); setRequiresYoutube(event.target.value === "School" && requiresYoutube); }}><option value="School">School</option><option value="Work">Work</option><option value="Personal">Personal</option></select>
          <label><input type="checkbox" aria-label="Requires YouTube for new task" checked={requiresYoutube} disabled={category !== "School"} onChange={event => setRequiresYoutube(event.target.checked)} />Requires YouTube</label>
          <Input type="text" value={estimate} onChange={setEstimate} placeholder="Estimate (e.g. 1h 30m)" />
          <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          <input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} />
          <ExpectedEffortSelector value={expectedEffort} onChange={setExpectedEffort} />
          <div className="task-create-actions"><Button type="button" onClick={add} variant="primary" size="sm">Add task</Button><button type="button" className="quick-adjust" onClick={() => setCreating(false)}>Cancel</button></div>
        </div>
        {estimate && parseDurationInput(estimate).error === null && <div>{formatDuration(parseDurationInput(estimate).minutes ?? 0)}</div>}
        {estimateError && <p className="text-sm text-red-600 mt-2">{estimateError}</p>}
          </div></details>
        </div>
        <nav className="task-periods" aria-label="Task due period">{PERIODS.map(label=><button type="button" key={label} aria-pressed={period===label} onClick={()=>setPeriod(label)}>{label}</button>)}</nav>
        {store.pendingCategoryMigrationIds.length > 0 && <p className="text-sm text-orange-600 mb-2">Choose a category for migrated tasks with legacy categories.</p>}
        {completedTask?.status === "completed" && <div className="task-completion-feedback" role="status">
          {completionFeedback(store, completedTask, now)}
          {completedTask.estimateMinutes !== null && <div>Estimated: {formatDuration(completedTask.estimateMinutes!)} · Actual focused work: {formatDuration(actualFocusMinutes(store, completedTask.id, now))}</div>}
        </div>}

        {displayedCount === 0 && <p className="text-sm text-gray-500">No tasks match these filters.</p>}
        <div className="task-list-window" role="region" aria-label="Task list" tabIndex={0}>
          {groups.map(group=><section className="task-period-group" key={group.period} data-period={group.period}>
          {period === "All" && <h3 className="task-period-heading">{group.period} ({group.tasks.length})</h3>}
          {group.tasks.map((task) => {
            const actual = actualFocusMinutes(store, task.id, now);
            const schedule = taskSchedule(task, actual, timerState, breakBalance, now);
            return (
              <div key={task.id} className={`task-row ${store.activeTaskId === task.id ? "task-active" : ""} ${task.status === "completed" ? "task-completed" : ""}`}>
                <button type="button" className="task-select" onClick={() => select(task.id)} disabled={task.status === "completed"} aria-label={`Select ${task.title}`}>{store.activeTaskId === task.id ? "*" : ""}</button>
                <div className="flex-1 min-w-0">
                  {/* TODO: human review of the task summary labels supplied in the specification. */}
                  <details className="task-edit" open={expandedId === task.id}><summary aria-expanded={expandedId === task.id} onClick={event => { event.preventDefault(); setExpandedId(expandedId === task.id ? null : task.id); }}>
                    <span className="task-row-heading"><strong className="task-title" title={task.title}>{task.title}</strong><TaskScheduleBadge schedule={schedule} />{task.status !== "completed" && <CompactComplete task={task} onComplete={requestCompletion} busy={pendingIds.has(task.id)} />}<span>Edit</span></span>
                    <span className="task-summary" title={`${task.category ?? ""} · Effort ${task.expectedEffort}/10 · ${effortLabel(task.expectedEffort)}`}>{task.category} · Effort {task.expectedEffort}/10 · {effortLabel(task.expectedEffort)}</span>
                    <span className="task-compact-metrics"><span className="task-focus-summary">Focused {durationText(actual)}{task.estimateMinutes === null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}</span><TaskElapsed store={store} task={task} now={now}/><span className="task-due-summary">{task.dueDate !== null && task.dueTime && <span className="task-due-time">{formatTaskTime(task.dueTime)}</span>}<span className="task-due-date">{task.dueDate === null ? "No due date" : formatTaskDate(task.dueDate, true)}</span></span></span>
                  </summary>
                  <div className="task-detail-content" role="region" aria-label={`Task details: ${task.title}`} tabIndex={0}>
                  <TaskProgress task={task} actual={actual} schedule={schedule} /><TaskElapsed store={store} task={task} now={now} details/>
                  <DeadlineStatus task={task} schedule={schedule} />
                  <button type="button" className="quick-adjust" onClick={() => { setEditingId(task.id); setEditEstimate(task.estimateMinutes === null ? "" : formatDuration(task.estimateMinutes)); }}>Edit estimate</button>
                  {editingId === task.id && <div className="task-estimate-editor"><Input value={editEstimate} onChange={setEditEstimate} placeholder="1h 30m" /><Button type="button" size="sm" onClick={() => saveEstimate(task)}>Save estimate</Button><div>{parseDurationInput(editEstimate).error ?? formatDuration(parseDurationInput(editEstimate).minutes ?? 0)}</div></div>}
                  <textarea value={task.title} onChange={(event) => updateTask(task, { title: event.target.value })} rows={2} className="task-title-input" />
                  <div className="task-edit-controls"><select value={task.category ?? ""} onChange={(event) => { const value = event.target.value as TaskCategory; updateTask(task, { category: value, legacyCategory: null }); updateStore(setStore, (previous) => ({ ...previous, pendingCategoryMigrationIds: previous.pendingCategoryMigrationIds.filter((id) => id !== task.id) })); }}><option value="" disabled>Choose category</option>{TASK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select> <ExpectedEffortSelector value={task.expectedEffort} onChange={expectedEffort => updateTask(task, { expectedEffort })} /></div>
                  <div className="task-date-edit"><input aria-label="Due date" type="date" value={task.dueDate ?? ""} onChange={(event) => updateTask(task, { dueDate: event.target.value || null })} /><input aria-label="Due time" type="time" value={task.dueTime ?? ""} onChange={(event) => updateTask(task, { dueTime: event.target.value || null })} /></div>
                  <SchoolTaskYoutube task={task} eligibilityDelay={eligibilityDelay} onChange={checked => updateTask(task, { requiresYoutube: checked })} />
                  {task.subtasks.length > 0 && <div className="text-xs text-gray-500">{task.subtasks.filter((item) => item.completed).length} / {task.subtasks.length} subtasks complete</div>}
                  <div className="task-subtask-create flex gap-1 mt-1"><Input value={subtaskDrafts[task.id] ?? ""} onChange={(value) => setSubtaskDrafts((previous) => ({ ...previous, [task.id]: value }))} placeholder="Add subtask" /><button type="button" className="task-inline-action text-xs" data-tone="accent" onClick={() => addSubtask(task)}>Add</button></div>
                  {task.subtasks.map((subtask) => <SubtaskRow key={subtask.id} subtask={subtask} onRename={title=>updateStore(setStore,previous=>renameSubtask(previous,task.id,subtask.id,title,Date.now()))} onToggle={() => updateTask(task, { subtasks: task.subtasks.map((item) => item.id === subtask.id ? { ...item, completed: !item.completed } : item) })}/>)}
                  <div className="flex flex-wrap gap-1 justify-end">
                  {task.status === "completed" && <button type="button" className="task-inline-action text-xs" data-tone="accent" onClick={() => complete(task)}>Reopen</button>}
                  <button type="button" className="task-inline-action text-xs text-red-600" onClick={() => remove(task)}>Delete</button>
                  </div>
                  </div>
                  </details>
                </div>
              </div>
            );
          })}</section>)}
        </div>
      </section>
      {children}
      </div>
      {showSchoolPanel !== false && schoolYoutube && <SchoolYoutubeAccess runtime={schoolYoutube} now={now} working={timerState.mode === "working"} />}
      </section>
    </section>
  );
}

function TaskProgress({ task, actual, schedule }: { task: TaskRecord; actual: number; schedule: TaskSchedule }) {
  const percentage = task.estimateMinutes && task.estimateMinutes > 0 ? (actual / task.estimateMinutes) * 100 : null;
  const { margin } = schedule;
  // Hue interpolates red/orange/yellow/green at 0/60/120/240 minutes of projected margin.
  const hue = margin === null ? undefined : Math.min(120, Math.max(0, margin / 2));
  return <div className="mt-2"><div className="text-sm text-gray-600">Focused: {durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}{percentage != null && ` (${Math.round(percentage)}%)`} <InfoHelp label="About Focused Time" text="Focused Time is the actual duration, independent of estimates." /></div>{percentage != null && <div className="task-progress-track"><div className="task-progress-fill" data-scheduled={margin !== null} style={{ width: `${Math.min(100, percentage)}%`, "--schedule-hue": hue } as React.CSSProperties} /></div>}{task.estimateMinutes != null && actual > task.estimateMinutes && <div className="text-xs text-orange-600 mt-1">{durationText(actual - task.estimateMinutes)} over estimate</div>}</div>;
}

// TODO: human review of the canonical schedule labels supplied in the specification.
// TODO: human review of specification-provided Incomplete/Complete labels and action accessibility copy.
function CompactComplete({ task, onComplete, busy }: { task: TaskRecord; onComplete: (task: TaskRecord) => void; busy: boolean }) {
  const activate = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    // The ref closes the pre-render double-click window; the state exposes the disabled control.
    onComplete(task);
  };
  return <button type="button" className="task-complete" disabled={busy} aria-busy={busy} onClick={activate} aria-label="Complete" title="Complete"><span className="task-complete-state" aria-hidden="true">Incomplete</span><span className="task-complete-action" aria-hidden="true">Complete</span></button>;
}

function TaskScheduleBadge({ schedule }: { schedule: TaskSchedule }) {
  return <span className="task-schedule-badge" data-status={schedule.tone}>{schedule.label}</span>;
}

function DeadlineStatus({ task, schedule, compact = false }: { task: TaskRecord; schedule: TaskSchedule; compact?: boolean }) {
  const { projected, margin } = schedule;
  return <div className="active-task-schedule">
    <dl className="task-deadline-metadata">
      <div><dt>Due</dt><dd title={task.dueDate ? `${formatTaskDate(task.dueDate, true)}${task.dueTime ? ` at ${formatTaskTime(task.dueTime)}` : ""}` : undefined}>{task.dueDate ? `${formatTaskDate(task.dueDate, !compact)}${task.dueTime ? ` at ${formatTaskTime(task.dueTime)}` : ""}` : "—"}</dd></div>
      <div><dt>Projected<InfoHelp label="Projected" text="When you're expected to finish based on your current pace." /></dt><dd>{projected === null && task.estimateMinutes !== null ? "Off Duty" : formatEta(projected)}</dd></div>
      <div><dt>Margin<InfoHelp label="Margin" text="How much time is left between your projected finish and the deadline. Negative means you're projected to finish late." /></dt><dd>{margin === null ? "n/a" : `${margin < 0 ? "-" : "+"}${durationText(Math.abs(margin))}`}</dd></div>
    </dl>
  </div>;
}

function DashboardWorkspace({ store, breakBalance, now }: { store: ProductivityStore; breakBalance: number; now: number }) {
  const [section, setSection] = useState<"overview" | "analytics">("overview");
  return <><nav className="dashboard-sections" aria-label="Dashboard sections">
    {(["overview", "analytics"] as const).map(id => <button key={id} type="button" className="quick-adjust" aria-pressed={section === id} onClick={() => setSection(id)}>{id === "overview" ? "Overview" : "Analytics"}</button>)}
  </nav>{section === "overview" ? <section aria-label="Dashboard overview"><DashboardView store={store} breakBalance={breakBalance} now={now} /></section> : <AnalyticsView store={store} now={now} />}</>;
}

function DashboardView({ store, breakBalance, now }: { store: ProductivityStore; breakBalance: number; now: number }) {
  const segments = focusSegmentsWithOpen(store, now);
  const today = dayKey(now);
  const todayFocus = focusSegmentsInRange(store, rangeStart("today", new Date(now)), now).reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0) + manualTotals(store, today, today).focusMinutes;
  const goal = store.dailyGoalMinutes;
  const completedToday = store.tasks.filter((task) => task.status === "completed" && task.completedAt && dayKey(task.completedAt) === today).length;
  const days = Array.from(new Set([...segments.map(segment => dayKey(segment.startedAt)), ...manualWork(store, null, today).map(entry => entry.date)]));
  const dueToday = store.tasks.filter((task) => task.status === "open" && task.dueDate === today);
  const overdue = store.tasks.filter((task) => task.status === "open" && task.dueDate && task.dueDate < today);
  return <Card><CardHeader>Today</CardHeader><div className="metric-grid"><Metric label="Focus today" value={`${durationText(todayFocus)} / ${durationText(goal)}`} /><Metric label="Focus intervals today" value={String(segments.filter((segment) => dayKey(segment.startedAt) === today).length)} /><Metric label="Break balance" value={formatMinutes(breakBalance)} /><Metric label="Completed today" value={String(completedToday)} /><Metric label="Active days" value={String(days.length)} /></div><div className="task-progress-track mt-4"><div className="task-progress-fill" style={{ width: `${goal > 0 ? Math.min(100, todayFocus / goal * 100) : 0}%` }} /></div><div className="text-xs text-gray-500 mt-1">Daily focus goal: {durationText(goal)}</div><div className="mt-4 text-sm"><strong>Due today:</strong> {dueToday.length}</div><div className="mt-1 text-sm text-red-600"><strong>Overdue:</strong> {overdue.length}</div><div className="mt-5 text-sm text-gray-600">{breakBalance < -5 ? "Regularly exceeding earned break time" : breakBalance > 5 ? "Taking substantially less rest than earned" : "Approximately balanced"}</div></Card>;
}

// TODO: human review of manual accounting labels and the timed-segment chart explanation.
function useAnalyticsSummary(store: ProductivityStore, start: number | null, now: number) {
  const history = useMemo(() => prepareBreakHistory(store), [store.timelineEvents, store.sessionHistory, store.timerEvents, store.manualEntries, store.manualWalletCleared, store.sessionCorrections]);
  const minute = Math.floor(now / 60000);
  const debt = useMemo(() => summarizeBreakHistory(history, start, Math.max(now, Date.now())), [history, start, minute]);
  return useMemo(() => buildAnalyticsSummary(store, start, Math.max(now, Date.now()), debt), [store, start, minute, debt]);
}
function AnalyticsView({ store, now }: { store: ProductivityStore; now: number }) {
  const [range, setRange] = useState<Range>("7d");
  const start = rangeStart(range, new Date(now));
  const segments = focusSegmentsInRange(store, start, now);
  const summary = useAnalyticsSummary(store, start, now);
  const turnaround=taskTurnaround(store,start,now);
  const total = summary.focus.totalMinutes;
  const taskRows = summary.tasks.filter((row) => row.minutes > 0).map((row) => ({ task: store.tasks.find((task) => task.id === row.taskId) ?? { title: row.label, id: row.taskId ?? "no-task", estimateMinutes: null, expectedEffort: null }, actual: row.minutes, sessions: row.sessions }));
  const byCategory = new Map(summary.tasks.reduce((groups, row) => groups.set(row.category, (groups.get(row.category) ?? 0) + row.minutes), new Map<string, number>()));
  const hours = Array.from({ length: 24 }, (_, hour) => segments.filter((segment) => new Date(segment.startedAt).getHours() === hour).reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0));
  return <Card className="analytics-workspace"><CardHeader>Analytics</CardHeader>
    <nav className="analytics-ranges flex flex-wrap gap-1 mb-4" aria-label="Analytics time range">{(["today", "7d", "30d", "month", "year", "all"] as Range[]).map(item => <button type="button" key={item} aria-pressed={range === item} className={`quick-adjust ${range === item ? "quick-adjust-selected" : ""}`} onClick={() => setRange(item)}>{{ today: "Today", "7d": "7d", "30d": "30d", month: "Month", year: "Year", all: "All" }[item]}</button>)}</nav>
    <section className="analytics-section" aria-label="At-a-glance"><h3>At-a-glance</h3><div className="analytics-metrics">
      <Metric label="Total focus" value={durationText(total)} /><Metric label="Focus intervals" value={String(segments.length)} /><Metric label="Average interval" value={durationText(summary.focus.averageMinutes)} /><Metric label="Longest interval" value={durationText(Math.max(0, ...segments.map(segment => (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000)))} />
    </div></section>
    <section className="analytics-section" aria-label="Work patterns"><h3>Work patterns</h3><div className="analytics-metrics"><Metric label="Away time" value={durationText(summary.away.totalMinutes)} /><Metric label="Away share" value={`${summary.away.shareOfTrackedTime.toFixed(0)}%`} /><Metric label="Pauses" value={String(summary.pauses.count)} /><Metric label="Resumes" value={String(summary.pauses.resumeCount)} /><Metric label="Task switches" value={String(summary.switching.count)} /></div>
      <BehaviorScorePanel days={store.behaviorDays ?? []} />
      <h4>Time of day <InfoHelp label="Time of day" text="Shows when your timed focused Work happened during the selected period." /></h4><div className="hour-bars">{hours.map((minutes, hour) => <div key={hour} className="hour-bar" aria-label={hourLabel(hour)} title={`${hourLabel(hour)} ${durationText(minutes)}`}><div style={{ height: `${Math.min(100, minutes / Math.max(1, ...hours) * 100)}%` }} /><span>{hourLabel(hour)}</span></div>)}</div>
    </section>
    <section className="analytics-section" aria-label="Break & Wallet"><h3>Break &amp; Wallet</h3><div className="analytics-metrics"><Metric label="Manual focus" value={durationText(summary.manual.focusMinutes)} /><Metric label="Manual Break" value={durationText(summary.manual.breakMinutes)} /></div><BreakAnalyticsPanel data={summary.debt} /></section>
    <RewardAnalytics store={store} from={start} to={now} />
    <section className="analytics-section" aria-label="Task performance"><h3>Task performance</h3><div className="analytics-metrics"><Metric label="Tasks completed" value={String(store.tasks.filter(task => task.status === "completed" && task.completedAt && Date.parse(task.completedAt) <= now && (start === null || Date.parse(task.completedAt) >= start)).length)} /><Metric label="Over estimate" value={String(summary.estimates.completedOverEstimate)} /><Metric label="Under estimate" value={String(summary.estimates.completedUnderEstimate)} /></div>
      <div className="analytics-metrics" data-task-turnaround><Metric label="Average task active-duty turnaround" value={turnaround.average===null ? "Unavailable":durationText(turnaround.average)}/><Metric label="Focused / Elapsed share" value={turnaround.focusedShare===null ? "Unavailable":`${Math.round(turnaround.focusedShare*100)}%`}/><Metric label="Elapsed vs Estimate" value={turnaround.elapsedEstimate===null ? "Unavailable":`${turnaround.elapsedEstimate.toFixed(2)}?`}/></div><p className="text-xs">Elapsed ? {turnaround.known}/{turnaround.completed} ? <InfoHelp label="Elapsed" text="How much active-duty time passed between first genuinely starting this task and completing it, excluding Off Duty."/></p>
      <AnalyticsDetails id="focus-by-task" label="Focus by task" initialOpen>{taskRows.length === 0 ? <p className="text-sm text-gray-500">Not enough history yet</p> : taskRows.map(({ task, actual, sessions }) => <div key={task.id} className="analytics-task-row text-sm border-b border-gray-100 py-1"><span>{task.title} · {sessions} interval{sessions === 1 ? "" : "s"}{task.expectedEffort !== null && ` · Expected Effort: ${task.expectedEffort}/10`}</span><span>{durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} · ${actual > task.estimateMinutes ? `${durationText(actual - task.estimateMinutes)} over` : `${durationText(task.estimateMinutes - actual)} under`}`}</span></div>)}</AnalyticsDetails>
      <h4>Focus by category</h4>{Array.from(byCategory).map(([category, minutes]) => <div key={category} className="analytics-category-row text-sm border-b border-gray-100 py-1"><span>{category}</span><span>{durationText(minutes)} · {total ? Math.round(minutes / total * 100) : 0}%</span><progress max={Math.max(1, total)} value={minutes} aria-label={category} /></div>)}
    </section><DataAnalysisPanel store={store} now={now} range={range} /></Card>;
}

function TaskHistoryView({ store, setStore, now }: { store: ProductivityStore; setStore: ProductivityHubProps["setStore"]; now: number }) {
  const [taskFilter, setTaskFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const segments = focusSegmentsWithOpen(store, now).filter((segment) => {
    const task = store.tasks.find((item) => item.id === segment.taskId);
    const startedAt = Date.parse(segment.startedAt);
    const fromTime = from ? Date.parse(`${from}T00:00:00`) : null;
    const toTime = to ? Date.parse(`${to}T23:59:59`) : null;
    return (!taskFilter || (taskFilter === "__none" ? segment.taskId === null : segment.taskId === taskFilter)) && (!categoryFilter || task?.category === categoryFilter) && (fromTime == null || startedAt >= fromTime) && (toTime == null || startedAt <= toTime);
  }).slice().reverse();
  const updateSegment = (segment: typeof segments[number], patch: Partial<typeof segment>) => updateStore(setStore, (previous) => ({ ...previous, segments: previous.segments.map((item) => item.taskId === segment.taskId && item.startedAt <= segment.startedAt && item.endedAt >= segment.endedAt ? { ...item, ...patch } : item) }));
  const completed = store.tasks.filter(task => task.status === "completed" && (!taskFilter || task.id === taskFilter) &&
    (!categoryFilter || task.category === categoryFilter) && (!from || (task.completedAt ?? "") >= from) &&
    (!to || (task.completedAt ?? "").slice(0, 10) <= to)).sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const reopen = (id: string) => updateStore(setStore, previous => appendProductivityEvent({ ...previous,
    tasks: previous.tasks.map(task => task.id === id ? { ...task, status: "open" as const } : task),
  }, "task_reopened", Date.now(), { taskId: id }));
  return <><Card><CardHeader>Task history</CardHeader>
    {/* TODO: human review of completed-task archive labels supplied in the specification. */}
    <div className="completed-task-archive">{completed.map(task => <div key={task.id} className="completed-task-row">
      <div><strong>{task.title}</strong><div className="task-summary">{task.category} · Effort {task.expectedEffort}/10 · {effortLabel(task.expectedEffort)} · {task.completedAt && new Date(task.completedAt).toLocaleString()}</div>
      <div className="task-summary">Focused {durationText(actualFocusMinutes(store, task.id, now))}{task.estimateMinutes === null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}{task.dueDate ? ` · Due ${formatTaskDate(task.dueDate, true)}` : ""} · {task.subtasks.filter(item => item.completed).length} / {task.subtasks.length} subtasks complete</div><TaskElapsed store={store} task={task} now={now} details/></div>
      <button type="button" className="quick-adjust" onClick={() => reopen(task.id)}>Reopen Task</button>
    </div>)}</div></Card>
    <Card><CardHeader>Task focus history</CardHeader><div className="flex flex-wrap gap-2 mb-3"><select value={taskFilter} onChange={(event) => setTaskFilter(event.target.value)}><option value="">All tasks</option><option value="__none">No task</option>{store.tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option>{TASK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select><label className="text-xs">From <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label className="text-xs">To <input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>{segments.length === 0 ? <p className="text-sm text-gray-500">No task focus history yet.</p> : <div className="space-y-1">{segments.map((segment, index) => { const task = store.tasks.find((item) => item.id === segment.taskId); const minutes = (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000; return <div key={`${segment.startedAt}-${index}`} className="flex flex-col sm:flex-row sm:justify-between text-sm border-b border-gray-100 py-1"><span>{task?.title ?? "No task"}{task?.category ? ` · ${task.category}` : ""}</span><span className="text-gray-500">{new Date(segment.startedAt).toLocaleString()} · {durationText(minutes)} <input aria-label="Interval tags" className="ml-1 w-28" placeholder="tag1, tag2" value={(segment.tags ?? []).join(", ")} onChange={(event) => updateSegment(segment, { tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) })} /></span></div>; })}</div>}</Card></>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="metric"><div className="text-lg font-semibold">{value}</div><div className="text-xs text-gray-500">{label}</div></div>; }

