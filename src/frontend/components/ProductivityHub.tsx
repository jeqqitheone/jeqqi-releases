import {TaskName} from './TaskName.tsx';
import {renameTask} from '../utils/task-name.ts';
import {Achievements} from './Achievements.tsx';
import {TaskEstimateDetails} from './TaskEstimateDetails.tsx';
import {estimateView,reviseEstimate,correctEstimate} from '../utils/task-estimates.ts';
import {noteAchievementAction} from '../utils/achievement-actions.ts';
import {AssignmentSource} from "./AssignmentSource.tsx";
import { TaskPages } from "./TaskPages.tsx";
import { LayoutGraphic } from "./LayoutGraphic.tsx";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { weekStartsOn } from "../utils/calendar.ts";
import { SubtaskList } from "./SubtaskList.tsx";
import {renameSubtask} from "../utils/subtasks.ts";
import { moveBefore, moveBy, reorderSubtasks, manualTransition, restoreManualOrder } from "../utils/task-order.ts";
import { OrderControls, orderDragOver, orderDrop,clearOrderHint } from "./OrderControls.tsx";
import {orderTarget} from "../utils/order-pointer.ts";
import { BreakReasonMetrics } from "./BreakReasonMetrics.tsx";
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
import { DebtOverview } from "./DebtOverview.tsx";
import { manualTotals, manualWork } from "../utils/manual-accounting.ts";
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

export function ProductivityHub({ store, setStore, timerState, breakBalance, historyVersion = 0, onAllTasksCompleted, onCompletionAccounting }: ProductivityHubProps) {
  const navigation=useRef<HTMLElement>(null);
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
    <TasksView store={store} setStore={setStore} timerState={timerState} breakBalance={breakBalance} now={now} activeTask={activeTask} activeActual={activeActual} view={view} onAllTasksCompleted={onAllTasksCompleted} onCompletionAccounting={onCompletionAccounting}
      navigation={<nav ref={navigation} className="productivity-nav" aria-label="Workspace views" data-layout-id={layoutEditingBuild ? "productivity-hu-workspace-views-3a6371" : undefined}>
        {([
          ["tasks", "Tasks"],
          ["dashboard", "Dashboard"],
          ["history", "History"],
          ["taskHistory", "Task history"],
          ["timeline", "Timeline"],
        ] as Array<[View, string]>).map(([id, label]) => (
          <button key={id} type="button" onClick={() => {setView(id);noteAchievementAction('nav',id);}} aria-pressed={view === id} className={view === id ? "productivity-nav-active" : ""} data-layout-context={layoutEditingBuild ? id : undefined} data-layout-id={layoutEditingBuild ? "productivity-hu-button-5e8709" : undefined}>{label}</button>
        ))}
      </nav>}
    >
      {view === "dashboard" && <div data-workspace-view="dashboard" data-layout-id={layoutEditingBuild ? "productivity-hu-div-e4867c" : undefined}><DashboardWorkspace store={store} setStore={setStore} timerState={timerState} breakBalance={breakBalance} now={now} /></div>}
      {view === "history" && <div data-workspace-view="history" data-layout-id={layoutEditingBuild ? "productivity-hu-div-90af49" : undefined}><HistoryView refreshKey={historyVersion + (store.manualEntries ?? []).reduce((sum, entry) => sum + entry.revision + 1, 0)} /><Card layoutId={layoutEditingBuild ? "productivity-hu-card-bd2ee2" : undefined}><ManualHistory store={store} /><LifetimeCorrectionHistory store={store} /><RewardHistory store={store} /></Card></div>}
      {view === "taskHistory" && <div data-workspace-view="taskHistory" data-layout-id={layoutEditingBuild ? "productivity-hu-div-3f5847" : undefined}><TaskHistoryView store={store} setStore={setStore} now={now} /></div>}
      {view === "timeline" && <div data-workspace-view="timeline" data-layout-id={layoutEditingBuild ? "productivity-hu-div-6194dd" : undefined}><LocalTimelineView store={store} /></div>}
    </TasksView>
  );
}

function LocalTimelineView({ store }: { store: ProductivityStore }) {
  const events = [...store.timelineEvents].sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp));
  const labels: Record<string, string> = {
    // TODO: human review of the specification-provided Salah label and Latin ordering labels.
    salah_started: "Salah", salah_completed: "Salah", tasks_reordered:"Tasks reordered", subtasks_reordered:"Subtasks reordered",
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
  return <Card layoutId={layoutEditingBuild ? "local-timeline-card-b6a5eb" : undefined}><CardHeader layoutId={layoutEditingBuild ? "local-timeline-timeline-42a76b" : undefined}>Timeline</CardHeader>{events.length === 0 ? <p className="text-sm text-gray-500" data-layout-id={layoutEditingBuild ? "local-timeline-not-enough-histo-50c68f" : undefined}>Not enough history yet</p> : <div className="space-y-1" data-layout-id={layoutEditingBuild ? "local-timeline-div-15ad40" : undefined}>{events.map((event) => <div key={event.id} className="flex justify-between gap-2 text-sm border-b border-gray-100 py-1" data-layout-id={layoutEditingBuild ? "local-timeline-div-e7e592" : undefined}><span data-layout-id={layoutEditingBuild ? "local-timeline-span-f5e2b0" : undefined}>{labels[event.type] ?? event.type}{(event.metadata?.reason??event.metadata?.activity)?` \u00b7 Reason: ${event.metadata?.reason??event.metadata?.activity}${event.metadata?.detail?` \u00b7 ${event.metadata.detail}`:""}`:""}{event.type === "wallet_auto_reset" ? `: Before ${formatDuration(Number(event.metadata?.balanceBefore))} · Carryover ${formatDuration(Number(event.metadata?.carriedCreditMinutes??0))} · Expired ${formatDuration(Number(event.metadata?.expiredCreditMinutes))} · After ${formatDuration(Number(event.metadata?.balanceAfter))} · ${RESET_PRESETS[event.metadata?.schedule as keyof typeof RESET_PRESETS]} · ${CARRYOVER_PRESETS[event.metadata?.carryoverPreset as keyof typeof CARRYOVER_PRESETS]??"Off"}${event.metadata?.carryoverPercent!==undefined?` · ${event.metadata.carryoverPercent}% · max ${event.metadata.carryoverMaximumMinutes}m`:""}` : ""}{event.type === "subtask_renamed" ? `: "${event.metadata?.before}" → "${event.metadata?.after}"` : ""}{event.metadata?.checkpointMinutes ? `: ${event.metadata.checkpointMinutes}m` : ""}{event.type === "session_time_corrected" ? `: ${event.metadata?.kind} -${formatDuration(Number(event.metadata?.minutes))} · wallet ${formatDuration(Number(event.metadata?.walletDelta))}` : ""}</span><span className="text-gray-500 whitespace-nowrap" data-layout-id={layoutEditingBuild ? "local-timeline-whitespace-nowra-c197c0" : undefined}>{new Date(event.timestamp).toLocaleString()}</span></div>)}</div>}</Card>;
}

