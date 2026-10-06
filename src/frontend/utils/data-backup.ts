import type { TimerState } from "../../shared/types.ts";
import { DEFAULT_STORE } from "./productivity.ts";
import { assertLocal, STORAGE_KEY, readLocalRecords, validateProductivityEvent } from "./local-records.ts";
import { validateBehaviorScore } from "./behavior-score.ts";
import { validateBehaviorDay } from "./behavior-days.ts";
import { validateManualStore } from "./manual-accounting.ts";
import { idleSettings } from "./system-idle.ts";
import { coldTurkeySettings } from "./cold-turkey-policy.ts";
import { SCHOOL_KEY, validateSchoolStore, validateSchoolTask, schoolBackup, loadSchoolStore } from "./school-youtube.ts";

export const BACKUP_KEYS = [
  SCHOOL_KEY,
  "jeqqi.timerStateVersion", "jeqqi.preferences", "jeqqi.onboarding",
  "thirdtimer_local_profile_v1", "thirdtimer_notification_preferences_v1", "thirdtimer_help_seen",
  "timer_display_name", "notifications_enabled", "notification_threshold_hours",
  "tagtime_enabled", "tagtime_gap", "focus_mode_enabled", "focus_mode_config",
] as const;

export interface FullBackup {
  version: 1;
  productivity: Record<string, unknown>;
  timerState: Record<string, unknown> | null;
  localStorage: Record<string, string | null>;
}

type Data = Record<string, unknown>;
const object = (value: unknown): value is Data => value !== null && typeof value === "object" && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const timestamp = (value: unknown): value is number => finite(value) && Number.isFinite(new Date(value).getTime());
const nonnegative = (value: unknown): value is number => finite(value) && value >= 0;
const date = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));
const optional = (value: unknown, valid: (value: unknown) => boolean) => value === undefined || valid(value);
const nullable = (value: unknown, valid: (value: unknown) => boolean) => value === null || valid(value);
const text = (value: unknown): value is string => typeof value === "string";

function validateJson(value: unknown): void {
  assertLocal(typeof value !== "number" || finite(value));
  if (value !== null && typeof value === "object") {
    assertLocal(Object.keys(value).every(key => !["__proto__", "constructor", "prototype"].includes(key)));
    Object.values(value).forEach(validateJson);
  }
}

function validateTimer(value: unknown): asserts value is Data {
  assertLocal(object(value));
  assertLocal(["idle", "working", "breaking", "paused", "tracking_paused", "off_duty"].includes(value.mode as string));
  assertLocal([value.workStartTime, value.breakStartTime, value.sessionStartedAt].every(item => nullable(item, timestamp)));
  assertLocal(finite(value.savedBreakMinutes) && finite(value.breakFraction) && value.breakFraction > 0);
  assertLocal(optional(value.sessionId, item => text(item) && item.length > 0));
  assertLocal([value.sessionEndedAt, value.trackingPausedAt].every(item => optional(item, part => nullable(part, timestamp))));
  assertLocal(value.mode !== "tracking_paused" || timestamp(value.trackingPausedAt));
  assertLocal(nonnegative(value.totalWorkTime) && nonnegative(value.totalBreakTime));
  assertLocal(value.mode !== "working" || finite(value.workStartTime));
  assertLocal(value.mode !== "breaking" || finite(value.breakStartTime));
}

