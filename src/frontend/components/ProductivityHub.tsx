/** @jsxImportSource react */

import React, { useEffect, useMemo, useState } from "react";
import type { TaskCategory, TaskPriority, TaskRecord, TimerState } from "../../shared/types.ts";
import { formatMinutes, formatTaskDate, formatTaskTime, taskDeadlineTimestamp } from "../../shared/utils.ts";
import { buildAnalyticsSummary, buildAnalysisLines } from "../utils/analytics-engine.ts";
import { Card, CardHeader } from "./Card.tsx";
import { Button } from "./Button.tsx";
import { Input } from "./ui/index.ts";
import { HistoryView } from "./HistoryView.tsx";
import { BehaviorScorePanel } from "./BehaviorScorePanel.tsx";
import { ManualHistory } from "./ManualAccounting.tsx";
import {
  appendProductivityEvent,
  actualFocusMinutes,
  createTask,
  focusSegmentsWithOpen,
  parseDurationInput,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  saveProductivity,
  switchTask,
  type ProductivityStore,
} from "../utils/productivity.ts";

import { prepareBreakHistory, summarizeBreakHistory } from "../utils/break-analytics.ts";
import { BreakAnalyticsPanel } from "./BreakAnalyticsPanel.tsx";
import { manualTotals, manualWork } from "../utils/manual-accounting.ts";

interface ProductivityHubProps {
  store: ProductivityStore;
  setStore: React.Dispatch<React.SetStateAction<ProductivityStore>>;
  timerState: TimerState;
  breakBalance: number;
  historyVersion?: number;
}

type View = "tasks" | "dashboard" | "analytics" | "history" | "taskHistory" | "timeline";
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
  return minutes <= 0 ? "0m" : formatMinutes(minutes);
}

function projectedFinish(task: TaskRecord, actual: number, state: TimerState, balance: number, now: number): number | null {
  if (task.estimateMinutes == null) return null;
  if (state.mode === "off_duty") return null;
  const projectionTime = state.mode === "tracking_paused" ? state.trackingPausedAt! : now;
  const remaining = Math.max(task.estimateMinutes - actual, 0);
  if (remaining === 0) return projectionTime;

  const futureBreak = remaining * state.breakFraction;
  const availableBreak = Math.max(0, balance + futureBreak);
  return projectionTime + (remaining + availableBreak) * 60000;
}

function updateStore(setStore: ProductivityHubProps["setStore"], update: (store: ProductivityStore) => ProductivityStore): void {
  setStore((previous) => {
    const next = update(previous);
    saveProductivity(next);
    return next;
  });
}

export function ProductivityHub({ store, setStore, timerState, breakBalance, historyVersion = 0 }: ProductivityHubProps) {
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
    const todayFocus = focusSegmentsWithOpen(store, now)
      .filter((segment) => dayKey(segment.startedAt) === today)
      .reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0);
    const alreadyRecorded = store.timelineEvents.some((event) => event.type === "goal_reached" && event.metadata?.date === today);
    if (todayFocus < store.dailyGoalMinutes || alreadyRecorded) return;
    updateStore(setStore, (previous) => appendProductivityEvent(previous, "goal_reached", now, { date: today, goalMinutes: store.dailyGoalMinutes }));
  }, [store.dailyGoalMinutes, store.timelineEvents.length, now]);

  const activeTask = store.tasks.find((task) => task.id === store.activeTaskId) ?? null;
  const activeActual = activeTask ? actualFocusMinutes(store, activeTask.id, now) : 0;

  return (
    <TasksView store={store} setStore={setStore} timerState={timerState} breakBalance={breakBalance} now={now} activeTask={activeTask} activeActual={activeActual} view={view}
      navigation={<nav className="productivity-nav" aria-label="Workspace views">
        {([
          ["tasks", "Tasks"],
          ["analytics", "Analytics"],
          ["history", "History"],
          ["dashboard", "Dashboard"],
          ["taskHistory", "Task history"],
          ["timeline", "Timeline"],
        ] as Array<[View, string]>).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setView(id)} aria-pressed={view === id} className={view === id ? "productivity-nav-active" : ""}>{label}</button>
        ))}
      </nav>}
    >
      {view === "dashboard" && <div data-workspace-view="dashboard"><DashboardView store={store} breakBalance={breakBalance} now={now} /></div>}
      {view === "analytics" && <div data-workspace-view="analytics"><AnalyticsView store={store} now={now} /><DataAnalysisPanel store={store} now={now} /></div>}
      {view === "history" && <div data-workspace-view="history"><HistoryView refreshKey={historyVersion + (store.manualEntries ?? []).reduce((sum, entry) => sum + entry.revision + 1, 0)} /><Card><ManualHistory store={store} /></Card></div>}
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
    check_in_logged: "Logged manual check-in",
    break_balance_changed: "Break balance changed",
    debt_began: "Debt began",
    debt_repaid: "Debt repaid",
    checkpoint_reached: "Focus checkpoint reached",
  };
  return <Card><CardHeader>Timeline</CardHeader>{events.length === 0 ? <p className="text-sm text-gray-500">Not enough history yet</p> : <div className="space-y-1">{events.map((event) => <div key={event.id} className="flex justify-between gap-2 text-sm border-b border-gray-100 py-1"><span>{labels[event.type] ?? event.type}{event.metadata?.checkpointMinutes ? `: ${event.metadata.checkpointMinutes}m` : ""}</span><span className="text-gray-500 whitespace-nowrap">{new Date(event.timestamp).toLocaleString()}</span></div>)}</div>}</Card>;
}