function TasksView({ store, setStore, timerState, breakBalance, now, activeTask, activeActual, view, navigation, children, onAllTasksCompleted, onCompletionAccounting }: ProductivityHubProps & { now: number; activeTask: TaskRecord | null; activeActual: number; view: View; navigation: React.ReactNode; children: React.ReactNode }) {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TaskCategory>("Personal");
  const eligibilityDelay = DEFAULT_SCHOOL.eligibilityDelay;
  const [estimate, setEstimate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [expectedEffort, setExpectedEffort] = useState<ExpectedEffort>(5);
  const [estimateError, setEstimateError] = useState("");
  const [period,setPeriod] = useState<TaskPeriod>("All");
  const [browser, setBrowser] = useState(loadBrowser);
  const [browserRevision,setBrowserRevision]=useState(0),[orderNotice,setOrderNotice]=useState<string|null>(null);
  const orderFeedback=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useEffect(()=>()=>clearTimeout(orderFeedback.current),[]);
  const commitBrowser=(preferences:BrowserPreferences)=>{saveBrowser(preferences);setBrowser({preferences,warning:null});};
  const changeBrowser = (preferences: BrowserPreferences) => { commitBrowser(preferences);JSON.stringify(preferences.filters)!==JSON.stringify(browser.preferences.filters)&&noteAchievementAction('task-filter');JSON.stringify(preferences.sort)!==JSON.stringify(browser.preferences.sort)&&noteAchievementAction('task-sort');setBrowserRevision(value=>value+1); };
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
    const task = createTask(title, category, parsed.minutes, { dueDate: dueDate || null, dueTime: dueTime || null, expectedEffort });
    updateStore(setStore, previous => {
      const manualOrder = Math.max(-1, ...previous.tasks.map((item, index) => item.manualOrder ?? index)) + 1;
      const added = { ...previous, tasks: [...previous.tasks, { ...task, manualOrder }] };
      return previous.activeTaskId === null ? switchTask(added, task.id, Date.now(), timerState.mode === "working", timerState) : added;
    });
    setTitle(""); setCategory("Personal"); setEstimate(""); setDueDate(""); setDueTime(""); setExpectedEffort(5); setEstimateError("");
    setCreating(false);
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
      const rewarded = completing ? grantReward(recorded, task.id, at, manualWalletBalance(recorded, breakBalanceAt(timerState, at))) : recorded;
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
  const adjustEstimate = (task: TaskRecord, delta: number) => updateStore(setStore, (previous) => appendProductivityEvent(reviseEstimate(previous,task.id,Math.max(0,(estimateView(previous,task,Date.now()).remaining??0)+delta),Date.now()), "estimate_changed", Date.now(), { taskId: task.id, deltaMinutes: delta }));
  const saveEstimate = (task: TaskRecord) => {
    const parsed = parseDurationInput(editEstimate);
    if (parsed.error) { setEstimateError(parsed.error); return; }
    const minutes = parsed.minutes == null ? null : Math.max(0, parsed.minutes);
    const oldMinutes = estimateView(store,task,Date.now()).remaining ?? 0;
    updateStore(setStore, (previous) => appendProductivityEvent(reviseEstimate(previous,task.id,minutes,Date.now()), "estimate_changed", Date.now(), { taskId: task.id, deltaMinutes: minutes == null ? -oldMinutes : minutes - oldMinutes }));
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
  const orderTasks=(ordered:string[])=>{
    const at=Date.now(),visible=groups.flatMap(group=>group.tasks.map(task=>task.id)),transition=(previous:ProductivityStore)=>manualTransition(previous,browser.preferences,visible,ordered,at),next=transition(store);
    commitBrowser(next.preferences);updateStore(setStore,previous=>transition(previous).store);
    next.promoted&&(setOrderNotice("Manual sort active. Previous order saved."),clearTimeout(orderFeedback.current),orderFeedback.current=setTimeout(()=>setOrderNotice(null),5000));
  };
  const restoreOrder=(index:number)=>{const at=Date.now(),next=restoreManualOrder(store,browser.preferences,index,at);changeBrowser(next.preferences);updateStore(setStore,previous=>restoreManualOrder(previous,browser.preferences,index,at).store);};
  const displayedCount = groups.reduce((n,group)=>n+group.tasks.length,0);

  return (
    <section className="productivity-shell" data-layout-id={layoutEditingBuild ? "tasks-view-productivity-she-d4708a" : undefined}>
      {activeTask && (
        <Card className="active-task-panel" layoutId={layoutEditingBuild ? "tasks-view-active-task-pane-3714ec" : undefined}>
          <div className="active-task-identity" data-layout-id={layoutEditingBuild ? "tasks-view-active-task-iden-608da2" : undefined}><div className="active-task-heading" data-layout-id={layoutEditingBuild ? "tasks-view-active-task-head-c21255" : undefined}><CardHeader layoutId={layoutEditingBuild ? "tasks-view-active-task-6f7d15" : undefined}>Active task</CardHeader>{actionableTasks(store, now).some(task => task.id === activeTask.id) && <CompactComplete key={activeTask.id} task={activeTask} onComplete={requestCompletion} busy={pendingIds.has(activeTask.id)} />}</div>
          <div className="active-task-title-row" data-layout-id={layoutEditingBuild ? "tasks-view-active-task-titl-85e7c0" : undefined}><div className="text-lg font-semibold" data-layout-id={layoutEditingBuild ? "tasks-view-div-cbec2f" : undefined}>{activeTask.title}</div><TaskScheduleBadge schedule={activeSchedule!} /></div>
          <div className="task-summary" data-layout-id={layoutEditingBuild ? "tasks-view-task-summary-4e03ce" : undefined}>{activeTask.category && <>{activeTask.category} · </>}Expected Effort: {activeTask.expectedEffort}/10 · {effortLabel(activeTask.expectedEffort)}</div>
          </div>
          <div className="active-task-work" data-layout-id={layoutEditingBuild ? "tasks-view-active-task-work-9b28ae" : undefined}><div className="active-task-progress" data-layout-id={layoutEditingBuild ? "tasks-view-active-task-prog-622036" : undefined}><TaskProgress task={activeTask} actual={activeActual} schedule={activeSchedule!} /><TaskEstimateDetails store={store} task={activeTask} now={now} onCorrect={(value,kind,reason)=>updateStore(setStore,previous=>correctEstimate(previous,activeTask.id,value,kind,reason,Date.now()))}/><TaskElapsed store={store} task={activeTask} now={now}/></div>
          <div className="active-task-actions" data-layout-id={layoutEditingBuild ? "tasks-view-active-task-acti-4109d4" : undefined}><div className="flex flex-wrap gap-1" data-layout-id={layoutEditingBuild ? "tasks-view-flex-wrap-c0b105" : undefined}>
            {[-30, -15, 15, 30].map((delta) => <button key={delta} type="button" onClick={() => adjustEstimate(activeTask, delta)} className="quick-adjust" data-layout-context={layoutEditingBuild ? delta : undefined} data-layout-id={layoutEditingBuild ? "tasks-view-quick-adjust-4dddc0" : undefined}>{delta > 0 ? "+" : ""}{delta}m</button>)}
            <button type="button" className="quick-adjust" onClick={() => { setEditingId(activeTask.id); setEditEstimate(estimateView(store,activeTask,now).remaining===null?"":formatDuration(estimateView(store,activeTask,now).remaining!)); }} data-layout-id={layoutEditingBuild ? "tasks-view-quick-adjust-3785fa" : undefined}>{estimateView(store,activeTask,now).locked?'Edit remaining Work':'Edit estimate'}</button>
          </div>
          {editingId === activeTask.id && <div className="flex gap-2 mt-2" data-layout-id={layoutEditingBuild ? "tasks-view-div-cbe30d" : undefined}><Input type="text" value={editEstimate} onChange={setEditEstimate} placeholder="e.g. 1h 30m"  layoutId={layoutEditingBuild ? "tasks-view-input-c24bed" : undefined}/><Button type="button" size="sm" onClick={() => saveEstimate(activeTask)} layoutId={layoutEditingBuild ? "tasks-view-save-estimate-76621a" : undefined}>Save estimate</Button></div>}
          {editingId === activeTask.id && estimateError && <p className="text-sm text-red-600 mt-2" data-layout-id={layoutEditingBuild ? "tasks-view-p-f50cc0" : undefined}>{estimateError}</p>}
          </div>
          </div>
          <DeadlineStatus task={activeTask} schedule={activeSchedule!} compact />
        </Card>
      )}
      <section className="task-browser" data-layout-id={layoutEditingBuild ? "tasks-view-task-browser-35e7ec" : undefined}>
      {navigation}
      <div className="workspace-frame" data-layout-transparent={layoutEditingBuild ? true : undefined} data-layout-id={layoutEditingBuild ? "tasks-workspace-frame" : undefined}>
      <div className="workspace-content" data-view={view} role="region" aria-label="Workspace" tabIndex={0} data-layout-id={layoutEditingBuild ? "tasks-view-workspace-c9efa5" : undefined}>
      {/* TODO: human review of the English task-management summary. */}
      <section className="task-management" data-workspace-view="tasks" aria-label="Tasks" hidden={view !== "tasks"} data-layout-id={layoutEditingBuild ? "tasks-view-tasks-a55dcc" : undefined}>
        <div className="tasks-toolbar" data-layout-id={layoutEditingBuild ? "tasks-view-tasks-toolbar-7b2828" : undefined}>
          <h2 data-layout-id={layoutEditingBuild ? "tasks-view-tasks-9e4a74" : undefined}>Tasks ({displayedCount})</h2>
          <TaskBrowserControls preferences={browser.preferences} warning={browser.warning??orderNotice} onChange={changeBrowser} onRestoreOrder={restoreOrder} />
          {/* TODO: human review of the English task-creation and Cancel labels. */}
          <details className="task-create" open={creating} onToggle={event => setCreating(event.currentTarget.open)} data-layout-id={layoutEditingBuild ? "tasks-view-task-create-a94999" : undefined}>
            <summary data-layout-id={layoutEditingBuild ? "tasks-view-add-task-c34aed" : undefined}>+ Add Task</summary>
        <div className="task-create-panel" data-layout-id={layoutEditingBuild ? "tasks-view-task-create-pane-27bff8" : undefined}><div className="task-create-form" data-layout-id={layoutEditingBuild ? "tasks-view-task-create-form-f29d3a" : undefined}>
          <textarea value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Task title" rows={2} className="task-title-input"  data-layout-id={layoutEditingBuild ? "tasks-view-task-title-input-3aca2f" : undefined}/>
          <select value={category} onChange={(event) => { setCategory(event.target.value as TaskCategory); }} data-layout-id={layoutEditingBuild ? "tasks-view-select-8c5633" : undefined}><option value="School">School</option><option value="Work">Work</option><option value="Personal">Personal</option></select>
          <Input type="text" value={estimate} onChange={setEstimate} placeholder="Estimate (e.g. 1h 30m)"  layoutId={layoutEditingBuild ? "tasks-view-input-81b8b7" : undefined}/>
          <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)}  data-layout-id={layoutEditingBuild ? "tasks-view-input-b5de81" : undefined}/>
          <input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)}  data-layout-id={layoutEditingBuild ? "tasks-view-input-a00e33" : undefined}/>
          <ExpectedEffortSelector value={expectedEffort} onChange={setExpectedEffort} />
          <div className="task-create-actions" data-layout-id={layoutEditingBuild ? "tasks-view-task-create-acti-67b65f" : undefined}><Button type="button" onClick={add} variant="primary" size="sm" layoutId={layoutEditingBuild ? "tasks-view-add-task-c1e81e" : undefined}>Add task</Button><button type="button" className="quick-adjust" onClick={() => setCreating(false)} data-layout-id={layoutEditingBuild ? "tasks-view-quick-adjust-588b4e" : undefined}>Cancel</button></div>
        </div>
        {estimate && parseDurationInput(estimate).error === null && <div data-layout-id={layoutEditingBuild ? "tasks-view-div-cd0d6d" : undefined}>{formatDuration(parseDurationInput(estimate).minutes ?? 0)}</div>}
        {estimateError && <p className="text-sm text-red-600 mt-2" data-layout-id={layoutEditingBuild ? "tasks-view-p-f50cc0" : undefined}>{estimateError}</p>}
          </div></details>
        </div>
        <nav className="task-periods" aria-label="Task due period" data-layout-id={layoutEditingBuild ? "tasks-view-task-due-period-1c48b2" : undefined}>{PERIODS.map(label=><button type="button" key={label} aria-pressed={period===label} onClick={()=>setPeriod(label)} data-layout-context={layoutEditingBuild ? label : undefined} data-layout-id={layoutEditingBuild ? "tasks-view-button-29cbc1" : undefined}>{label}</button>)}</nav>
        {store.pendingCategoryMigrationIds.length > 0 && <p className="text-sm text-orange-600 mb-2" data-layout-id={layoutEditingBuild ? "tasks-view-choose-a-categor-0ae76a" : undefined}>Choose a category for migrated tasks with legacy categories.</p>}
        {completedTask?.status === "completed" && <div className="task-completion-feedback" role="status" data-layout-id={layoutEditingBuild ? "tasks-view-task-completion-7f30b7" : undefined}>
          {completionFeedback(store, completedTask, now)}
          {completedTask.estimateMinutes !== null && <div data-layout-id={layoutEditingBuild ? "tasks-view-estimated-actual-4085f6" : undefined}>Estimated: {formatDuration(completedTask.estimateMinutes!)} · Actual focused work: {formatDuration(actualFocusMinutes(store, completedTask.id, now))}</div>}
        </div>}

        {displayedCount === 0 && <p className="text-sm text-gray-500" data-layout-id={layoutEditingBuild ? "tasks-view-no-tasks-match-t-31f97f" : undefined}>No tasks match these filters.</p>}
        <TaskPages resetKey={JSON.stringify([period,browserRevision])}>
          {groups.map(group=><section className="task-period-group" key={group.period} data-period={group.period} data-layout-id={layoutEditingBuild ? "tasks-view-task-period-grou-2e0bf1" : undefined}>
          {period === "All" && <h3 className="task-period-heading" data-layout-id={layoutEditingBuild ? "tasks-view-task-period-head-d38302" : undefined}>{group.period} ({group.tasks.length})</h3>}
          {group.tasks.map((task, index) => {
            const actual = actualFocusMinutes(store, task.id, now);
            const schedule = taskSchedule(task, actual, timerState, breakBalance, now);
            const list = `tasks:${group.period}`;
            const ids = group.tasks.map(item => item.id);
            const place=(source:string,after:boolean)=>orderTasks(moveBefore(ids,source,after?ids[index+1]??null:task.id));
            return (
              <div ref={orderTarget(list,place)} data-layout-instance={layoutEditingBuild ? task.id : undefined} key={task.id} className={`task-row ${store.activeTaskId === task.id ? "task-active" : ""} ${task.status === "completed" ? "task-completed" : ""}`} onDragLeave={clearOrderHint} onDragOver={event => orderDragOver(event,list)} onDrop={event => orderDrop(event,list,place)} data-layout-id={layoutEditingBuild ? "tasks-view-div-53fe2e" : undefined}>
                <OrderControls id={task.id} label={task.title} list={list} first={index === 0} last={index === group.tasks.length - 1} onMove={delta => orderTasks(moveBy(ids, task.id, delta))} />
                {/* TODO: human review of the specification-provided Active task label. */}
                <button type="button" className="task-select" onClick={() => select(task.id)} disabled={task.status === "completed"} aria-label={`Select ${task.title}`} data-layout-id={layoutEditingBuild ? "tasks-view-task-select-438eec" : undefined}>{store.activeTaskId === task.id ? <LayoutGraphic layoutId="tasks-view-active-task-bc2204"><svg viewBox="0 0 20 20" width="16" height="16" role="img" aria-label="Active task" fill="none" stroke="currentColor" strokeWidth="1.8" data-layout-id={layoutEditingBuild ? "tasks-view-active-task-bc2204" : undefined}><circle cx="10" cy="10" r="7" /><circle cx="10" cy="10" r="2" fill="currentColor" /></svg></LayoutGraphic> : ""}</button>
                <div className="flex-1 min-w-0" data-layout-id={layoutEditingBuild ? "tasks-view-flex-1-be5928" : undefined}>
                  {/* TODO: human review of the task summary labels supplied in the specification. */}
                  <details className="task-edit" open={expandedId === task.id} data-layout-id={layoutEditingBuild ? "tasks-view-task-edit-52e76e" : undefined}><summary aria-expanded={expandedId === task.id} onClick={event => { event.preventDefault(); setExpandedId(expandedId === task.id ? null : task.id); }} data-layout-id={layoutEditingBuild ? "tasks-view-summary-6945c2" : undefined}>
                    <span className="task-row-heading" data-layout-id={layoutEditingBuild ? "tasks-view-task-row-heading-bd2be4" : undefined}><strong className="task-title" title={task.title} data-layout-id={layoutEditingBuild ? "tasks-view-task-title-d7589d" : undefined}>{task.title}</strong><TaskScheduleBadge schedule={schedule} />{task.status !== "completed" && <CompactComplete task={task} onComplete={requestCompletion} busy={pendingIds.has(task.id)} />}<span data-layout-id={layoutEditingBuild ? "tasks-view-edit-72539d" : undefined}>Edit</span></span>
                    <span className="task-summary" title={`${task.category ?? ""} · Effort ${task.expectedEffort}/10 · ${effortLabel(task.expectedEffort)}`} data-layout-id={layoutEditingBuild ? "tasks-view-task-summary-23b0e6" : undefined}>{task.category} · Effort {task.expectedEffort}/10 · {effortLabel(task.expectedEffort)}</span>
                    <span className="task-compact-metrics" data-layout-id={layoutEditingBuild ? "tasks-view-task-compact-met-ad17fb" : undefined}><span className="task-focus-summary" data-layout-id={layoutEditingBuild ? "tasks-view-task-focus-summa-8ccf13" : undefined}>Focused {durationText(actual)}{task.estimateMinutes === null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}</span><TaskElapsed store={store} task={task} now={now}/><span className="task-due-summary" data-layout-id={layoutEditingBuild ? "tasks-view-task-due-summary-1c7275" : undefined}>{task.dueDate !== null && task.dueTime && <span className="task-due-time" data-layout-id={layoutEditingBuild ? "tasks-view-task-due-time-2fc505" : undefined}>{formatTaskTime(task.dueTime)}</span>}<span className="task-due-date" data-layout-id={layoutEditingBuild ? "tasks-view-task-due-date-28162d" : undefined}>{task.dueDate === null ? "No due date" : formatTaskDate(task.dueDate, true)}</span></span></span>
                  </summary>
                  <div className="task-detail-content" role="region" aria-label={`Task details: ${task.title}`} tabIndex={0} data-layout-id={layoutEditingBuild ? "tasks-view-task-detail-cont-37cbfd" : undefined}>
                  <AssignmentSource task={task}/><TaskProgress task={task} actual={actual} schedule={schedule} /><TaskElapsed store={store} task={task} now={now} details/>
                  <DeadlineStatus task={task} schedule={schedule} />
                  <button type="button" className="quick-adjust" onClick={() => { setEditingId(task.id); setEditEstimate(estimateView(store,task,now).remaining===null?"":formatDuration(estimateView(store,task,now).remaining!)); }} data-layout-id={layoutEditingBuild ? "tasks-view-quick-adjust-84c3f6" : undefined}>Edit estimate</button>
                  {editingId === task.id && <div className="task-estimate-editor" data-layout-id={layoutEditingBuild ? "tasks-view-task-estimate-ed-0dd5f2" : undefined}><Input value={editEstimate} onChange={setEditEstimate} placeholder="1h 30m"  layoutId={layoutEditingBuild ? "tasks-view-input-f34feb" : undefined}/><Button type="button" size="sm" onClick={() => saveEstimate(task)} layoutId={layoutEditingBuild ? "tasks-view-save-estimate-1274b9" : undefined}>Save estimate</Button><div data-layout-id={layoutEditingBuild ? "tasks-view-div-86c081" : undefined}>{parseDurationInput(editEstimate).error ?? formatDuration(parseDurationInput(editEstimate).minutes ?? 0)}</div></div>}
                  <TaskName name={task.title} onSave={name=>updateStore(setStore,previous=>renameTask(previous,task.id,name))}/>
                  <div className="task-edit-controls" data-layout-id={layoutEditingBuild ? "tasks-view-task-edit-contro-e2217a" : undefined}><select value={task.category ?? ""} onChange={(event) => { const value = event.target.value as TaskCategory; updateTask(task, { category: value, legacyCategory: null }); updateStore(setStore, (previous) => ({ ...previous, pendingCategoryMigrationIds: previous.pendingCategoryMigrationIds.filter((id) => id !== task.id) })); }} data-layout-id={layoutEditingBuild ? "tasks-view-select-23f158" : undefined}><option value="" disabled>Choose category</option>{TASK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select> <ExpectedEffortSelector value={task.expectedEffort} onChange={expectedEffort => updateTask(task, { expectedEffort })} /></div>
                  <div className="task-date-edit" data-layout-id={layoutEditingBuild ? "tasks-view-task-date-edit-c03bc4" : undefined}><input aria-label="Due date" type="date" value={task.dueDate ?? ""} onChange={(event) => updateTask(task, { dueDate: event.target.value || null })}  data-layout-id={layoutEditingBuild ? "tasks-view-due-date-927fb0" : undefined}/><input aria-label="Due time" type="time" value={task.dueTime ?? ""} onChange={(event) => updateTask(task, { dueTime: event.target.value || null })}  data-layout-id={layoutEditingBuild ? "tasks-view-due-time-55dbf5" : undefined}/></div>
                  {task.subtasks.length > 0 && <div className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "tasks-view-subtasks-complet-3af07f" : undefined}>{task.subtasks.filter((item) => item.completed).length} / {task.subtasks.length} subtasks complete</div>}
                  <div className="task-subtask-create flex gap-1 mt-1" data-layout-id={layoutEditingBuild ? "tasks-view-task-subtask-cre-c0ff6a" : undefined}><Input value={subtaskDrafts[task.id] ?? ""} onChange={(value) => setSubtaskDrafts((previous) => ({ ...previous, [task.id]: value }))} placeholder="Add subtask"  layoutId={layoutEditingBuild ? "tasks-view-input-8f3936" : undefined}/><button type="button" className="task-inline-action text-xs" data-tone="accent" onClick={() => addSubtask(task)} data-layout-id={layoutEditingBuild ? "tasks-view-task-inline-acti-d33d1f" : undefined}>Add</button></div>
                  <SubtaskList task={task} onRename={(id,title)=>updateStore(setStore,previous=>renameSubtask(previous,task.id,id,title,Date.now()))} onToggle={id=>updateTask(task,{subtasks:task.subtasks.map(item=>item.id===id?{...item,completed:!item.completed}:item)})} onOrder={ids=>updateStore(setStore,previous=>reorderSubtasks(previous,task.id,ids,Date.now()))}/>
                  <div className="flex flex-wrap gap-1 justify-end" data-layout-id={layoutEditingBuild ? "tasks-view-flex-wrap-3945a9" : undefined}>
                  {task.status === "completed" && <button type="button" className="task-inline-action text-xs" data-tone="accent" onClick={() => complete(task)} data-layout-id={layoutEditingBuild ? "tasks-view-task-inline-acti-ce213d" : undefined}>Reopen</button>}
                  <button type="button" className="task-inline-action text-xs text-red-600" onClick={() => remove(task)} data-layout-id={layoutEditingBuild ? "tasks-view-task-inline-acti-19e0d6" : undefined}>Delete</button>
                  </div>
                  </div>
                  </details>
                </div>
              </div>
            );
          })}</section>)}
        </TaskPages>
      </section>
      {children}
      </div>
      </div>
      </section>
    </section>
  );
}

