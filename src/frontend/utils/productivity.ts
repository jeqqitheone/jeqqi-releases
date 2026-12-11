import {mergeAchievements} from './achievements.ts';
import {validateEstimate,assertEstimateTransition} from './task-estimates.ts';
import { validateCheckInRepair, type CheckInRepair } from "./check-in-repair.ts";
import { localDateKey, type WeekStart, weekStartsOn } from "./calendar.ts";
import { assertLocal } from "./local-records.ts";
import { accountingStorage } from "./accounting-storage.ts";
import { validateWalletReset } from "./wallet-reset.ts";
import type { AppearanceMode, ProductivityEvent, ProductivityEventType, TaskCategory, TaskFocusSegment, TaskRecord, TimerState } from "../../shared/types.ts";

import { STORAGE_KEY, mergeLocalRecords, readProductivityData, type LocalTimerEvent } from "./local-records.ts";
import type { BehaviorDay, SessionRecord } from "../../shared/types.ts";

import { manualWork, validateManualStore, type ManualEntry, type ManualWalletClear } from "./manual-accounting.ts";
import { migrateTaskEffort, validateEffort } from "./task-effort.ts";
import { recoverAccounting } from "./accounting-persistence.ts";
import { validateCorrections, correctedSegments, correctionCuts, type SessionCorrection } from "./session-corrections.ts";
import { validateSchoolTask } from "./school-youtube.ts";
import { activateRewards, beginRewardWork, forfeitContinuity, validateEconomy } from "./rewards.ts";
import { walletSandboxActive } from "./accounting-storage.ts";
import {claimRecovery} from "./debt-recovery.ts";
import { startTaskClock, sampleTaskDuty, migrateTaskClocks, validateTaskClocks, type TaskDuty } from "./task-elapsed.ts";

export interface ProductivityStore {
  achievements?:import('./achievements.ts').AchievementData;
  notion?: import("./notion-sync.ts").NotionSettings;
  awayReasons?: import("./away-reasons.ts").AwayReason[];
  breakReasons?: import("./away-reasons.ts").AwayReason[];
  weekStartsOn?: WeekStart;
  checkInRepair?: CheckInRepair;
  walletReset?: import("./wallet-reset.ts").WalletReset;
  taskDuty?: TaskDuty;
  economy?: import("./rewards.ts").Economy;
  sessionCorrections?: SessionCorrection[];
  manualEntries?: ManualEntry[];
  manualWalletCleared?: ManualWalletClear;
  tasks: TaskRecord[];
  segments: TaskFocusSegment[];
  activeTaskId: string | null;
  openTaskStartedAt: number | null;
  dailyGoalMinutes: number;
  appearance: AppearanceMode;
  checkInDates: string[];
  pendingCategoryMigrationIds: string[];
  timelineEvents: ProductivityEvent[];
  checkpointMinutes: number[];
  timerEvents?: LocalTimerEvent[];
  sessionHistory?: SessionRecord[];
  behaviorDays?: BehaviorDay[];
}

const DEFAULT_STORE: ProductivityStore = {
  tasks: [],
  segments: [],
  activeTaskId: null,
  openTaskStartedAt: null,
  dailyGoalMinutes: 120,
  appearance: "system",
  checkInDates: [],
  pendingCategoryMigrationIds: [],
  timelineEvents: [],
  checkpointMinutes: [15, 30, 45, 60, 90],
};

export const TASK_CATEGORIES: TaskCategory[] = ["School", "Work", "Personal"];

export interface DurationParseResult {
  minutes: number | null;
  error: string | null;
}

