import { validateCheckInRepair } from "./check-in-repair.ts";
import {validateEstimate} from './task-estimates.ts';
import {validateScheduledPause} from './activity-pause.ts';
import { validateAwayReasons } from "./away-reasons.ts";
import { validateReasons } from "./reasons.ts";
import { validateNotionState } from "./notion-sync.ts";
import {validateCanvasLink} from "./canvas-records.ts";
import { weekStartsOn } from "./calendar.ts";
import { validateTaskClocks } from "./task-elapsed.ts";
import { validateWalletReset } from "./wallet-reset.ts";
import { assertLocal, readLocalRecords, validateProductivityEvent } from "./local-records.ts";
import { validateCorrections } from "./session-corrections.ts";
import { validateBehaviorScore } from "./behavior-score.ts";
import { validateBehaviorDay } from "./behavior-days.ts";
import { validateManualStore } from "./manual-accounting.ts";
import { readEffort } from "./task-effort.ts";
import { validateSchoolTask } from "./school-youtube.ts";
import { validateEconomy } from "./rewards.ts";

type Data = Record<string, unknown>;
const object = (value: unknown): value is Data => value !== null && typeof value === "object" && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const timestamp = (value: unknown): value is number => finite(value) && Number.isFinite(new Date(value).getTime());
const nonnegative = (value: unknown): value is number => finite(value) && value >= 0;
const date = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));
const optional = (value: unknown, valid: (value: unknown) => boolean) => value === undefined || valid(value);
const nullable = (value: unknown, valid: (value: unknown) => boolean) => value === null || valid(value);
const text = (value: unknown): value is string => typeof value === "string";

export const dataShape = { object, finite, timestamp, nonnegative, date, optional, nullable, text };

export function validateTimer(value: unknown): asserts value is Data {
  assertLocal(object(value));
  validateScheduledPause(value as unknown as import('../../shared/types.ts').TimerState);
  assertLocal(["idle", "working", "breaking", "paused", "tracking_paused", "off_duty"].includes(value.mode as string));
  assertLocal([value.workStartTime, value.breakStartTime, value.sessionStartedAt].every(item => nullable(item, timestamp)));
  assertLocal(finite(value.savedBreakMinutes) && finite(value.breakFraction) && value.breakFraction > 0);
  assertLocal(optional(value.breakLimitAt, item => nullable(item, timestamp)));
  assertLocal(optional(value.breakGraceEndsAt, item => nullable(item, timestamp)));
  assertLocal(optional(value.breakGraceUsed, item => typeof item === "boolean"));
  assertLocal(optional(value.breakDebtGraceSeconds, item => nonnegative(item) && Number.isSafeInteger(item)));
  assertLocal(optional(value.runStartedAt, item => nullable(item, timestamp)));
  assertLocal(optional(value.breakBudgetMinutes, item => nullable(item, nonnegative)));
  assertLocal(optional(value.breakEndBalance, item => nullable(item, finite)));
  assertLocal(optional(value.sessionId, item => text(item) && item.length > 0));
  assertLocal([value.sessionEndedAt, value.trackingPausedAt].every(item => optional(item, part => nullable(part, timestamp))));
  assertLocal(value.mode !== "tracking_paused" || timestamp(value.trackingPausedAt));
  assertLocal(nonnegative(value.totalWorkTime) && nonnegative(value.totalBreakTime));
  assertLocal(optional(value.manualWorkTime,nonnegative)&&optional(value.manualBreakTime,finite));
  assertLocal(value.totalWorkTime+1e-8>=Number(value.manualWorkTime??0)&&value.totalBreakTime-Number(value.manualBreakTime??0)>=-1e-8);
  assertLocal(value.mode !== "working" || finite(value.workStartTime));
  assertLocal(value.mode !== "breaking" || finite(value.breakStartTime));
}

function validateTask(value: unknown): void {
  assertLocal(object(value));
  validateEstimate(value as unknown as import('../../shared/types.ts').TaskRecord);
  value.canvas!==undefined&&validateCanvasLink(value.canvas as import("./canvas-records.ts").CanvasLink);
  assertLocal([value.notes,value.priority].every(item=>item===undefined||item===null||typeof item==="string"));
  validateSchoolTask(value);
  assertLocal(text(value.id) && text(value.title) && ["open", "completed"].includes(value.status as string));
  assertLocal(nonnegative(value.actualFocusMinutes) && nullable(value.estimateMinutes, nonnegative) && date(value.createdAt));
  assertLocal(nullable(value.category, text) && optional(value.legacyCategory, item => nullable(item, text)));
  assertLocal(optional(value.completedAt, item => nullable(item, date)));
  assertLocal(optional(value.dueDate, item => nullable(item, date)));
  assertLocal(optional(value.dueTime, item => nullable(item, part => text(part) && /^([01]\d|2[0-3]):[0-5]\d$/.test(part))));
  readEffort(value);
  assertLocal(optional(value.manualOrder, item => nonnegative(item) && Number.isSafeInteger(item)));
  assertLocal(optional(value.originalExpectedEffort, item => item === null || finite(item) && Number.isInteger(item) && item >= 1 && item <= 10));
  assertLocal(optional(value.subtasks, Array.isArray));
  (value.subtasks as unknown[] | undefined)?.forEach(item => {
    assertLocal(object(item) && text(item.id) && text(item.title) && typeof item.completed === "boolean" && finite(item.order));
  });
}