function TaskProgress({ task, actual, schedule }: { task: TaskRecord; actual: number; schedule: TaskSchedule }) {
  const percentage = task.estimateMinutes && task.estimateMinutes > 0 ? (actual / task.estimateMinutes) * 100 : null;
  const fill = Math.min(100, percentage ?? 0);
  const { margin } = schedule;
  // Hue interpolates red/orange/yellow/green at 0/60/120/240 minutes of projected margin.
  const hue = margin === null ? undefined : Math.min(120, Math.max(0, margin / 2));
  return <div className="mt-2" data-layout-id={layoutEditingBuild ? "task-progress-div-3fa64b" : undefined}><div className="text-sm text-gray-600" data-layout-id={layoutEditingBuild ? "task-progress-focused-ffb0c1" : undefined}>Focused: {durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}{percentage != null && ` (${Math.round(percentage)}%)`} <InfoHelp label="About Focused Time" text="Focused Time is the actual duration, independent of estimates."  layoutId={layoutEditingBuild ? "task-progress-info-help-86c161" : undefined}/></div><div className="task-progress-track" role="progressbar" aria-label="Focused Time" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage === null ? undefined : fill} data-layout-id={layoutEditingBuild ? "task-progress-task-progress-tr-1f4bbc" : undefined}><div className="task-progress-fill" data-scheduled={margin !== null} style={{ width: `${fill}%`, "--schedule-hue": hue } as React.CSSProperties}  data-layout-id={layoutEditingBuild ? "task-progress-task-progress-fi-244ff5" : undefined}/></div>{task.estimateMinutes != null && actual > task.estimateMinutes && <div className="text-xs text-orange-600 mt-1" data-layout-id={layoutEditingBuild ? "task-progress-over-estimate-7cc6c7" : undefined}>{durationText(actual - task.estimateMinutes)} over estimate</div>}</div>;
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
  return <button type="button" className="task-complete" disabled={busy} aria-busy={busy} onClick={activate} aria-label="Complete" title="Complete" data-layout-id={layoutEditingBuild ? "compact-complet-complete-236249" : undefined}><span className="task-complete-state" aria-hidden="true" data-layout-id={layoutEditingBuild ? "compact-complet-task-complete-st-b81987" : undefined}>Incomplete</span><span className="task-complete-action" aria-hidden="true" data-layout-id={layoutEditingBuild ? "compact-complet-task-complete-ac-c02ac4" : undefined}>Complete</span></button>;
}