export function parseDurationInput(value: string): DurationParseResult {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return { minutes: null, error: null };
  if (/^\d+(?:\.\d+)?$/.test(normalized)) return { minutes: Number(normalized), error: null };
  const tokenPattern = /(\d+(?:\.\d+)?)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h)/g;
  let cursor = 0;
  let totalSeconds = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenPattern.exec(normalized)) !== null) {
    if (normalized.slice(cursor, match.index).trim() !== "") return { minutes: null, error: `Could not understand "${value}". Try something like 1h 30m.` };
    const amount = Number(match[1]);
    const unit = match[2];
    const multiplier = unit.startsWith("h") ? 3600 : unit.startsWith("m") ? 60 : 1;
    totalSeconds += amount * multiplier;
    cursor = tokenPattern.lastIndex;
  }
  if (cursor !== normalized.length || totalSeconds < 0 || !Number.isFinite(totalSeconds)) {
    return { minutes: null, error: `Could not understand "${value}". Try something like 1h 30m.` };
  }
  return { minutes: totalSeconds / 60, error: null };
}

function isTask(value: unknown): value is TaskRecord {
  if (!value || typeof value !== "object") return false;
  const task = value as Partial<TaskRecord>;
  return typeof task.id === "string" && typeof task.title === "string" &&
    (task.status === "open" || task.status === "completed") &&
    typeof task.actualFocusMinutes === "number";
}

function isSegment(value: unknown): value is TaskFocusSegment {
  if (!value || typeof value !== "object") return false;
  const segment = value as Partial<TaskFocusSegment>;
  return (typeof segment.taskId === "string" || segment.taskId === null) &&
    typeof segment.startedAt === "string" && typeof segment.endedAt === "string";
}

function loadLegacyProductivity(): ProductivityStore {
  try {
    const raw = accountingStorage().getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STORE, tasks: [], segments: [] };
    const parsed = JSON.parse(raw) as Partial<ProductivityStore>;
    const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks.filter(isTask) : [];
    const pendingCategoryMigrationIds: string[] = [];
    const tasks = rawTasks.map((task) => {
      const category = TASK_CATEGORIES.includes(task.category as TaskCategory) ? task.category as TaskCategory : null;
      if (task.category && category === null) pendingCategoryMigrationIds.push(task.id);
      return {
        ...task,
        category,
        legacyCategory: category === null ? task.category ?? task.legacyCategory ?? null : task.legacyCategory ?? null,
        dueDate: task.dueDate ?? null,
        dueTime: task.dueTime ?? null,
        completedAt: task.completedAt ?? null,
        subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
      };
    });
    const segments = Array.isArray(parsed.segments) ? parsed.segments.filter(isSegment) : [];
    const timelineEvents = Array.isArray(parsed.timelineEvents)
      ? parsed.timelineEvents.filter((event): event is ProductivityEvent => Boolean(event && typeof event === "object" && typeof (event as ProductivityEvent).id === "string" && typeof (event as ProductivityEvent).type === "string" && typeof (event as ProductivityEvent).timestamp === "string"))
      : [];
    return {
      ...parsed,
      tasks,
      segments,
      activeTaskId: typeof parsed.activeTaskId === "string" && tasks.some((task) => task.id === parsed.activeTaskId)
        ? parsed.activeTaskId
        : null,
      openTaskStartedAt: typeof parsed.openTaskStartedAt === "number" ? parsed.openTaskStartedAt : null,
      dailyGoalMinutes: typeof parsed.dailyGoalMinutes === "number" && parsed.dailyGoalMinutes >= 0
        ? parsed.dailyGoalMinutes
        : DEFAULT_STORE.dailyGoalMinutes,
      appearance: parsed.appearance === "light" || parsed.appearance === "dark" || parsed.appearance === "system"
        ? parsed.appearance
        : DEFAULT_STORE.appearance,
      checkInDates: Array.isArray(parsed.checkInDates) ? parsed.checkInDates.filter((date): date is string => typeof date === "string") : [],
      pendingCategoryMigrationIds: Array.from(new Set([
        ...pendingCategoryMigrationIds,
        ...(Array.isArray(parsed.pendingCategoryMigrationIds) ? parsed.pendingCategoryMigrationIds : []),
      ])),
      timelineEvents,
      checkpointMinutes: Array.isArray(parsed.checkpointMinutes) ? parsed.checkpointMinutes.filter((value): value is number => typeof value === "number" && value > 0).sort((a, b) => a - b) : DEFAULT_STORE.checkpointMinutes,
    };
  } catch {
    return { ...DEFAULT_STORE, tasks: [], segments: [] };
  }
}