function validateSegment(value: unknown): void {
  assertLocal(object(value) && nullable(value.taskId, text) && date(value.startedAt) && date(value.endedAt));
  assertLocal(Date.parse(value.endedAt as string) >= Date.parse(value.startedAt as string));
  assertLocal(optional(value.focusRating, item => [1, 2, 3, 4, 5].includes(item as number)));
  assertLocal(optional(value.tags, item => Array.isArray(item) && item.every(text)));
}

export function validateProductivity(value: unknown): asserts value is Data {
  assertLocal(object(value) && Array.isArray(value.tasks) && Array.isArray(value.segments) && nonnegative(value.dailyGoalMinutes));
  weekStartsOn(value as unknown as import("./productivity.ts").ProductivityStore);
  validateCheckInRepair(value as unknown as import("./productivity.ts").ProductivityStore);
  validateWalletReset(value as unknown as import("./productivity.ts").ProductivityStore);
  validateTaskClocks(value as unknown as import("./productivity.ts").ProductivityStore);
  validateManualStore(value as unknown as import("./productivity.ts").ProductivityStore);
  validateCorrections(value as unknown as import("./productivity.ts").ProductivityStore);
  validateEconomy(value as unknown as import("./productivity.ts").ProductivityStore);
  value.tasks.forEach(validateTask);
  value.awayReasons !== undefined && validateAwayReasons(value.awayReasons);
  value.breakReasons !== undefined && validateReasons(value.breakReasons);
  validateNotionState(value as unknown as import("./productivity.ts").ProductivityStore);
  value.segments.forEach(validateSegment);
  assertLocal(new Set(value.tasks.map(task => task.id)).size === value.tasks.length);
  assertLocal(optional(value.activeTaskId, item => nullable(item, text)));
  assertLocal(optional(value.openTaskStartedAt, item => nullable(item, timestamp)));
  assertLocal(value.activeTaskId == null || value.tasks.some(task => task.id === value.activeTaskId));
  assertLocal(optional(value.appearance, item => ["system", "light", "dark"].includes(item as string)));
  for (const key of ["checkInDates", "pendingCategoryMigrationIds", "checkpointMinutes", "timelineEvents"]) {
    assertLocal(value[key] === undefined || Array.isArray(value[key]));
  }
  const checkIns = value.checkInDates as unknown[] | undefined;
  assertLocal(checkIns?.every(date) ?? true);
  assertLocal((value.pendingCategoryMigrationIds as unknown[] | undefined)?.every(text) ?? true);
  assertLocal((value.checkpointMinutes as unknown[] | undefined)?.every(item => finite(item) && item > 0) ?? true);
  (value.timelineEvents as unknown[] | undefined)?.forEach(validateProductivityEvent);
  assertLocal(optional(value.timerEvents, Array.isArray) && optional(value.sessionHistory, Array.isArray));
  readLocalRecords(value);
  assertLocal(optional(value.behaviorDays, Array.isArray));
  const days = (value.behaviorDays as unknown[] | undefined) ?? [];
  days.forEach(validateBehaviorDay);
  assertLocal(new Set((days as Array<{ date: string }>).map(day => day.date)).size === days.length);
  for (const session of (value.sessionHistory as Data[] | undefined) ?? []) {
    assertLocal(nonnegative(session.workTime) && nonnegative(session.breakTime));
    assertLocal(optional(session.pausedTime, nonnegative) && optional(session.explicitSession, item => typeof item === "boolean"));
    assertLocal(optional(session.awayTime, nonnegative) && optional(session.breakFraction, item => finite(item) && item > 0));
    assertLocal(Date.parse(session.endedAt as string) >= Date.parse(session.startedAt as string));
    assertLocal(optional(session.intent, item => nullable(item, text)) && optional(session.taskId, item => nullable(item, text)));
    assertLocal(optional(session.category, item => nullable(item, text)));
    assertLocal(optional(session.focusSegments, Array.isArray) && optional(session.events, Array.isArray));
    (session.focusSegments as unknown[] | undefined)?.forEach(validateSegment);
    (session.events as unknown[] | undefined)?.forEach(validateProductivityEvent);
    [session.behaviorScore].filter(score => score !== undefined).forEach(validateBehaviorScore);
  }
  for (const event of (value.timerEvents as Data[] | undefined) ?? []) {
    assertLocal(timestamp(event.timestamp) && optional(event.id, item => text(item) || finite(item)) && optional(event.metadata, object));
  }
}