function TaskScheduleBadge({ schedule }: { schedule: TaskSchedule }) {
  return <span className="task-schedule-badge" data-status={schedule.tone} data-layout-id={layoutEditingBuild ? "task-schedule-b-task-schedule-ba-2793e6" : undefined}>{schedule.label}</span>;
}

function DeadlineStatus({ task, schedule, compact = false }: { task: TaskRecord; schedule: TaskSchedule; compact?: boolean }) {
  const { projected, margin } = schedule;
  return <div className="active-task-schedule" data-layout-id={layoutEditingBuild ? "deadline-status-active-task-sche-ff7a53" : undefined}>
    <dl className="task-deadline-metadata" data-layout-id={layoutEditingBuild ? "deadline-status-task-deadline-me-9e2efd" : undefined}>
      <div data-layout-id={layoutEditingBuild ? "deadline-status-div-251771" : undefined}><dt data-layout-id={layoutEditingBuild ? "deadline-status-due-99650a" : undefined}>Due</dt><dd title={task.dueDate ? `${formatTaskDate(task.dueDate, true)}${task.dueTime ? ` at ${formatTaskTime(task.dueTime)}` : ""}` : undefined} data-layout-id={layoutEditingBuild ? "deadline-status-dd-bad6c5" : undefined}>{task.dueDate ? `${formatTaskDate(task.dueDate, !compact)}${task.dueTime ? ` at ${formatTaskTime(task.dueTime)}` : ""}` : "—"}</dd></div>
      <div data-layout-id={layoutEditingBuild ? "deadline-status-div-9b21d0" : undefined}><dt data-layout-id={layoutEditingBuild ? "deadline-status-projected-ce43e6" : undefined}>Projected<InfoHelp label="Projected" text="When you're expected to finish based on your current pace."  layoutId={layoutEditingBuild ? "deadline-status-info-help-fdefa8" : undefined}/></dt><dd data-layout-id={layoutEditingBuild ? "deadline-status-dd-698c49" : undefined}>{projected === null && task.estimateMinutes !== null ? "Off Duty" : formatEta(projected)}</dd></div>
      <div data-layout-id={layoutEditingBuild ? "deadline-status-div-b1bc3c" : undefined}><dt data-layout-id={layoutEditingBuild ? "deadline-status-margin-539766" : undefined}>Margin<InfoHelp label="Margin" text="How much time is left between your projected finish and the deadline. Negative means you're projected to finish late."  layoutId={layoutEditingBuild ? "deadline-status-info-help-5c352a" : undefined}/></dt><dd data-layout-id={layoutEditingBuild ? "deadline-status-dd-61b325" : undefined}>{margin === null ? "n/a" : `${margin < 0 ? "-" : "+"}${durationText(Math.abs(margin))}`}</dd></div>
    </dl>
  </div>;
}