export function loadProductivity(): ProductivityStore {
  recoverAccounting();
  const store = activateRewards(migrateTaskEffort(loadLegacyProductivity()), Date.now());
  weekStartsOn(store);
  validateCheckInRepair(store);
  validateWalletReset(store);
  validateTaskClocks(store);
  validateManualStore(store);
  validateCorrections(store);
  store.tasks.forEach(validateSchoolTask);
  store.tasks.forEach(validateEstimate);
  validateEconomy(store);
  return migrateTaskClocks(store);
}

export function saveProductivity(store: ProductivityStore): void {
  weekStartsOn(store);
  validateCheckInRepair(store);
  validateWalletReset(store);
  validateTaskClocks(store);
  validateManualStore(store);
  validateCorrections(store);
  store.tasks.forEach(validateSchoolTask);
  validateEconomy(store);
  const persisted = readProductivityData();
  const records = mergeLocalRecords(store as unknown as Record<string, unknown>, persisted);
  const merged={...persisted,...store,achievements:mergeAchievements(store.achievements,persisted.achievements as ProductivityStore['achievements']),...records};
  merged.tasks.forEach(validateEstimate);validateEconomy(merged);
  Array.isArray(persisted.tasks)&&assertEstimateTransition(persisted as unknown as ProductivityStore,merged);
  accountingStorage().setItem(STORAGE_KEY,JSON.stringify(migrateTaskEffort(merged)));
}

export function resetProductivity(keepAppearance = false): ProductivityStore {
  const appearance = keepAppearance
    ? loadProductivity().appearance
    : DEFAULT_STORE.appearance;

  const next = {
    ...DEFAULT_STORE,
    appearance,
    tasks: [],
    segments: [],
    checkInDates: [],
    pendingCategoryMigrationIds: [],
    timelineEvents: [],
    checkpointMinutes: DEFAULT_STORE.checkpointMinutes,
  };

  saveProductivity(next);
  return next;
}

export function createTask(title: string, category: TaskCategory, estimateMinutes: number | null, options: Partial<Pick<TaskRecord, "dueDate" | "dueTime" | "expectedEffort">> = {}): TaskRecord {
  const expectedEffort = options.expectedEffort === undefined ? 5 : options.expectedEffort;
  validateEffort(expectedEffort);
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    category,
    estimateMinutes: estimateMinutes == null ? null : Math.max(0, estimateMinutes),
    actualFocusMinutes: 0,
    status: "open",
    createdAt: now,
    completedAt: null,
    dueDate: options.dueDate ?? null,
    dueTime: options.dueTime ?? null,
    expectedEffort,
    originalExpectedEffort: expectedEffort,
    subtasks: [],
  };
}

export type CheckInSource = "manual-checkin" | "session-start" | "migration-repair";

export function logCheckIn(store: ProductivityStore, date = new Date(), source: CheckInSource = "manual-checkin", recordedAt = date.getTime()): ProductivityStore {
  assertLocal(Number.isFinite(date.getTime()) && Number.isFinite(recordedAt) && ["manual-checkin", "session-start", "migration-repair"].includes(source));
  const key = localDateKey(date);
  return store.checkInDates.includes(key) ? store : {
    ...appendProductivityEvent(store, "check_in_logged", recordedAt, { date: key, source }),
    checkInDates: [...store.checkInDates, key].sort(),
  };
}