function TasksView({ store, setStore, timerState, breakBalance, now, activeTask, activeActual, view, navigation, children }: ProductivityHubProps & { now: number; activeTask: TaskRecord | null; activeActual: number; view: View; navigation: React.ReactNode; children: React.ReactNode }) {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TaskCategory>("Personal");
  const [estimate, setEstimate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [estimateError, setEstimateError] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [sortBy, setSortBy] = useState("created");
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEstimate, setEditEstimate] = useState("");

  const add = () => {
    if (!title.trim()) return;
    const parsed = parseDurationInput(estimate);
    if (parsed.error) { setEstimateError(parsed.error); return; }
    const task = createTask(title, category, parsed.minutes, { dueDate: dueDate || null, dueTime: dueTime || null, priority });
    updateStore(setStore, (previous) => appendProductivityEvent({ ...previous, tasks: [...previous.tasks, task], activeTaskId: previous.activeTaskId ?? task.id }, "task_changed", Date.now(), { oldTaskId: previous.activeTaskId, newTaskId: previous.activeTaskId ?? task.id }));
    setTitle(""); setCategory("Personal"); setEstimate(""); setDueDate(""); setDueTime(""); setPriority("Medium"); setEstimateError("");
    setCreating(false);
  };

  const select = (taskId: string) => updateStore(setStore, (previous) => switchTask(previous, taskId, Date.now(), timerState.mode === "working"));
  const complete = (task: TaskRecord) => updateStore(setStore, (previous) => {
    const completing = task.status !== "completed";
    const updated = { ...previous, tasks: previous.tasks.map((item) => item.id === task.id ? { ...item, status: completing ? "completed" as const : "open" as const, completedAt: completing ? new Date().toISOString() : null } : item) };
    const recorded = appendProductivityEvent(updated, completing ? "task_completed" : "task_reopened", Date.now(), { taskId: task.id });
    return completing && previous.activeTaskId === task.id
      ? switchTask(recorded, null, Date.now(), timerState.mode === "working")
      : recorded;
  });
  const remove = (task: TaskRecord) => updateStore(setStore, (previous) => {
    const committed = previous.activeTaskId === task.id
      ? switchTask(previous, null, Date.now(), timerState.mode === "working")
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
  const updateTask = (task: TaskRecord, patch: Partial<TaskRecord>) => updateStore(setStore, (previous) => ({ ...previous, tasks: previous.tasks.map((item) => item.id === task.id ? { ...item, ...patch } : item) }));
  const addSubtask = (task: TaskRecord) => {
    const subtaskTitle = subtaskDrafts[task.id]?.trim();
    if (!subtaskTitle) return;
    updateTask(task, { subtasks: [...task.subtasks, { id: crypto.randomUUID(), title: subtaskTitle, completed: false, order: task.subtasks.length }] });
    setSubtaskDrafts((previous) => ({ ...previous, [task.id]: "" }));
  };
  const visibleTasks = store.tasks.filter((task) => task.status === "open" && (!categoryFilter || task.category === categoryFilter) && (!priorityFilter || task.priority === priorityFilter)).sort((left, right) => {
    if (sortBy === "priority") return TASK_PRIORITIES.indexOf(right.priority) - TASK_PRIORITIES.indexOf(left.priority);
    if (sortBy === "due") return (left.dueDate ?? "9999").localeCompare(right.dueDate ?? "9999");
    if (sortBy === "estimate") return (right.estimateMinutes ?? 0) - (left.estimateMinutes ?? 0);
    if (sortBy === "actual") return actualFocusMinutes(store, right.id, now) - actualFocusMinutes(store, left.id, now);
    return right.createdAt.localeCompare(left.createdAt);
  });

  return (
    <section className="productivity-shell">
      {activeTask && (
        <Card className="active-task-panel">
          <div className="active-task-heading"><CardHeader>Active task</CardHeader><TaskScheduleBadge task={activeTask} projected={projectedFinish(activeTask, activeActual, timerState, breakBalance, now)} now={now} /></div>
          <div className="text-lg font-semibold">{activeTask.title}</div>
          {activeTask.category && <div className="text-xs text-gray-500">{activeTask.category}</div>}
          <TaskProgress task={activeTask} actual={activeActual} projected={projectedFinish(activeTask, activeActual, timerState, breakBalance, now)} now={now} />
          <DeadlineStatus task={activeTask} projected={projectedFinish(activeTask, activeActual, timerState, breakBalance, now)} now={now} />
          <div className="flex flex-wrap gap-1 mt-3">
            {[-30, -15, 15, 30].map((delta) => <button key={delta} type="button" onClick={() => adjustEstimate(activeTask, delta)} className="quick-adjust">{delta > 0 ? "+" : ""}{delta}m</button>)}
            <button type="button" className="quick-adjust" onClick={() => { setEditingId(activeTask.id); setEditEstimate(activeTask.estimateMinutes == null ? "" : String(activeTask.estimateMinutes)); }}>Edit estimate</button>
          </div>
          {editingId === activeTask.id && <div className="flex gap-2 mt-2"><Input type="text" value={editEstimate} onChange={setEditEstimate} placeholder="e.g. 1h 30m" /><Button type="button" size="sm" onClick={() => saveEstimate(activeTask)}>Save estimate</Button></div>}
          {editingId === activeTask.id && estimateError && <p className="text-sm text-red-600 mt-2">{estimateError}</p>}
        </Card>
      )}
      {navigation}
      <div className="workspace-content" data-view={view} role="region" aria-label="Workspace" tabIndex={0}>
      {/* TODO: human review of the English task-management summary. */}
      <section className="task-management" data-workspace-view="tasks" aria-label="Tasks" hidden={view !== "tasks"}>
        <div className="tasks-toolbar">
          <h2>Tasks ({store.tasks.filter(task => task.status === "open").length})</h2>
          {/* TODO: human review of the English task-creation and Cancel labels. */}
          <details className="task-create" open={creating} onToggle={event => setCreating(event.currentTarget.open)}>
            <summary>+ Add Task</summary>
        <div className="task-create-form">
          <textarea value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Task title" rows={2} className="task-title-input" />
          <select value={category} onChange={(event) => setCategory(event.target.value as TaskCategory)}><option value="School">School</option><option value="Work">Work</option><option value="Personal">Personal</option></select>
          <Input type="text" value={estimate} onChange={setEstimate} placeholder="Estimate (e.g. 1h 30m)" />
          <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          <input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} />
          <select value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}><option>Low</option><option>Medium</option><option>High</option></select>
          <div className="task-create-actions"><Button type="button" onClick={add} variant="primary" size="sm">Add task</Button><button type="button" className="quick-adjust" onClick={() => setCreating(false)}>Cancel</button></div>
        </div>
        {estimateError && <p className="text-sm text-red-600 mt-2">{estimateError}</p>}
          </details>
        </div>
        {store.pendingCategoryMigrationIds.length > 0 && <p className="text-sm text-orange-600 mb-2">Choose a category for migrated tasks with legacy categories.</p>}
        <div className="task-filters"><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option>{TASK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select><select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}><option value="">All priorities</option>{TASK_PRIORITIES.map((item) => <option key={item}>{item}</option>)}</select><select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="created">Newest</option><option value="priority">Priority</option><option value="due">Due date</option><option value="estimate">Estimate</option><option value="actual">Actual focus</option></select></div>
        {visibleTasks.length === 0 && <p className="text-sm text-gray-500">No tasks yet.</p>}
        <div className="space-y-2 task-list-window" role="region" aria-label="Task list" tabIndex={0}>
          {visibleTasks.map((task) => {
            const actual = actualFocusMinutes(store, task.id, now);
            return (
              <div key={task.id} className={`task-row ${store.activeTaskId === task.id ? "task-active" : ""} ${task.status === "completed" ? "task-completed" : ""}`}>
                <button type="button" className="task-select" onClick={() => select(task.id)} disabled={task.status === "completed"} aria-label={`Select ${task.title}`}>{store.activeTaskId === task.id ? "*" : ""}</button>
                <div className="flex-1 min-w-0">
                  {/* TODO: human review of the task summary labels supplied in the specification. */}
                  <strong className="task-title">{task.title}</strong>
                  <div className="task-summary">{task.category} · {task.priority}</div>
                  <TaskProgress task={task} actual={actual} projected={projectedFinish(task, actual, timerState, breakBalance, now)} now={now} />
                  <TaskScheduleBadge task={task} projected={projectedFinish(task, actual, timerState, breakBalance, now)} now={now} />
                  {task.dueDate && <div className="task-summary">{formatTaskDate(task.dueDate, true)}{task.dueTime ? ` · ${formatTaskTime(task.dueTime)}` : ""}</div>}
                  <details className="task-edit"><summary>Edit</summary>
                  <textarea value={task.title} onChange={(event) => updateTask(task, { title: event.target.value })} rows={2} className="task-title-input" />
                  <div className="text-xs text-gray-500"><select value={task.category ?? ""} onChange={(event) => { const value = event.target.value as TaskCategory; updateTask(task, { category: value, legacyCategory: null }); updateStore(setStore, (previous) => ({ ...previous, pendingCategoryMigrationIds: previous.pendingCategoryMigrationIds.filter((id) => id !== task.id) })); }}><option value="" disabled>Choose category</option>{TASK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select> <select value={task.priority} onChange={(event) => updateTask(task, { priority: event.target.value as TaskPriority })}><option>Low</option><option>Medium</option><option>High</option></select> · Focused {durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}</div>
                  <div className="task-date-edit"><input aria-label="Due date" type="date" value={task.dueDate ?? ""} onChange={(event) => updateTask(task, { dueDate: event.target.value || null })} /><input aria-label="Due time" type="time" value={task.dueTime ?? ""} onChange={(event) => updateTask(task, { dueTime: event.target.value || null })} /></div>
                  {task.subtasks.length > 0 && <div className="text-xs text-gray-500">{task.subtasks.filter((item) => item.completed).length} / {task.subtasks.length} subtasks complete</div>}
                  <div className="flex gap-1 mt-1"><Input value={subtaskDrafts[task.id] ?? ""} onChange={(value) => setSubtaskDrafts((previous) => ({ ...previous, [task.id]: value }))} placeholder="Add subtask" /><button type="button" className="text-xs" onClick={() => addSubtask(task)}>Add</button></div>
                  {task.subtasks.map((subtask) => <label key={subtask.id} className="block text-xs text-gray-600"><input type="checkbox" checked={subtask.completed} onChange={() => updateTask(task, { subtasks: task.subtasks.map((item) => item.id === subtask.id ? { ...item, completed: !item.completed } : item) })} /> {subtask.title}</label>)}
                  </details>
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                  <button type="button" className="text-xs" onClick={() => complete(task)}>{task.status === "completed" ? "Reopen" : "Complete"}</button>
                  <button type="button" className="text-xs text-red-600" onClick={() => remove(task)}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      {children}
      </div>
    </section>
  );
}

function TaskProgress({ task, actual, projected, now }: { task: TaskRecord; actual: number; projected: number | null; now: number }) {
  const percentage = task.estimateMinutes && task.estimateMinutes > 0 ? (actual / task.estimateMinutes) * 100 : null;
  const { margin } = taskSchedule(task, projected, now);
  // Hue interpolates red/orange/yellow/green at 0/60/120/240 minutes of projected margin.
  const hue = margin === null ? undefined : Math.min(120, Math.max(0, margin / 2));
  return <div className="mt-2"><div className="text-sm text-gray-600">Focused: {durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}{percentage != null && ` (${Math.round(percentage)}%)`}</div>{percentage != null && <div className="task-progress-track"><div className="task-progress-fill" data-scheduled={margin !== null} style={{ width: `${Math.min(100, percentage)}%`, "--schedule-hue": hue } as React.CSSProperties} /></div>}{task.estimateMinutes != null && actual > task.estimateMinutes && <div className="text-xs text-orange-600 mt-1">{durationText(actual - task.estimateMinutes)} over estimate</div>}</div>;
}

// TODO: human review of the canonical schedule labels supplied in the specification.
function taskSchedule(task: TaskRecord, projected: number | null, now: number) {
  const deadline = task.dueDate ? taskDeadlineTimestamp(task.dueDate, task.dueTime) : null;
  const margin = deadline === null || projected === null ? null : (deadline - projected) / 60000;
  const tone = deadline === null ? "neutral" : now > deadline || projected !== null && projected > deadline ? "past-due" : projected === null ? "neutral" : margin! <= 120 ? "tight" : "on-track";
  const label = deadline === null ? "No due date" : { "past-due": "Past due", tight: "Tight", "on-track": "On track", neutral: "Upcoming" }[tone];
  return { tone, label, margin };
}

function TaskScheduleBadge({ task, projected, now }: { task: TaskRecord; projected: number | null; now: number }) {
  const schedule = taskSchedule(task, projected, now);
  return <span className="task-schedule-badge" data-status={schedule.tone}>{schedule.label}</span>;
}

function DeadlineStatus({ task, projected, now }: { task: TaskRecord; projected: number | null; now: number }) {
  const { margin } = taskSchedule(task, projected, now);
  return <div className="active-task-schedule">
    <dl className="task-deadline-metadata">
      <div><dt>Due</dt><dd>{task.dueDate ? `${formatTaskDate(task.dueDate, true)}${task.dueTime ? ` at ${formatTaskTime(task.dueTime)}` : ""}` : "—"}</dd></div>
      <div><dt>Projected</dt><dd>{projected === null && task.estimateMinutes !== null ? "Off Duty" : formatEta(projected)}</dd></div>
      <div><dt>Margin</dt><dd>{margin === null ? "n/a" : `${margin < 0 ? "-" : "+"}${durationText(Math.abs(margin))}`}</dd></div>
    </dl>
  </div>;
}

function DashboardView({ store, breakBalance, now }: { store: ProductivityStore; breakBalance: number; now: number }) {
  const segments = focusSegmentsWithOpen(store, now);
  const today = dayKey(now);
  const todayFocus = segments.filter((segment) => dayKey(segment.startedAt) === today).reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0) + manualTotals(store, today, today).focusMinutes;
  const goal = store.dailyGoalMinutes;
  const completedToday = store.tasks.filter((task) => task.status === "completed" && task.completedAt && dayKey(task.completedAt) === today).length;
  const days = Array.from(new Set([...segments.map(segment => dayKey(segment.startedAt)), ...manualWork(store, null, today).map(entry => entry.date)]));
  const dueToday = store.tasks.filter((task) => task.status === "open" && task.dueDate === today);
  const overdue = store.tasks.filter((task) => task.status === "open" && task.dueDate && task.dueDate < today);
  return <Card><CardHeader>Today</CardHeader><div className="metric-grid"><Metric label="Focus today" value={`${durationText(todayFocus)} / ${durationText(goal)}`} /><Metric label="Focus intervals today" value={String(segments.filter((segment) => dayKey(segment.startedAt) === today).length)} /><Metric label="Break balance" value={formatMinutes(breakBalance)} /><Metric label="Completed today" value={String(completedToday)} /><Metric label="Active days" value={String(days.length)} /></div><div className="task-progress-track mt-4"><div className="task-progress-fill" style={{ width: `${goal > 0 ? Math.min(100, todayFocus / goal * 100) : 0}%` }} /></div><div className="text-xs text-gray-500 mt-1">Daily focus goal: {durationText(goal)}</div><div className="mt-4 text-sm"><strong>Due today:</strong> {dueToday.length ? dueToday.map((task) => task.title).join(", ") : "none"}</div><div className="mt-1 text-sm text-red-600"><strong>Overdue:</strong> {overdue.length ? overdue.map((task) => task.title).join(", ") : "none"}</div><div className="mt-5 text-sm text-gray-600">{breakBalance < -5 ? "Regularly exceeding earned break time" : breakBalance > 5 ? "Taking substantially less rest than earned" : "Approximately balanced"}</div></Card>;
}

// TODO: human review of manual accounting labels and the timed-segment chart explanation.
function useAnalyticsSummary(store: ProductivityStore, start: number | null, now: number) {
  const history = useMemo(() => prepareBreakHistory(store), [store.timelineEvents, store.sessionHistory, store.timerEvents, store.manualEntries, store.manualWalletCleared]);
  const minute = Math.floor(now / 60000);
  const debt = useMemo(() => summarizeBreakHistory(history, start, Math.max(now, Date.now())), [history, start, minute]);
  return useMemo(() => buildAnalyticsSummary(store, start, Math.max(now, Date.now()), debt), [store, start, minute, debt]);
}
function AnalyticsView({ store, now }: { store: ProductivityStore; now: number }) {
  const [range, setRange] = useState<Range>("7d");
  const start = rangeStart(range, new Date(now));
  const segments = focusSegmentsWithOpen(store, now).filter((segment) => start == null || Date.parse(segment.startedAt) >= start);
  const summary = useAnalyticsSummary(store, start, now);
  const total = summary.focus.totalMinutes;
  const taskRows = summary.tasks.filter((row) => row.minutes > 0).map((row) => ({ task: store.tasks.find((task) => task.id === row.taskId) ?? { title: row.label, id: row.taskId ?? "no-task", estimateMinutes: null }, actual: row.minutes, sessions: row.sessions }));
  const byCategory = new Map(summary.tasks.reduce((groups, row) => groups.set(row.category, (groups.get(row.category) ?? 0) + row.minutes), new Map<string, number>()));
  const hours = Array.from({ length: 24 }, (_, hour) => segments.filter((segment) => new Date(segment.startedAt).getHours() === hour).reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0));
   return <Card><CardHeader>Analytics</CardHeader><div className="flex flex-wrap gap-1 mb-4">{(["today", "7d", "30d", "month", "year", "all"] as Range[]).map((item) => <button type="button" key={item} className={`quick-adjust ${range === item ? "quick-adjust-selected" : ""}`} onClick={() => setRange(item)}>{item}</button>)}</div><div className="analytics-metrics"><Metric label="Total focus" value={durationText(total)} /><Metric label="Focus intervals" value={String(segments.length)} /><Metric label="Average interval" value={durationText(summary.focus.averageMinutes)} /><Metric label="Longest interval" value={durationText(Math.max(0, ...segments.map((segment) => (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000)))} /><Metric label="Manual focus" value={durationText(summary.manual.focusMinutes)} /><Metric label="Manual Break" value={durationText(summary.manual.breakMinutes)} /><Metric label="Away time" value={durationText(summary.away.totalMinutes)} /><Metric label="Away share" value={`${summary.away.shareOfTrackedTime.toFixed(0)}%`} /></div><BreakAnalyticsPanel data={summary.debt} /><BehaviorScorePanel days={store.behaviorDays ?? []} /><h4 className="text-sm font-semibold mt-5 mb-2">Focus by task</h4>{taskRows.length === 0 ? <p className="text-sm text-gray-500">Not enough history yet</p> : taskRows.map(({ task, actual, sessions }) => <div key={task.id} className="flex justify-between text-sm border-b border-gray-100 py-1"><span>{task.title} · {sessions} interval{sessions === 1 ? "" : "s"}</span><span>{durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} · ${actual > task.estimateMinutes ? `${durationText(actual - task.estimateMinutes)} over` : `${durationText(task.estimateMinutes - actual)} under`}`}</span></div>)}<h4 className="text-sm font-semibold mt-5 mb-2">Focus by category</h4>{Array.from(byCategory).map(([category, minutes]) => <div key={category} className="flex justify-between text-sm border-b border-gray-100 py-1"><span>{category}</span><span>{durationText(minutes)} · {total ? Math.round(minutes / total * 100) : 0}%</span></div>)}<h4 className="text-sm font-semibold mt-5 mb-2">Time of day</h4><div className="hour-bars">{hours.map((minutes, hour) => <div key={hour} className="hour-bar" title={`${hour}:00 ${durationText(minutes)}`}><div style={{ height: `${Math.min(100, minutes / Math.max(1, ...hours) * 100)}%` }} /><span>{hour}</span></div>)}</div><div className="text-xs text-gray-500 mt-3">Time-of-day chart includes timed segments only. Pause is neither focus nor break.</div></Card>;
}

function DataAnalysisPanel({ store, now }: { store: ProductivityStore; now: number }) {
  const [open, setOpen] = useState(false);
  const summary = useAnalyticsSummary(store, null, now);
  const lines = buildAnalysisLines(summary);
  return <Card><CardHeader>Analyze My Data</CardHeader><Button type="button" size="sm" onClick={() => setOpen((value) => !value)}>{open ? "Hide analysis" : "Analyze My Data"}</Button>{open && <div className="analysis-box mt-3">{lines.map((line) => <p key={line}>{line}</p>)}</div>}</Card>;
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
  const updateSegment = (segment: typeof segments[number], patch: Partial<typeof segment>) => updateStore(setStore, (previous) => ({ ...previous, segments: previous.segments.map((item) => item.startedAt === segment.startedAt && item.endedAt === segment.endedAt ? { ...item, ...patch } : item) }));
  const completed = store.tasks.filter(task => task.status === "completed" && (!taskFilter || task.id === taskFilter) &&
    (!categoryFilter || task.category === categoryFilter) && (!from || (task.completedAt ?? "") >= from) &&
    (!to || (task.completedAt ?? "").slice(0, 10) <= to)).sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const reopen = (id: string) => updateStore(setStore, previous => appendProductivityEvent({ ...previous,
    tasks: previous.tasks.map(task => task.id === id ? { ...task, status: "open" as const } : task),
  }, "task_reopened", Date.now(), { taskId: id }));
  return <><Card><CardHeader>Task history</CardHeader>
    {/* TODO: human review of completed-task archive labels supplied in the specification. */}
    <div className="completed-task-archive">{completed.map(task => <div key={task.id} className="completed-task-row">
      <div><strong>{task.title}</strong><div className="task-summary">{task.category} · {task.priority} · {task.completedAt && new Date(task.completedAt).toLocaleString()}</div>
      <div className="task-summary">Focused {durationText(actualFocusMinutes(store, task.id, now))}{task.estimateMinutes === null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}{task.dueDate ? ` · Due ${formatTaskDate(task.dueDate, true)}` : ""} · {task.subtasks.filter(item => item.completed).length} / {task.subtasks.length} subtasks complete</div></div>
      <button type="button" className="quick-adjust" onClick={() => reopen(task.id)}>Reopen Task</button>
    </div>)}</div></Card>
    <Card><CardHeader>Task focus history</CardHeader><div className="flex flex-wrap gap-2 mb-3"><select value={taskFilter} onChange={(event) => setTaskFilter(event.target.value)}><option value="">All tasks</option><option value="__none">No task</option>{store.tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option>{TASK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select><label className="text-xs">From <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label className="text-xs">To <input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>{segments.length === 0 ? <p className="text-sm text-gray-500">No task focus history yet.</p> : <div className="space-y-1">{segments.map((segment, index) => { const task = store.tasks.find((item) => item.id === segment.taskId); const minutes = (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000; return <div key={`${segment.startedAt}-${index}`} className="flex flex-col sm:flex-row sm:justify-between text-sm border-b border-gray-100 py-1"><span>{task?.title ?? "No task"}{task?.category ? ` · ${task.category}` : ""}</span><span className="text-gray-500">{new Date(segment.startedAt).toLocaleString()} · {durationText(minutes)} <input aria-label="Interval tags" className="ml-1 w-28" placeholder="tag1, tag2" value={(segment.tags ?? []).join(", ")} onChange={(event) => updateSegment(segment, { tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) })} /></span></div>; })}</div>}</Card></>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="metric"><div className="text-lg font-semibold">{value}</div><div className="text-xs text-gray-500">{label}</div></div>; }