function DashboardWorkspace({ store, setStore, timerState, breakBalance, now }: { store: ProductivityStore;setStore:React.Dispatch<React.SetStateAction<ProductivityStore>>; timerState:TimerState; breakBalance: number; now: number }) {
  const [section, setSection] = useState<"overview" | "analytics" | "achievements">("overview");
  return <><nav className="dashboard-sections" aria-label="Dashboard sections" data-layout-id={layoutEditingBuild ? "dashboard-works-dashboard-sectio-e3fa96" : undefined}>
    {(["overview", "analytics", "achievements"] as const).map(id => <button key={id} type="button" className="quick-adjust" aria-pressed={section === id} onClick={() => setSection(id)} data-layout-context={layoutEditingBuild ? id : undefined} data-layout-id={layoutEditingBuild ? "dashboard-works-quick-adjust-bb0689" : undefined}>{id === "overview" ? "Overview" : id==='analytics'?"Analytics":"Achievements"}</button>)}
  </nav>{section === "overview" ? <section aria-label="Dashboard overview" data-layout-id={layoutEditingBuild ? "dashboard-works-dashboard-overvi-e55dd8" : undefined}><DashboardView store={store} breakBalance={breakBalance} now={now} /></section> : section==='achievements'?<Achievements store={store} setStore={setStore} now={now}/>: <AnalyticsView store={store} timerState={timerState} breakBalance={breakBalance} now={now} />}</>;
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
  return <Card layoutId={layoutEditingBuild ? "dashboard-view-card-130754" : undefined}><CardHeader layoutId={layoutEditingBuild ? "dashboard-view-today-24e28f" : undefined}>Today</CardHeader><div className="metric-grid" data-layout-id={layoutEditingBuild ? "dashboard-view-metric-grid-639fb8" : undefined}><Metric label="Focus today" value={`${durationText(todayFocus)} / ${durationText(goal)}`} /><Metric label="Focus intervals today" value={String(segments.filter((segment) => dayKey(segment.startedAt) === today).length)} /><Metric label="Break balance" value={formatMinutes(breakBalance)} /><Metric label="Completed today" value={String(completedToday)} /><Metric label="Active days" value={String(days.length)} /></div><div className="task-progress-track mt-4" data-layout-id={layoutEditingBuild ? "dashboard-view-task-progress-tr-4008fa" : undefined}><div className="task-progress-fill" style={{ width: `${goal > 0 ? Math.min(100, todayFocus / goal * 100) : 0}%` }}  data-layout-id={layoutEditingBuild ? "dashboard-view-task-progress-fi-b6cd0d" : undefined}/></div><div className="text-xs text-gray-500 mt-1" data-layout-id={layoutEditingBuild ? "dashboard-view-daily-focus-goal-358d37" : undefined}>Daily focus goal: {durationText(goal)}</div><div className="mt-4 text-sm" data-layout-id={layoutEditingBuild ? "dashboard-view-div-a15987" : undefined}><strong data-layout-id={layoutEditingBuild ? "dashboard-view-due-today-ccb9b3" : undefined}>Due today:</strong> {dueToday.length}</div><div className="mt-1 text-sm text-red-600" data-layout-id={layoutEditingBuild ? "dashboard-view-div-091413" : undefined}><strong data-layout-id={layoutEditingBuild ? "dashboard-view-overdue-861cba" : undefined}>Overdue:</strong> {overdue.length}</div><div className="mt-5 text-sm text-gray-600" data-layout-id={layoutEditingBuild ? "dashboard-view-div-dc71e8" : undefined}>{breakBalance < -5 ? "Regularly exceeding earned break time" : breakBalance > 5 ? "Taking substantially less rest than earned" : "Approximately balanced"}</div></Card>;
}