export function checkInForSession(store: ProductivityStore, started: TimerState, at: number): ProductivityStore {
  assertLocal(started.mode === "working" && typeof started.sessionId === "string" && started.sessionId.length > 0 && started.sessionStartedAt === at && started.workStartTime === at);
  return logCheckIn(store, new Date(at), "session-start");
}

export function currentCheckInStreak(store: ProductivityStore, date = new Date()): number {
  const cursor = new Date(date);
  cursor.setDate(cursor.getDate() - Number(!hasCheckedInToday(store, cursor)));
  return manualStreakLength(store, cursor);
}

export function appendProductivityEvent(store: ProductivityStore, type: ProductivityEventType, timestamp = Date.now(), metadata?: ProductivityEvent["metadata"], id: string = crypto.randomUUID()): ProductivityStore {
  const event: ProductivityEvent = { id, type, timestamp: new Date(timestamp).toISOString(), metadata };
  return { ...store, timelineEvents: [...store.timelineEvents, event] };
}

export function hasCheckedInToday(store: ProductivityStore, date = new Date()): boolean {
  const key = localDateKey(date);
  return store.checkInDates.includes(key);
}

export function manualStreakLength(store: ProductivityStore, date = new Date()): number {
  const dates = new Set(store.checkInDates);
  const cursor = new Date(date);
  cursor.setHours(0, 0, 0, 0);
  let result = 0;
  while (dates.has(localDateKey(cursor))) {
    result++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return result;
}

export function longestManualStreak(store: ProductivityStore): number {
  let longest = 0;
  let current = 0;
  let previous: number | null = null;
  for (const value of [...store.checkInDates].sort()) {
    const day = Date.parse(`${value}T00:00:00`);
    const preceding = new Date(day); preceding.setDate(preceding.getDate() - 1);
    current = previous === preceding.getTime() ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = day;
  }
  return longest;
}

export function commitFocus(store: ProductivityStore, endedAt: number): ProductivityStore {
  if (store.openTaskStartedAt == null || endedAt <= store.openTaskStartedAt) {
    return { ...store, openTaskStartedAt: null };
  }
  const startedAt=store.openTaskStartedAt;
  store=claimRecovery(store,endedAt);
  const segment: TaskFocusSegment = {
    taskId: store.activeTaskId,
    ...(store.economy?.open && !walletSandboxActive() ? { earning: store.economy.open } : {}),
    startedAt: new Date(startedAt).toISOString(),
    endedAt: new Date(endedAt).toISOString(),
  };
  const minutes = (endedAt - startedAt) / 60000;
  return {
    ...store,
    segments: [...store.segments, segment],
    tasks: store.tasks.map((task) => task.id === store.activeTaskId
      ? { ...task, actualFocusMinutes: task.actualFocusMinutes + minutes }
      : task),
    openTaskStartedAt: null,
    ...(store.economy ? { economy: { ...store.economy, open: null } } : {}),
  };
}

export function beginFocus(store: ProductivityStore, startedAt: number, state?: Pick<TimerState, "mode" | "sessionId" | "sessionStartedAt" | "breakFraction"> & Partial<Pick<TimerState,"savedBreakMinutes"|"workStartTime">>): ProductivityStore {
  const continued = store.openTaskStartedAt === startedAt && store.economy?.open?.taskId === store.activeTaskId;
  const opened = { ...(continued ? store : beginRewardWork(store, startedAt, state)), openTaskStartedAt: startedAt };
  const sampled = store.taskDuty && startedAt < store.taskDuty.through ? opened : sampleTaskDuty(opened, "working", startedAt);
  return startTaskClock(sampled, startedAt, sampled.activeTaskId===null ? 0:actualFocusMinutes(sampled,sampled.activeTaskId,startedAt));
}

export function switchTask(store: ProductivityStore, taskId: string | null, at: number, isWorking: boolean, state?: TimerState): ProductivityStore {
  const earning = store.economy?.open;
  const committed = forfeitContinuity(isWorking ? commitFocus(store, at) : store, taskId, at);
  const assigned = { ...committed, activeTaskId: taskId, openTaskStartedAt: null };
  const resumed = isWorking ? beginFocus(assigned, at, state ?? (earning ? { mode: "working", sessionId: earning.sessionId, sessionStartedAt: at, breakFraction: earning.fraction } : undefined)) : assigned;
  return appendProductivityEvent(resumed, "task_changed", at, { oldTaskId: store.activeTaskId, newTaskId: taskId });
}

export function actualFocusMinutes(store: ProductivityStore, taskId: string, now = Date.now()): number {
  const removed = correctionCuts(store, "work").filter(slice => slice.taskId === taskId).reduce((sum, slice) => sum + (slice.end - slice.start) / 60000, 0);
  const committed = -removed + (store.tasks.find((task) => task.id === taskId)?.actualFocusMinutes ?? 0) +
    manualWork(store).filter(entry => entry.taskId === taskId).reduce((sum, entry) => sum + entry.minutes, 0);
  if (store.activeTaskId !== taskId || store.openTaskStartedAt == null) return committed;
  return committed + Math.max(0, now - store.openTaskStartedAt) / 60000;
}

export function focusSegmentsWithOpen(store: ProductivityStore, now = Date.now()): TaskFocusSegment[] {
  if (store.openTaskStartedAt == null || now <= store.openTaskStartedAt) {
    return correctedSegments(store, store.segments);
  }
  return correctedSegments(store, [...store.segments, {
    taskId: store.activeTaskId,
    startedAt: new Date(store.openTaskStartedAt).toISOString(),
    endedAt: new Date(now).toISOString(),
  }]);
}

export function stopOpenFocus(store: ProductivityStore, state: TimerState, at = Date.now()): ProductivityStore {
  return state.mode === "working" ? commitFocus(store, at) : { ...store, openTaskStartedAt: null };
}

export function taskById(store: ProductivityStore, taskId: string | null): TaskRecord | null {
  return taskId ? store.tasks.find((task) => task.id === taskId) ?? null : null;
}

export { DEFAULT_STORE, STORAGE_KEY };


export function formatDuration(minutes: number): string {
  const seconds = Math.round(Math.abs(minutes) * 60);
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor(seconds % 3600 / 60);
  const secs = seconds % 60;
  const parts = [[hours, "h"], [mins, "min"], [secs, "sec"]] as const;
  return `${minutes < 0 ? "-" : ""}${parts.filter(([amount]) => amount > 0).map(([amount, unit]) => `${amount} ${unit}`).join(" ") || "0 min"}`;
}
export function completionFeedback(store: ProductivityStore, task: TaskRecord, now: number): string | null {
  const estimate=task.estimation===undefined?task.estimateMinutes:task.estimation.original;
  if (estimate === null) return null;
  const delta = Math.round((actualFocusMinutes(store, task.id, now) - estimate) * 60) / 60;
  return delta === 0 ? "Finished exactly on estimate" : `Finished ${formatDuration(delta)} ${delta < 0 ? "under" : "over"} estimate`.replace("Finished -", "Finished ");
}
export function actionableTasks(store: ProductivityStore, now: number): TaskRecord[] {
  const date = new Date(now);
  const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return store.tasks.filter(task => task.status === "open" && (task.dueDate === null || task.dueDate <= today));
}

export function focusSegmentsInRange(store: ProductivityStore, start: number | null, end: number): TaskFocusSegment[] {
  return focusSegmentsWithOpen(store, end).map(segment => ({ ...segment,
    startedAt: new Date(Math.max(Date.parse(segment.startedAt), start ?? -Infinity)).toISOString(),
    endedAt: new Date(Math.min(Date.parse(segment.endedAt), end)).toISOString(),
  })).filter(segment => segment.endedAt > segment.startedAt);
}
