/** @jsxImportSource react */

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { AppearanceMode, TaskCategory, TaskPriority, TaskRecord, TimerState } from "../../shared/types.ts";
import { formatMinutes, formatTaskDate, formatTaskTime, taskDeadlineTimestamp } from "../../shared/utils.ts";
import { buildAnalyticsSummary, buildAnalysisLines } from "../utils/analytics-engine.ts";
import { readLocalRecords } from "../utils/local-records.ts";
import { Card, CardHeader } from "./Card.tsx";
import { Button } from "./Button.tsx";
import { Input } from "./ui/index.ts";
import {
  appendProductivityEvent,
  actualFocusMinutes,
  createTask,
  focusSegmentsWithOpen,
  hasCheckedInToday,
  longestManualStreak,
  logCheckIn,
  manualStreakLength,
  parseDurationInput,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  saveProductivity,
  switchTask,
  type ProductivityStore,
} from "../utils/productivity.ts";

interface ProductivityHubProps {
  store: ProductivityStore;
  setStore: React.Dispatch<React.SetStateAction<ProductivityStore>>;
  timerState: TimerState;
  breakBalance: number;
}

type View = "tasks" | "dashboard" | "analytics" | "history" | "timeline" | "export" | "appearance";
type Range = "today" | "7d" | "30d" | "month" | "year" | "all";

function dayKey(value: string | number | Date): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatEta(timestamp: number | null): string {
  if (timestamp == null) return "Set an estimate to calculate";
  return new Date(timestamp).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function rangeStart(range: Range, now = new Date()): number | null {
  const start = new Date(now);
  if (range === "today") start.setHours(0, 0, 0, 0);
  if (range === "7d") start.setDate(start.getDate() - 6);
  if (range === "30d") start.setDate(start.getDate() - 29);
  if (range === "year") start.setMonth(0, 1), start.setHours(0, 0, 0, 0);
  return range === "all" ? null : start.getTime();
}

function durationText(minutes: number): string {
  return minutes <= 0 ? "0m" : formatMinutes(minutes);
}

function projectedFinish(task: TaskRecord, actual: number, state: TimerState, balance: number, now: number): number | null {
  if (task.estimateMinutes == null) return null;
  if (state.mode === "off_duty") return null;
  const remaining = Math.max(task.estimateMinutes - actual, 0);
  if (remaining === 0) return now;

  const futureBreak = remaining * state.breakFraction;
  const availableBreak = Math.max(0, balance + futureBreak);
  return now + (remaining + availableBreak) * 60000;
}

function updateStore(setStore: ProductivityHubProps["setStore"], update: (store: ProductivityStore) => ProductivityStore): void {
  setStore((previous) => {
    const next = update(previous);
    saveProductivity(next);
    return next;
  });
}

export function ProductivityHub({ store, setStore, timerState, breakBalance }: ProductivityHubProps) {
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
    <section className="productivity-shell">
      <nav className="productivity-nav" aria-label="Productivity sections">
        {([
          ["tasks", "Tasks"],
          ["dashboard", "Dashboard"],
          ["analytics", "Analytics"],
          ["history", "Task history"],
          ["timeline", "Timeline"],
          ["export", "Export"],
          ["appearance", "Appearance"],
        ] as Array<[View, string]>).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setView(id)} className={view === id ? "productivity-nav-active" : ""}>{label}</button>
        ))}
      </nav>
      {view === "tasks" && (
        <TasksView store={store} setStore={setStore} timerState={timerState} breakBalance={breakBalance} now={now} activeTask={activeTask} activeActual={activeActual} />
      )}
      {view === "dashboard" && <DashboardView store={store} setStore={setStore} timerState={timerState} breakBalance={breakBalance} now={now} />}
      {view === "analytics" && <><AnalyticsView store={store} timerState={timerState} breakBalance={breakBalance} now={now} /><DataAnalysisPanel store={store} breakBalance={breakBalance} now={now} /></>}
      {view === "history" && <TaskHistoryView store={store} setStore={setStore} now={now} />}
      {view === "timeline" && <LocalTimelineView store={store} />}
      {view === "export" && <ExportView store={store} setStore={setStore} timerState={timerState} />}
      {view === "appearance" && <AppearanceView store={store} setStore={setStore} />}
    </section>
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