// TODO: human review of manual accounting labels and the timed-segment chart explanation.
function useAnalyticsSummary(store: ProductivityStore, start: number | null, now: number) {
  const history = useMemo(() => prepareBreakHistory(store), [store.timelineEvents, store.sessionHistory, store.timerEvents, store.manualEntries, store.manualWalletCleared, store.sessionCorrections, store.economy, store.walletReset,store.achievements?.milestones]);
  const minute = Math.floor(now / 60000);
  const debt = useMemo(() => summarizeBreakHistory(history, start, Math.max(now, Date.now())), [history, start, minute]);
  return useMemo(() => buildAnalyticsSummary(store, start, Math.max(now, Date.now()), debt), [store, start, minute, debt]);
}
function AnalyticsView({ store, timerState, breakBalance, now }: { store: ProductivityStore; timerState:TimerState; breakBalance:number; now: number }) {
  const [range, setRange] = useState<Range>("7d");
  const start = rangeStart(range, new Date(now));
  const segments = focusSegmentsInRange(store, start, now);
  const summary = useAnalyticsSummary(store, start, now);
  const turnaround=taskTurnaround(store,start,now);
  const total = summary.focus.totalMinutes;
  const taskRows = summary.tasks.filter((row) => row.minutes > 0).map((row) => ({ task: store.tasks.find((task) => task.id === row.taskId) ?? { title: row.label, id: row.taskId ?? "no-task", estimateMinutes: null, expectedEffort: null }, actual: row.minutes, sessions: row.sessions }));
  const byCategory = new Map(summary.tasks.reduce((groups, row) => groups.set(row.category, (groups.get(row.category) ?? 0) + row.minutes), new Map<string, number>()));
  const hours = Array.from({ length: 24 }, (_, hour) => segments.filter((segment) => new Date(segment.startedAt).getHours() === hour).reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0));
  return <Card className="analytics-workspace" layoutId={layoutEditingBuild ? "analytics-view-analytics-worksp-b7f43c" : undefined}><CardHeader layoutId={layoutEditingBuild ? "analytics-view-analytics-237019" : undefined}>Analytics</CardHeader>
    <DebtOverview store={store} state={timerState} balance={breakBalance} now={now}/>
    <nav className="analytics-ranges flex flex-wrap gap-1 mb-4" aria-label="Analytics time range" data-layout-id={layoutEditingBuild ? "analytics-view-analytics-time-r-89b126" : undefined}>{(["today", "7d", "30d", "month", "year", "all"] as Range[]).map(item => <button type="button" key={item} aria-pressed={range === item} className={`quick-adjust ${range === item ? "quick-adjust-selected" : ""}`} onClick={() => setRange(item)} data-layout-context={layoutEditingBuild ? item : undefined} data-layout-id={layoutEditingBuild ? "analytics-view-button-2ef6b4" : undefined}>{{ today: "Today", "7d": "7d", "30d": "30d", month: "Month", year: "Year", all: "All" }[item]}</button>)}</nav>
    <section className="analytics-section" aria-label="At-a-glance" data-layout-id={layoutEditingBuild ? "analytics-view-at-a-glance-9ab7ec" : undefined}><h3 data-layout-id={layoutEditingBuild ? "analytics-view-at-a-glance-cccffa" : undefined}>At-a-glance</h3><div className="analytics-metrics" data-layout-id={layoutEditingBuild ? "analytics-view-analytics-metric-f488a9" : undefined}>
      <Metric label="Total focus" value={durationText(total)} /><Metric label="Focus intervals" value={String(segments.length)} /><Metric label="Average interval" value={durationText(summary.focus.averageMinutes)} /><Metric label="Longest interval" value={durationText(Math.max(0, ...segments.map(segment => (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000)))} />
    </div></section>
    <section className="analytics-section" aria-label="Work patterns" data-layout-id={layoutEditingBuild ? "analytics-view-work-patterns-fffb01" : undefined}><h3 data-layout-id={layoutEditingBuild ? "analytics-view-work-patterns-2bae27" : undefined}>Work patterns</h3><div className="analytics-metrics" data-layout-id={layoutEditingBuild ? "analytics-view-analytics-metric-99fcd9" : undefined}><Metric label="Away time" value={durationText(summary.away.totalMinutes)} /><Metric label="Away share" value={`${summary.away.shareOfTrackedTime.toFixed(0)}%`} /><Metric label="Pauses" value={String(summary.pauses.count)} /><Metric label="Resumes" value={String(summary.pauses.resumeCount)} /><Metric label="Task switches" value={String(summary.switching.count)} /></div>
      <BehaviorScorePanel days={store.behaviorDays ?? []} />
      <h4 data-layout-id={layoutEditingBuild ? "analytics-view-time-of-day-719d26" : undefined}>Time of day <InfoHelp label="Time of day" text="Shows when your timed focused Work happened during the selected period."  layoutId={layoutEditingBuild ? "analytics-view-info-help-355987" : undefined}/></h4><div className="hour-bars" data-layout-id={layoutEditingBuild ? "analytics-view-hour-bars-93874d" : undefined}>{hours.map((minutes, hour) => <div key={hour} className="hour-bar" aria-label={hourLabel(hour)} title={`${hourLabel(hour)} ${durationText(minutes)}`} data-layout-context={layoutEditingBuild ? hour : undefined} data-layout-id={layoutEditingBuild ? "analytics-view-hour-bar-1fe2b8" : undefined}><div style={{ height: `${Math.min(100, minutes / Math.max(1, ...hours) * 100)}%` }}  data-layout-id={layoutEditingBuild ? "analytics-view-div-02cd84" : undefined}/><span data-layout-id={layoutEditingBuild ? "analytics-view-span-4b62ae" : undefined}>{hourLabel(hour)}</span></div>)}</div>
    </section>
    <section className="analytics-section" aria-label="Break & Wallet" data-layout-id={layoutEditingBuild ? "analytics-view-break-wallet-55b1a1" : undefined}><h3 data-layout-id={layoutEditingBuild ? "analytics-view-break-amp-wallet-8077bc" : undefined}>Break &amp; Wallet</h3><div className="analytics-metrics" data-layout-id={layoutEditingBuild ? "analytics-view-analytics-metric-954823" : undefined}><Metric label="Manual focus" value={durationText(summary.manual.focusMinutes)} /><Metric label="Manual Break" value={durationText(summary.manual.breakMinutes)} /></div><AnalyticsDetails id="wallet-history" label="Break and debt history"><BreakAnalyticsPanel data={summary.debt} /></AnalyticsDetails><BreakReasonMetrics reasons={summary.breakReasons}/></section>
    <RewardAnalytics store={store} from={start} to={now} />
    <section className="analytics-section" aria-label="Task performance" data-layout-id={layoutEditingBuild ? "analytics-view-task-performance-93036c" : undefined}><h3 data-layout-id={layoutEditingBuild ? "analytics-view-task-performance-39f98f" : undefined}>Task performance</h3><div className="analytics-metrics" data-layout-id={layoutEditingBuild ? "analytics-view-analytics-metric-651163" : undefined}><Metric label="Tasks completed" value={String(store.tasks.filter(task => task.status === "completed" && task.completedAt && Date.parse(task.completedAt) <= now && (start === null || Date.parse(task.completedAt) >= start)).length)} /><Metric label="Over estimate" value={String(summary.estimates.completedOverEstimate)} /><Metric label="Under estimate" value={String(summary.estimates.completedUnderEstimate)} /></div>
      <div className="analytics-metrics" data-task-turnaround data-layout-id={layoutEditingBuild ? "analytics-view-analytics-metric-58fc7a" : undefined}><Metric label="Average task active-duty turnaround" value={turnaround.average===null ? "Unavailable":durationText(turnaround.average)}/><Metric label="Focused / Elapsed share" value={turnaround.focusedShare===null ? "Unavailable":`${Math.round(turnaround.focusedShare*100)}%`}/><Metric label="Elapsed vs Estimate" value={turnaround.elapsedEstimate===null ? "Unavailable":`${turnaround.elapsedEstimate.toFixed(2)}×`}/></div><p className="text-xs" data-layout-id={layoutEditingBuild ? "analytics-view-elapsed-coverage-b3e3e5" : undefined}>Elapsed coverage: {turnaround.known}/{turnaround.completed} <InfoHelp label="Elapsed" text="How much active-duty time passed between first genuinely starting this task and completing it, excluding Off Duty." layoutId={layoutEditingBuild ? "analytics-view-info-help-e20a53" : undefined}/></p>
      <AnalyticsDetails id="focus-by-task" label="Focus by task" initialOpen>{taskRows.length === 0 ? <p className="text-sm text-gray-500" data-layout-id={layoutEditingBuild ? "analytics-view-not-enough-histo-be9b4b" : undefined}>Not enough history yet</p> : taskRows.map(({ task, actual, sessions }) => <div key={task.id} className="analytics-task-row text-sm border-b border-gray-100 py-1" data-layout-id={layoutEditingBuild ? "analytics-view-analytics-task-r-7207de" : undefined}><span data-layout-id={layoutEditingBuild ? "analytics-view-interval-f022ff" : undefined}>{task.title} · {sessions} interval{sessions === 1 ? "" : "s"}{task.expectedEffort !== null && ` · Expected Effort: ${task.expectedEffort}/10`}</span><span data-layout-id={layoutEditingBuild ? "analytics-view-span-783168" : undefined}>{durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} · ${actual > task.estimateMinutes ? `${durationText(actual - task.estimateMinutes)} over` : `${durationText(task.estimateMinutes - actual)} under`}`}</span></div>)}</AnalyticsDetails>
      <h4 data-layout-id={layoutEditingBuild ? "analytics-view-focus-by-categor-121b5d" : undefined}>Focus by category</h4>{Array.from(byCategory).map(([category, minutes]) => <div key={category} className="analytics-category-row text-sm border-b border-gray-100 py-1" data-layout-context={layoutEditingBuild ? category : undefined} data-layout-id={layoutEditingBuild ? "analytics-view-analytics-catego-44f50f" : undefined}><span data-layout-id={layoutEditingBuild ? "analytics-view-span-56b01c" : undefined}>{category}</span><span data-layout-id={layoutEditingBuild ? "analytics-view-543543" : undefined}>{durationText(minutes)} · {total ? Math.round(minutes / total * 100) : 0}%</span><progress max={Math.max(1, total)} value={minutes} aria-label={category}  data-layout-id={layoutEditingBuild ? "analytics-view-progress-8f991c" : undefined}/></div>)}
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
  return <><Card layoutId={layoutEditingBuild ? "task-history-vi-card-d99a89" : undefined}><CardHeader layoutId={layoutEditingBuild ? "task-history-vi-task-history-f5b67b" : undefined}>Task history</CardHeader>
    {/* TODO: human review of completed-task archive labels supplied in the specification. */}
    <div className="completed-task-archive" data-layout-id={layoutEditingBuild ? "task-history-vi-completed-task-a-ff5cb7" : undefined}>{completed.map(task => <div key={task.id} className="completed-task-row" data-layout-id={layoutEditingBuild ? "task-history-vi-completed-task-r-f7e641" : undefined}>
      <div data-layout-id={layoutEditingBuild ? "task-history-vi-div-a2877f" : undefined}><strong data-layout-id={layoutEditingBuild ? "task-history-vi-strong-7fe5be" : undefined}>{task.title}</strong><div className="task-summary" data-layout-id={layoutEditingBuild ? "task-history-vi-task-summary-94c089" : undefined}>{task.category} · Effort {task.expectedEffort}/10 · {effortLabel(task.expectedEffort)} · {task.completedAt && new Date(task.completedAt).toLocaleString()}</div>
      <div className="task-summary" data-layout-id={layoutEditingBuild ? "task-history-vi-task-summary-0af2dc" : undefined}>Focused {durationText(actualFocusMinutes(store, task.id, now))}{task.estimateMinutes === null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}{task.dueDate ? ` · Due ${formatTaskDate(task.dueDate, true)}` : ""} · {task.subtasks.filter(item => item.completed).length} / {task.subtasks.length} subtasks complete</div><TaskElapsed store={store} task={task} now={now} details/></div><details data-layout-id={layoutEditingBuild ? "productivityhub-details-7a56e7a0" : undefined}><summary data-layout-id={layoutEditingBuild ? "productivityhub-summary-4124af4f" : undefined}>Edit name</summary><TaskName name={task.title} onSave={name=>updateStore(setStore,previous=>renameTask(previous,task.id,name))}/>{task.subtasks.map(child=><TaskName key={child.id} label={'Subtask name: '+child.title} name={child.title} onSave={title=>updateStore(setStore,previous=>renameSubtask(previous,task.id,child.id,title,Date.now()))}/>)}</details>
      <button type="button" className="quick-adjust" onClick={() => reopen(task.id)} data-layout-id={layoutEditingBuild ? "task-history-vi-quick-adjust-cfbcfd" : undefined}>Reopen Task</button>
    </div>)}</div></Card>
    <Card layoutId={layoutEditingBuild ? "task-history-vi-card-44af93" : undefined}><CardHeader layoutId={layoutEditingBuild ? "task-history-vi-task-focus-histo-2720d6" : undefined}>Task focus history</CardHeader><div className="flex flex-wrap gap-2 mb-3" data-layout-id={layoutEditingBuild ? "task-history-vi-flex-wrap-272f46" : undefined}><select value={taskFilter} onChange={(event) => setTaskFilter(event.target.value)} data-layout-id={layoutEditingBuild ? "task-history-vi-select-84387a" : undefined}><option value="">All tasks</option><option value="__none">No task</option>{store.tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} data-layout-id={layoutEditingBuild ? "task-history-vi-select-edca1b" : undefined}><option value="">All categories</option>{TASK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select><label className="text-xs" data-layout-id={layoutEditingBuild ? "task-history-vi-from-304413" : undefined}>From <input type="date" value={from} onChange={(event) => setFrom(event.target.value)}  data-layout-id={layoutEditingBuild ? "task-history-vi-input-be2e1e" : undefined}/></label><label className="text-xs" data-layout-id={layoutEditingBuild ? "task-history-vi-to-d6f919" : undefined}>To <input type="date" value={to} onChange={(event) => setTo(event.target.value)}  data-layout-id={layoutEditingBuild ? "task-history-vi-input-a306ca" : undefined}/></label></div>{segments.length === 0 ? <p className="text-sm text-gray-500" data-layout-id={layoutEditingBuild ? "task-history-vi-no-task-focus-hi-a94d96" : undefined}>No task focus history yet.</p> : <div className="space-y-1" data-layout-id={layoutEditingBuild ? "task-history-vi-div-e39bf0" : undefined}>{segments.map((segment, index) => { const task = store.tasks.find((item) => item.id === segment.taskId); const minutes = (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000; return <div key={`${segment.startedAt}-${index}`} className="flex flex-col sm:flex-row sm:justify-between text-sm border-b border-gray-100 py-1" data-layout-id={layoutEditingBuild ? "task-history-vi-flex-col-067735" : undefined}><span data-layout-id={layoutEditingBuild ? "task-history-vi-span-c33630" : undefined}>{task?.title ?? "No task"}{task?.category ? ` · ${task.category}` : ""}</span><span className="text-gray-500" data-layout-id={layoutEditingBuild ? "task-history-vi-3db5ce" : undefined}>{new Date(segment.startedAt).toLocaleString()} · {durationText(minutes)} <input aria-label="Interval tags" className="ml-1 w-28" placeholder="tag1, tag2" value={(segment.tags ?? []).join(", ")} onChange={(event) => updateSegment(segment, { tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) })}  data-layout-id={layoutEditingBuild ? "task-history-vi-interval-tags-229aa2" : undefined}/></span></div>; })}</div>}</Card></>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="metric" data-layout-context={layoutEditingBuild ? label : undefined} data-layout-id={layoutEditingBuild ? "metric-div-0898e5" : undefined}><div className="text-lg font-semibold" data-layout-id={layoutEditingBuild ? "metric-div-6ba993" : undefined}>{value}</div><div className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "metric-div-9058ef" : undefined}>{label}</div></div>; }