function validateTask(value: unknown): void {
  assertLocal(object(value));
  validateSchoolTask(value);
  assertLocal(text(value.id) && text(value.title) && ["open", "completed"].includes(value.status as string));
  assertLocal(nonnegative(value.actualFocusMinutes) && nullable(value.estimateMinutes, nonnegative) && date(value.createdAt));
  assertLocal(nullable(value.category, text) && optional(value.legacyCategory, item => nullable(item, text)));
  assertLocal(optional(value.completedAt, item => nullable(item, date)));
  assertLocal(optional(value.dueDate, item => nullable(item, date)));
  assertLocal(optional(value.dueTime, item => nullable(item, part => text(part) && /^([01]\d|2[0-3]):[0-5]\d$/.test(part))));
  assertLocal(optional(value.priority, item => ["Low", "Medium", "High"].includes(item as string)));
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

function validateProductivity(value: unknown): asserts value is Data {
  assertLocal(object(value) && Array.isArray(value.tasks) && Array.isArray(value.segments) && nonnegative(value.dailyGoalMinutes));
  validateManualStore(value as unknown as import("./productivity.ts").ProductivityStore);
  value.tasks.forEach(validateTask);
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

const obsoletePreference = (key: string) => /^(beeminder_|toggl_|auth_|admin_|owner_token$)/.test(key);
function validateSetting(key: string, value: string | null): void {
  assertLocal(BACKUP_KEYS.includes(key as typeof BACKUP_KEYS[number]));
  assertLocal(value === null || text(value));
  if (value === null) return;
  const validators: Record<string, (raw: string) => void> = {
    [SCHOOL_KEY]: raw => validateSchoolStore(JSON.parse(raw)),
    "jeqqi.preferences": raw => {
      const parsed: unknown = JSON.parse(raw);assertLocal(object(parsed));validateJson(parsed);
      assertLocal(Object.entries(parsed).every(([name, item]) => !obsoletePreference(name) && text(item)));
      idleSettings(parsed as Record<string, string>);
      coldTurkeySettings(parsed as Record<string, string>);
    },
    "jeqqi.onboarding": raw => {
      const parsed: unknown = JSON.parse(raw);assertLocal(object(parsed));validateJson(parsed);
      assertLocal(Object.values(parsed).every(item => object(item) && date(item.completedAt) && typeof item.tipDismissed === "boolean"));
    },
    "thirdtimer_local_profile_v1": raw => {const parsed: unknown = JSON.parse(raw);validateJson(parsed);assertLocal(object(parsed) && text(parsed.id) && text(parsed.displayName) && date(parsed.createdAt));},
    "thirdtimer_notification_preferences_v1": raw => {const parsed: unknown = JSON.parse(raw);validateJson(parsed);assertLocal(object(parsed) && Object.values(parsed).every(item => typeof item === "boolean"));},
    "jeqqi.timerStateVersion": raw => assertLocal(/^\d+$/.test(raw) && Number.isSafeInteger(Number(raw))),
    "thirdtimer_help_seen": raw => assertLocal(raw === "1"),
    notifications_enabled: raw => assertLocal(["true", "false"].includes(raw)),
    tagtime_enabled: raw => assertLocal(["true", "false"].includes(raw)),
    focus_mode_enabled: raw => assertLocal(["true", "false"].includes(raw)),
    notification_threshold_hours: raw => assertLocal(raw.trim() !== "" && finite(Number(raw)) && Number(raw) > 0),
    tagtime_gap: raw => assertLocal(raw.trim() !== "" && finite(Number(raw)) && Number(raw) > 0),
  };
  validators[key]?.(value);
}

function validateBackup(value: unknown): asserts value is Data {
  validateJson(value);
  assertLocal(object(value));
  assertLocal(value.version === undefined || value.version === 1);
  validateProductivity(value.productivity ?? value);
  if (Object.hasOwn(value, "timerState") && value.timerState !== null) validateTimer(value.timerState);
  assertLocal(optional(value.localStorage, object));
  Object.entries((value.localStorage as Data | undefined) ?? {}).forEach(([key, raw]) => validateSetting(key, raw as string | null));
  const preferences = JSON.parse(((value.localStorage as Data | undefined)?.["jeqqi.preferences"] as string | null | undefined) ?? "{}");
  const schoolRaw = (value.localStorage as Data | undefined)?.[SCHOOL_KEY];
  if (schoolRaw !== null && schoolRaw !== undefined) {
    const school = JSON.parse(schoolRaw as string);
    const general = coldTurkeySettings(preferences);
    assertLocal(school.settings.blockName === "" || school.settings.blockName !== general.blockName);
    assertLocal(school.pending?.patch.blockName === undefined || school.pending.patch.blockName !== general.blockName);
  }
}

export function createFullBackup(timerSnapshot?: TimerState): FullBackup {
  const productivity: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? JSON.stringify(DEFAULT_STORE));
  const timerState: unknown = timerSnapshot ?? JSON.parse(localStorage.getItem("jeqqi.timerState") ?? "null");
  const settings = Object.fromEntries(BACKUP_KEYS.map(key => [key, localStorage.getItem(key)]));
  if (settings[SCHOOL_KEY] !== null) settings[SCHOOL_KEY] = JSON.stringify(schoolBackup(JSON.parse(settings[SCHOOL_KEY]!), Date.now()));
  if (settings["jeqqi.preferences"] !== null) {
    const preferences: unknown = JSON.parse(settings["jeqqi.preferences"]);assertLocal(object(preferences));
    settings["jeqqi.preferences"] = JSON.stringify(Object.fromEntries(Object.entries(preferences).filter(([key]) => !obsoletePreference(key))));
  }
  const backup = { version: 1, productivity, timerState, localStorage: settings };
  validateBackup(backup);
  return backup as FullBackup;
}

export function restoreFullBackup(content: string): void {
  const backup: unknown = JSON.parse(content);
  validateBackup(backup);
  const currentSchool = loadSchoolStore();
  assertLocal(currentSchool.activeId === null && !currentSchool.history.some(pass => pass.intervals.some(interval => interval.endedAt === null)));
  const writes: Record<string, string | null> = {
    [SCHOOL_KEY]: null,
    ...(backup.localStorage as Record<string, string | null> | undefined),
    [STORAGE_KEY]: JSON.stringify(backup.productivity ?? backup),
    ...(Object.hasOwn(backup, "timerState") ? { "jeqqi.timerState": backup.timerState === null ? null : JSON.stringify(backup.timerState) } : {}),
  };
  if (writes[SCHOOL_KEY] !== null) writes[SCHOOL_KEY] = JSON.stringify(schoolBackup(JSON.parse(writes[SCHOOL_KEY]!), Date.now()));
  const previous = Object.fromEntries(Object.keys(writes).map(key => [key, localStorage.getItem(key)]));
  const apply = (entries: Record<string, string | null>) => {
    for (const [key, value] of Object.entries(entries)) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  };
  // Restore writes bypass mergeLocalRecords so destination history cannot contaminate the backup.
  try { apply(writes); }
  catch (error) { apply(previous); throw error; }
}