function TasksView({ store, setStore, timerState, breakBalance, now, activeTask, activeActual }: ProductivityHubProps & { now: number; activeTask: TaskRecord | null; activeActual: number }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TaskCategory>("Personal");
  const [estimate, setEstimate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [estimateError, setEstimateError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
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
    updateStore(setStore, (previous) => ({ ...previous, tasks: [...previous.tasks, task], activeTaskId: previous.activeTaskId ?? task.id }));
    setTitle(""); setCategory("Personal"); setEstimate(""); setDueDate(""); setDueTime(""); setPriority("Medium"); setEstimateError("");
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
  const visibleTasks = store.tasks.filter((task) => (statusFilter === "all" || task.status === statusFilter) && (!categoryFilter || task.category === categoryFilter) && (!priorityFilter || task.priority === priorityFilter)).sort((left, right) => {
    if (sortBy === "priority") return TASK_PRIORITIES.indexOf(right.priority) - TASK_PRIORITIES.indexOf(left.priority);
    if (sortBy === "due") return (left.dueDate ?? "9999").localeCompare(right.dueDate ?? "9999");
    if (sortBy === "estimate") return (right.estimateMinutes ?? 0) - (left.estimateMinutes ?? 0);
    if (sortBy === "actual") return right.actualFocusMinutes - left.actualFocusMinutes;
    return right.createdAt.localeCompare(left.createdAt);
  });

  return (
    <div className="space-y-4">
      {activeTask && (
        <Card className="active-task-panel">
          <CardHeader>Active task</CardHeader>
          <div className="text-lg font-semibold">{activeTask.title}</div>
          {activeTask.category && <div className="text-xs text-gray-500">{activeTask.category}</div>}
          <TaskProgress task={activeTask} actual={activeActual} />
          <DeadlineStatus task={activeTask} projected={projectedFinish(activeTask, activeActual, timerState, breakBalance, now)} now={now} />
          <div className="flex flex-wrap gap-1 mt-3">
            {[-30, -15, 15, 30].map((delta) => <button key={delta} type="button" onClick={() => adjustEstimate(activeTask, delta)} className="quick-adjust">{delta > 0 ? "+" : ""}{delta}m</button>)}
            <button type="button" className="quick-adjust" onClick={() => { setEditingId(activeTask.id); setEditEstimate(activeTask.estimateMinutes == null ? "" : String(activeTask.estimateMinutes)); }}>Edit estimate</button>
          </div>
        </Card>
      )}
      <Card>
        <CardHeader>Add task</CardHeader>
        <div className="grid gap-2 sm:grid-cols-4">
          <textarea value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Task title" rows={3} className="task-title-input" />
          <select value={category} onChange={(event) => setCategory(event.target.value as TaskCategory)}><option value="School">School</option><option value="Work">Work</option><option value="Personal">Personal</option></select>
          <Input type="text" value={estimate} onChange={setEstimate} placeholder="Estimate (e.g. 1h 30m)" />
          <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          <input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} />
          <select value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}><option>Low</option><option>Medium</option><option>High</option></select>
          <Button type="button" onClick={add} variant="primary">Add task</Button>
        </div>
        {estimateError && <p className="text-sm text-red-600 mt-2">{estimateError}</p>}
      </Card>
      <Card>
        <CardHeader>Tasks</CardHeader>
        {store.pendingCategoryMigrationIds.length > 0 && <p className="text-sm text-orange-600 mb-2">Choose a category for migrated tasks with legacy categories.</p>}
        <div className="flex flex-wrap gap-2 mb-3"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All completion</option><option value="open">Incomplete</option><option value="completed">Completed</option></select><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option>{TASK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select><select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}><option value="">All priorities</option>{TASK_PRIORITIES.map((item) => <option key={item}>{item}</option>)}</select><select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="created">Newest</option><option value="priority">Priority</option><option value="due">Due date</option><option value="estimate">Estimate</option><option value="actual">Actual focus</option></select></div>
        {store.tasks.length === 0 && <p className="text-sm text-gray-500">No tasks yet.</p>}
        <div className="space-y-2">
          {visibleTasks.map((task) => {
            const actual = actualFocusMinutes(store, task.id, now);
            return (
              <div key={task.id} className={`task-row ${store.activeTaskId === task.id ? "task-active" : ""} ${task.status === "completed" ? "task-completed" : ""}`}>
                <button type="button" className="task-select" onClick={() => select(task.id)} disabled={task.status === "completed"} aria-label={`Select ${task.title}`}>{store.activeTaskId === task.id ? "*" : ""}</button>
                <div className="flex-1 min-w-0">
                  <textarea value={task.title} onChange={(event) => updateTask(task, { title: event.target.value })} rows={2} className="task-title-input" />
                  <div className="text-xs text-gray-500"><select value={task.category ?? ""} onChange={(event) => { const value = event.target.value as TaskCategory; updateTask(task, { category: value, legacyCategory: null }); updateStore(setStore, (previous) => ({ ...previous, pendingCategoryMigrationIds: previous.pendingCategoryMigrationIds.filter((id) => id !== task.id) })); }}><option value="" disabled>Choose category</option>{TASK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select> <select value={task.priority} onChange={(event) => updateTask(task, { priority: event.target.value as TaskPriority })}><option>Low</option><option>Medium</option><option>High</option></select> Â· Focused {durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}</div>
                  <div className="flex flex-wrap gap-1 text-xs text-gray-500"><input type="date" value={task.dueDate ?? ""} onChange={(event) => updateTask(task, { dueDate: event.target.value || null })} /><input type="time" value={task.dueTime ?? ""} onChange={(event) => updateTask(task, { dueTime: event.target.value || null })} />{task.dueDate && <span>Due {formatTaskDate(task.dueDate)}{task.dueTime ? ` • ${formatTaskTime(task.dueTime)}` : ""}</span>}<span className="deadline-label">{getDeadlineLabel(task, now)}</span></div>
                  {task.estimateMinutes != null && <div className="task-progress-track"><div className="task-progress-fill" style={{ width: `${Math.min(100, (actual / task.estimateMinutes) * 100)}%` }} /></div>}
                  {task.subtasks.length > 0 && <div className="text-xs text-gray-500">{task.subtasks.filter((item) => item.completed).length} / {task.subtasks.length} subtasks complete</div>}
                  <div className="flex gap-1 mt-1"><Input value={subtaskDrafts[task.id] ?? ""} onChange={(value) => setSubtaskDrafts((previous) => ({ ...previous, [task.id]: value }))} placeholder="Add subtask" /><button type="button" className="text-xs" onClick={() => addSubtask(task)}>Add</button></div>
                  {task.subtasks.map((subtask) => <label key={subtask.id} className="block text-xs text-gray-600"><input type="checkbox" checked={subtask.completed} onChange={() => updateTask(task, { subtasks: task.subtasks.map((item) => item.id === subtask.id ? { ...item, completed: !item.completed } : item) })} /> {subtask.title}</label>)}
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                  <button type="button" className="text-xs" onClick={() => complete(task)}>{task.status === "completed" ? "Reopen" : "Complete"}</button>
                  <button type="button" className="text-xs text-red-600" onClick={() => remove(task)}>Delete</button>
                </div>
                {editingId === task.id && <div className="basis-full flex gap-2"><Input type="text" value={editEstimate} onChange={setEditEstimate} placeholder="e.g. 1h 30m" /><Button type="button" size="sm" onClick={() => saveEstimate(task)}>Save estimate</Button></div>}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function TaskProgress({ task, actual }: { task: TaskRecord; actual: number }) {
  const percentage = task.estimateMinutes && task.estimateMinutes > 0 ? (actual / task.estimateMinutes) * 100 : null;
  return <div className="mt-2"><div className="text-sm text-gray-600">Focused: {durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} estimated`}{percentage != null && ` (${Math.round(percentage)}%)`}</div>{percentage != null && <div className="task-progress-track"><div className="task-progress-fill" style={{ width: `${Math.min(100, percentage)}%` }} /></div>}{task.estimateMinutes != null && actual > task.estimateMinutes && <div className="text-xs text-orange-600 mt-1">{durationText(actual - task.estimateMinutes)} over estimate</div>}</div>;
}

const DEADLINE_LIMITED_MARGIN_MINUTES = 30;
const DEADLINE_AT_RISK_MARGIN_MINUTES = 120;

function getDeadlineLabel(task: TaskRecord, now: number): string {
  if (!task.dueDate) return "No Due Date";
  const deadline = taskDeadlineTimestamp(task.dueDate, task.dueTime);
  if (task.status === "completed") return task.completedAt && Date.parse(task.completedAt) <= deadline ? "Completed On Time" : "Completed Late";
  if (now > deadline) return "Overdue";
  return new Date(deadline).toDateString() === new Date(now).toDateString() ? "Due Today" : "Upcoming";
}

function DeadlineStatus({ task, projected, now }: { task: TaskRecord; projected: number | null; now: number }) {
  if (!task.dueDate) return <div className="text-sm text-gray-600 mt-2">Projected finish: {formatEta(projected)}</div>;
  const deadline = taskDeadlineTimestamp(task.dueDate, task.dueTime);
  const margin = projected == null ? null : (deadline - projected) / 60000;
  const deadlineStatus = task.status === "completed"
    ? task.completedAt && Date.parse(task.completedAt) <= deadline ? "Completed On Time" : "Completed Late"
    : now > deadline ? "Overdue" : new Date(deadline).toDateString() === new Date(now).toDateString() ? "Due Today" : "Upcoming";
  const status = task.status === "open" && now > deadline
    ? "Overdue"
    : projected != null && projected > deadline
    ? "Projected past deadline"
    : margin != null && margin <= DEADLINE_LIMITED_MARGIN_MINUTES
    ? "Limited margin"
    : margin != null && margin <= DEADLINE_AT_RISK_MARGIN_MINUTES
    ? "At risk"
    : "On track";
  return <div className="text-sm text-gray-600 mt-2"><strong>{deadlineStatus}</strong> Â· Due {formatTaskDate(task.dueDate, true)}{task.dueTime ? ` at ${formatTaskTime(task.dueTime)}` : ""} Â· Projected finish: {formatEta(projected)} Â· Margin: {margin == null ? "n/a" : durationText(Math.abs(margin))} Â· <span>{status}</span></div>;
}

function DashboardView({ store, setStore: setStoreForDashboard, timerState, breakBalance, now }: { store: ProductivityStore; setStore: ProductivityHubProps["setStore"]; timerState: TimerState; breakBalance: number; now: number }) {
  const segments = focusSegmentsWithOpen(store, now);
  const today = dayKey(now);
  const todayFocus = segments.filter((segment) => dayKey(segment.startedAt) === today).reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0);
  const goal = store.dailyGoalMinutes;
  const completedToday = store.tasks.filter((task) => task.status === "completed" && task.completedAt && dayKey(task.completedAt) === today).length;
  const days = Array.from(new Set(segments.map((segment) => dayKey(segment.startedAt))));
  const currentStreak = streakLength(segments, now, goal);
  const longestStreak = longestStreakLength(segments, goal);
  const checkedIn = hasCheckedInToday(store);
  const dueToday = store.tasks.filter((task) => task.status === "open" && task.dueDate === today);
  const overdue = store.tasks.filter((task) => task.status === "open" && task.dueDate && task.dueDate < today);
  return <Card><CardHeader>Today</CardHeader><div className="metric-grid"><Metric label="Focus today" value={`${durationText(todayFocus)} / ${durationText(goal)}`} /><Metric label="Sessions today" value={String(segments.filter((segment) => dayKey(segment.startedAt) === today).length)} /><Metric label="Break balance" value={formatMinutes(breakBalance)} /><Metric label="Goal streak" value={`${currentStreak} day${currentStreak === 1 ? "" : "s"}`} /><Metric label="Longest goal streak" value={`${longestStreak} day${longestStreak === 1 ? "" : "s"}`} /><Metric label="Completed today" value={String(completedToday)} /><Metric label="Active days" value={String(days.length)} /></div><div className="task-progress-track mt-4"><div className="task-progress-fill" style={{ width: `${goal > 0 ? Math.min(100, todayFocus / goal * 100) : 0}%` }} /></div><div className="text-xs text-gray-500 mt-1">Daily focus goal: {durationText(goal)}</div><div className="mt-4 text-sm"><strong>Due today:</strong> {dueToday.length ? dueToday.map((task) => task.title).join(", ") : "none"}</div><div className="mt-1 text-sm text-red-600"><strong>Overdue:</strong> {overdue.length ? overdue.map((task) => task.title).join(", ") : "none"}</div><div className="mt-4 flex flex-wrap items-center gap-2"><Button type="button" size="sm" onClick={() => updateStore(setStoreForDashboard, (previous) => logCheckIn(previous))} disabled={checkedIn}>{checkedIn ? "Today logged" : "Log Today"}</Button><span className="text-sm text-gray-600">Check-in streak: {manualStreakLength(store)} days Â· longest {longestManualStreak(store)}</span></div><div className="mt-5 text-sm text-gray-600">{breakBalance < -5 ? "Regularly exceeding earned break time" : breakBalance > 5 ? "Taking substantially less rest than earned" : "Approximately balanced"}</div><div className="mt-4 text-xs text-gray-500">Goal streaks require the configured focus goal. Check-in streaks are manual and separate.</div></Card>;
}

function AnalyticsView({ store, timerState, breakBalance, now }: { store: ProductivityStore; timerState: TimerState; breakBalance: number; now: number }) {
  const [range, setRange] = useState<Range>("7d");
  const start = rangeStart(range, new Date(now));
  const segments = focusSegmentsWithOpen(store, now).filter((segment) => start == null || Date.parse(segment.startedAt) >= start);
  const summary = useMemo(() => buildAnalyticsSummary(store, start, now, breakBalance), [store, start, now, breakBalance]);
  const total = summary.focus.totalMinutes;
  const taskRows = summary.tasks.filter((row) => row.minutes > 0).map((row) => ({ task: store.tasks.find((task) => task.id === row.taskId) ?? { title: "No task", id: "no-task", estimateMinutes: null }, actual: row.minutes, sessions: row.sessions }));
  const byCategory = new Map(summary.tasks.reduce((groups, row) => groups.set(row.category, (groups.get(row.category) ?? 0) + row.minutes), new Map<string, number>()));
  const hours = Array.from({ length: 24 }, (_, hour) => segments.filter((segment) => new Date(segment.startedAt).getHours() === hour).reduce((sum, segment) => sum + (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000, 0));
  const averageRating = summary.ratings.average;
   return <Card><CardHeader>Analytics</CardHeader><div className="flex flex-wrap gap-1 mb-4">{(["today", "7d", "30d", "month", "year", "all"] as Range[]).map((item) => <button type="button" key={item} className={`quick-adjust ${range === item ? "quick-adjust-selected" : ""}`} onClick={() => setRange(item)}>{item}</button>)}</div><div className="metric-grid"><Metric label="Total focus" value={durationText(total)} /><Metric label="Focus sessions" value={String(segments.length)} /><Metric label="Average session" value={durationText(segments.length ? total / segments.length : 0)} /><Metric label="Longest session" value={durationText(Math.max(0, ...segments.map((segment) => (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000)))} /><Metric label="Break earned at ratio" value={durationText(total * timerState.breakFraction)} /><Metric label="Away time" value={durationText(summary.away.totalMinutes)} /><Metric label="Away share" value={`${summary.away.shareOfTrackedTime.toFixed(0)}%`} /><Metric label="Current break balance" value={formatMinutes(breakBalance)} /><Metric label="Rated focus" value={averageRating == null ? "Not enough history yet" : `${averageRating.toFixed(1)} / 5`} /></div><h4 className="text-sm font-semibold mt-5 mb-2">Focus by task</h4>{taskRows.length === 0 ? <p className="text-sm text-gray-500">Not enough history yet</p> : taskRows.map(({ task, actual, sessions }) => <div key={task.id} className="flex justify-between text-sm border-b border-gray-100 py-1"><span>{task.title} Â· {sessions} session{sessions === 1 ? "" : "s"}</span><span>{durationText(actual)}{task.estimateMinutes == null ? "" : ` / ${durationText(task.estimateMinutes)} Â· ${actual > task.estimateMinutes ? `${durationText(actual - task.estimateMinutes)} over` : `${durationText(task.estimateMinutes - actual)} under`}`}</span></div>)}<h4 className="text-sm font-semibold mt-5 mb-2">Focus by category</h4>{Array.from(byCategory).map(([category, minutes]) => <div key={category} className="flex justify-between text-sm border-b border-gray-100 py-1"><span>{category}</span><span>{durationText(minutes)} Â· {total ? Math.round(minutes / total * 100) : 0}%</span></div>)}<h4 className="text-sm font-semibold mt-5 mb-2">Time of day</h4><div className="hour-bars">{hours.map((minutes, hour) => <div key={hour} className="hour-bar" title={`${hour}:00 ${durationText(minutes)}`}><div style={{ height: `${Math.min(100, minutes / Math.max(1, ...hours) * 100)}%` }} /><span>{hour}</span></div>)}</div><div className="text-xs text-gray-500 mt-3">Ratio used for current ETA: {timerState.breakFraction.toFixed(2)}. Pause is neither focus nor break.</div></Card>;
}

function DataAnalysisPanel({ store, breakBalance, now }: { store: ProductivityStore; breakBalance: number; now: number }) {
  const [open, setOpen] = useState(false);
  const summary = useMemo(() => buildAnalyticsSummary(store, null, now, breakBalance), [store, now, breakBalance]);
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
  return <Card><CardHeader>Task focus history</CardHeader><div className="flex flex-wrap gap-2 mb-3"><select value={taskFilter} onChange={(event) => setTaskFilter(event.target.value)}><option value="">All tasks</option><option value="__none">No task</option>{store.tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option>{TASK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select><label className="text-xs">From <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label className="text-xs">To <input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>{segments.length === 0 ? <p className="text-sm text-gray-500">No task focus history yet.</p> : <div className="space-y-1">{segments.map((segment, index) => { const task = store.tasks.find((item) => item.id === segment.taskId); const minutes = (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000; return <div key={`${segment.startedAt}-${index}`} className="flex flex-col sm:flex-row sm:justify-between text-sm border-b border-gray-100 py-1"><span>{task?.title ?? "No task"}{task?.category ? ` Â· ${task.category}` : ""}</span><span className="text-gray-500">{new Date(segment.startedAt).toLocaleString()} Â· {durationText(minutes)} <select aria-label="Focus rating" value={segment.focusRating ?? ""} onChange={(event) => updateSegment(segment, { focusRating: event.target.value ? Number(event.target.value) as 1 | 2 | 3 | 4 | 5 : undefined })}><option value="">Rate</option>{[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating}</option>)}</select><input aria-label="Session tags" className="ml-1 w-28" placeholder="tag1, tag2" value={(segment.tags ?? []).join(", ")} onChange={(event) => updateSegment(segment, { tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) })} /></span></div>; })}</div>}</Card>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="metric"><div className="text-lg font-semibold">{value}</div><div className="text-xs text-gray-500">{label}</div></div>; }

function dailyFocus(segments: ReturnType<typeof focusSegmentsWithOpen>): Map<string, number> {
  const totals = new Map<string, number>();
  for (const segment of segments) {
    const minutes = (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000;
    totals.set(dayKey(segment.startedAt), (totals.get(dayKey(segment.startedAt)) ?? 0) + minutes);
  }
  return totals;
}

function streakLength(segments: ReturnType<typeof focusSegmentsWithOpen>, now: number, goal: number): number {
  const days = new Set(Array.from(dailyFocus(segments)).filter(([, minutes]) => minutes >= goal).map(([day]) => day));
  let cursor = new Date(now); cursor.setHours(0, 0, 0, 0);
  let count = 0;
  while (days.has(dayKey(cursor))) { count++; cursor.setDate(cursor.getDate() - 1); }
  return count;
}

function longestStreakLength(segments: ReturnType<typeof focusSegmentsWithOpen>, goal: number): number {
  const qualifying = Array.from(dailyFocus(segments)).filter(([, minutes]) => minutes >= goal).map(([day]) => day).sort();
  let longest = 0;
  let current = 0;
  let previous: Date | null = null;
  for (const day of qualifying) {
    const date = new Date(`${day}T00:00:00`);
    current = previous && date.getTime() - previous.getTime() === 86400000 ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = date;
  }
  return longest;
}

function ExportView({ store, setStore, timerState }: { store: ProductivityStore; setStore: React.Dispatch<React.SetStateAction<ProductivityStore>>; timerState: TimerState }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState("");
  const download = (content: string, name: string, type: string) => { const url = URL.createObjectURL(new Blob([content], { type })); const link = document.createElement("a"); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url); };
  const exportJson = () => download(JSON.stringify({ productivity: { ...store, ...readLocalRecords() }, timerState }, null, 2), "thirdtimer-backup.json", "application/json");
  const exportCsv = () => { const rows = ["task,title,category,startedAt,endedAt,minutes", ...store.segments.map((segment) => { const task = store.tasks.find((item) => item.id === segment.taskId); const minutes = (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000; return [segment.taskId ?? "", task?.title ?? "No task", task?.category ?? "", segment.startedAt, segment.endedAt, minutes.toFixed(2)].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","); })]; download(rows.join("\n"), "thirdtimer-focus.csv", "text/csv"); };
  const importJson = (file: File) => { const reader = new FileReader(); reader.onload = () => { try { const raw = JSON.parse(String(reader.result)) as any; const parsed = (raw.productivity ?? raw) as ProductivityStore; if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.segments) || typeof parsed.dailyGoalMinutes !== "number") throw new Error("Invalid backup"); saveProductivity(parsed); setStore(parsed); setImportError(""); } catch { setImportError("Invalid backup file; existing data was kept."); } }; reader.readAsText(file); };
  return <Card><CardHeader>Export and backup</CardHeader><div className="flex flex-wrap gap-2"><Button type="button" onClick={exportCsv}>Export focus CSV</Button><Button type="button" onClick={exportJson}>Export app JSON</Button><Button type="button" onClick={() => inputRef.current?.click()}>Import JSON backup</Button></div><input ref={inputRef} type="file" accept="application/json" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) importJson(file); event.currentTarget.value = ""; }} /><p className="text-xs text-gray-500 mt-3">The JSON backup includes tasks, estimates, focus segments, timer state, break balance, goal, active task, and appearance.</p>{importError && <p className="text-sm text-red-600 mt-2">{importError}</p>}</Card>;
}

function AppearanceView({ store, setStore }: { store: ProductivityStore; setStore: React.Dispatch<React.SetStateAction<ProductivityStore>> }) {
  const setAppearance = (appearance: AppearanceMode) => updateStore(setStore, (previous) => ({ ...previous, appearance }));
  const [customCheckpoint, setCustomCheckpoint] = useState("");
  const toggleCheckpoint = (minutes: number) => updateStore(setStore, (previous) => ({ ...previous, checkpointMinutes: previous.checkpointMinutes.includes(minutes) ? previous.checkpointMinutes.filter((value) => value !== minutes) : [...previous.checkpointMinutes, minutes].sort((a, b) => a - b) }));
  const addCustomCheckpoint = () => {
    const minutes = Number(customCheckpoint);
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    updateStore(setStore, (previous) => ({ ...previous, checkpointMinutes: Array.from(new Set([...previous.checkpointMinutes, minutes])).sort((a, b) => a - b) }));
    setCustomCheckpoint("");
  };
  return <Card><CardHeader>Appearance</CardHeader><div className="flex flex-wrap gap-2">{(["light", "dark", "system"] as AppearanceMode[]).map((mode) => <button type="button" key={mode} onClick={() => setAppearance(mode)} className={`quick-adjust ${store.appearance === mode ? "quick-adjust-selected" : ""}`}>{mode[0].toUpperCase() + mode.slice(1)}</button>)}</div><label className="block text-sm mt-5">Daily focus goal (minutes)<Input type="number" value={String(store.dailyGoalMinutes)} onChange={(value) => updateStore(setStore, (previous) => ({ ...previous, dailyGoalMinutes: Math.max(0, Number(value)) }))} /></label><div className="mt-5"><div className="text-sm font-semibold mb-2">Focus checkpoints</div><div className="flex flex-wrap gap-2">{[15, 30, 45, 60, 90].map((minutes) => <label key={minutes} className="text-sm"><input type="checkbox" checked={store.checkpointMinutes.includes(minutes)} onChange={() => toggleCheckpoint(minutes)} /> {minutes}m</label>)}</div><div className="flex gap-2 mt-2"><Input type="number" value={customCheckpoint} onChange={setCustomCheckpoint} placeholder="Custom minutes" /><Button type="button" size="sm" onClick={addCustomCheckpoint}>Add</Button></div><p className="text-xs text-gray-500 mt-1">Informational only; checkpoints never change timer state.</p></div></Card>;
}


