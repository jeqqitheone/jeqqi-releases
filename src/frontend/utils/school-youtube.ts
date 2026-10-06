import type { TaskRecord, TimerState } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { validBlockName } from "./cold-turkey-policy.ts";

export const SCHOOL_KEY = "jeqqi.schoolYoutube.v1";
export const SCHOOL_MINUTE = 60000;
export const RELAXATION_DELAY = 24 * 60 * SCHOOL_MINUTE;
export interface SchoolSettings {
  enabled: boolean; blockName: string; strict: boolean; dailyCap: number;
  cooldown: number; eligibilityDelay: number; durations: number[];
}
export type SchoolEndReason = "expired" | "ended_manually" | "task_switched" | "left_work" | "task_became_ineligible"
  | "integration_disabled" | "application_restart_recovery" | "adapter_failure" | "daily_cap" | "settings_stricter";
export interface SchoolInterval { startedAt: number; endedAt: number | null; reason: SchoolEndReason | null; mock?: boolean }
// A pass has a fixed wall-clock deadline; intervals account only for granted or uncertain external access.
export interface SchoolPass {
  id: string; taskId: string; taskTitle: string; blockName: string; sessionId: string | null; startedAt: number; requestedMinutes: number;
  expiresAt: number; purpose: string; endedAt: number | null; endReason: SchoolEndReason | null; actualMinutes: number; intervals: SchoolInterval[];
}
export interface SchoolStore {
  version: 1; settings: SchoolSettings; activeId: string | null; runtimeId: string | null; cooldownUntil: number;
  pending: { id: string; effectiveAt: number; patch: Partial<SchoolSettings> } | null; history: SchoolPass[];
}
export interface SchoolInput { task: TaskRecord | null; state: TimerState; adapterUsable: boolean; pending: boolean }
export type SchoolUnavailable = "disabled" | "adapter" | "school_task" | "requires_youtube" | "eligibility_delay" | "work"
  | "active" | "daily_cap" | "cooldown" | "pending";
export const DEFAULT_SCHOOL: SchoolSettings = { enabled: false, blockName: "", strict: true, dailyCap: 60, cooldown: 15, eligibilityDelay: 10, durations: [15, 30, 45] };
export const newSchoolStore = (): SchoolStore => ({ version: 1, settings: { ...DEFAULT_SCHOOL, durations: [...DEFAULT_SCHOOL.durations] }, activeId: null, runtimeId: null, cooldownUntil: 0, pending: null, history: [] });
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string";
const nullableTime = (n: unknown) => n === null || finite(n);
const REASONS: SchoolEndReason[] = ["expired", "ended_manually", "task_switched", "left_work", "task_became_ineligible", "integration_disabled", "application_restart_recovery", "adapter_failure", "daily_cap", "settings_stricter"];

export function validateSchoolSettings(value: unknown): asserts value is SchoolSettings {
  assertLocal(object(value) && Object.keys(value).sort().join() === Object.keys(DEFAULT_SCHOOL).sort().join());
  assertLocal(typeof value.enabled === "boolean" && typeof value.strict === "boolean" && text(value.blockName));
  assertLocal(value.blockName === "" && !value.enabled || validBlockName(value.blockName));
  assertLocal(finite(value.dailyCap) && value.dailyCap > 0 && value.dailyCap <= 1440);
  assertLocal([value.cooldown, value.eligibilityDelay].every(finite) && (value.cooldown as number) <= 1440 && (value.eligibilityDelay as number) <= 1440);
  assertLocal(Array.isArray(value.durations) && value.durations.every(n => finite(n) && Number.isInteger(n) && n > 0 && n <= 1440));
  assertLocal(new Set(value.durations).size === value.durations.length);
}
export function validateSchoolTask(task: Partial<TaskRecord>): void {
  assertLocal(task.requiresYoutube === undefined || typeof task.requiresYoutube === "boolean");
  assertLocal(task.youtubeRequestedAt === undefined || nullableTime(task.youtubeRequestedAt));
  assertLocal(task.youtubeEligibleAt === undefined || nullableTime(task.youtubeEligibleAt));
  assertLocal(!task.requiresYoutube || task.category === "School" && finite(task.youtubeRequestedAt) && finite(task.youtubeEligibleAt) && task.youtubeEligibleAt >= task.youtubeRequestedAt);
}
export function validateSchoolStore(value: unknown): asserts value is SchoolStore {
  assertLocal(object(value) && Object.keys(value).sort().join() === Object.keys(newSchoolStore()).sort().join());
  assertLocal(value.version === 1 && (value.runtimeId === null || text(value.runtimeId)) && (value.activeId === null || text(value.activeId)) && finite(value.cooldownUntil));
  validateSchoolSettings(value.settings);
  assertLocal(Array.isArray(value.history));
  for (const pass of value.history) {
    assertLocal(object(pass) && Object.keys(pass).sort().join() === "actualMinutes,blockName,endReason,endedAt,expiresAt,id,intervals,purpose,requestedMinutes,sessionId,startedAt,taskId,taskTitle");
    assertLocal(object(pass) && text(pass.id) && text(pass.taskId) && text(pass.taskTitle) && text(pass.blockName) && validBlockName(pass.blockName) && (pass.sessionId === null || text(pass.sessionId)));
    assertLocal(finite(pass.startedAt) && finite(pass.expiresAt) && finite(pass.requestedMinutes) && pass.requestedMinutes > 0 && pass.expiresAt === pass.startedAt + pass.requestedMinutes * SCHOOL_MINUTE);
    assertLocal(text(pass.purpose) && pass.purpose.trim().length > 0 && pass.purpose.length <= 500 && nullableTime(pass.endedAt));
    assertLocal(pass.endReason === null || REASONS.includes(pass.endReason as SchoolEndReason));
    assertLocal((pass.endedAt === null) === (pass.endReason === null));
    assertLocal(pass.endedAt === null || pass.endedAt >= pass.startedAt);
    assertLocal(finite(pass.actualMinutes));
    assertLocal(Array.isArray(pass.intervals));
    for (const [index, interval] of pass.intervals.entries()) {
      assertLocal(object(interval) && Object.keys(interval).every(key => ["startedAt", "endedAt", "reason", "mock"].includes(key)));
      assertLocal(object(interval) && finite(interval.startedAt) && nullableTime(interval.endedAt));
      assertLocal(interval.startedAt >= pass.startedAt && interval.startedAt >= (pass.intervals[index - 1]?.endedAt ?? (index === 0 ? pass.startedAt : Infinity)));
      assertLocal(interval.endedAt === null || interval.endedAt >= interval.startedAt);
      assertLocal(interval.reason === null || REASONS.includes(interval.reason as SchoolEndReason));
      assertLocal((interval.endedAt === null) === (interval.reason === null));
      assertLocal(interval.mock === undefined || typeof interval.mock === "boolean");
    }
  }
  assertLocal(new Set(value.history.map(p => p.id)).size === value.history.length);
  assertLocal(value.history.filter(p => p.endedAt === null).length === (value.activeId === null ? 0 : 1));
  assertLocal(value.activeId === null || value.history.some(p => p.id === value.activeId && p.endedAt === null));
  assertLocal(value.pending === null || object(value.pending));
  if (value.pending !== null) {
    assertLocal(Object.keys(value.pending).sort().join() === "effectiveAt,id,patch");
    assertLocal(text(value.pending.id) && finite(value.pending.effectiveAt) && object(value.pending.patch));
    assertLocal(Object.keys(value.pending.patch).length > 0 && Object.keys(value.pending.patch).every(k => Object.hasOwn(DEFAULT_SCHOOL, k)));
    validateSchoolSettings({ ...value.settings, ...value.pending.patch });
  }
}
export function loadSchoolStore(): SchoolStore {
  const raw: unknown = JSON.parse(localStorage.getItem(SCHOOL_KEY) ?? JSON.stringify(newSchoolStore()));
  validateSchoolStore(raw); return raw;
}
export function saveSchoolStore(store: SchoolStore): void { validateSchoolStore(store); localStorage.setItem(SCHOOL_KEY, JSON.stringify(store)); }
export const schoolActive = (store: SchoolStore) => store.history.find(pass => pass.id === store.activeId) ?? null;
export const schoolPassMinutes = (pass: SchoolPass, now: number) => pass.intervals.reduce((sum, interval) => sum + Math.max(0, Math.min(interval.endedAt ?? now, now) - interval.startedAt) / SCHOOL_MINUTE, 0);
export function schoolTaskPatch(task: TaskRecord, patch: Partial<TaskRecord>, delay: number, now: number): TaskRecord {
  assertLocal(finite(now) && finite(delay));
  const next = { ...task, ...patch };
  if (!Object.hasOwn(patch, "requiresYoutube") && !task.requiresYoutube) return next;
  if (next.category !== "School" || !next.requiresYoutube) return { ...next, requiresYoutube: false, youtubeRequestedAt: null, youtubeEligibleAt: null };
  if (task.category === "School" && task.requiresYoutube) return next;
  return { ...next, youtubeRequestedAt: now, youtubeEligibleAt: now + delay * SCHOOL_MINUTE };
}
export const schoolEligibleAt = (task: TaskRecord, settings: Pick<SchoolSettings, "eligibilityDelay">) => Math.max(task.youtubeEligibleAt ?? Infinity, (task.youtubeRequestedAt ?? Infinity) + settings.eligibilityDelay * SCHOOL_MINUTE);
export function schoolUsage(store: SchoolStore, now: number): number {
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(end.getDate() + 1);
  return store.history.flatMap(pass => pass.intervals).reduce((sum, interval) => sum + Math.max(0, Math.min(interval.endedAt ?? now, now, end.getTime()) - Math.max(interval.startedAt, start.getTime())) / SCHOOL_MINUTE, 0);
}
export function schoolEligibility(store: SchoolStore, input: SchoolInput, now: number): { reason: SchoolUnavailable | null; until: number | null } {
  const { task } = input;
  const eligibleAt = task ? schoolEligibleAt(task, store.settings) : Infinity;
  const checks: Array<[boolean, SchoolUnavailable, number | null]> = [
    [!store.settings.enabled, "disabled", null], [input.pending || store.settings.durations.length === 0, "pending", store.pending?.effectiveAt ?? null], [!input.adapterUsable, "adapter", null],
    [!task || task.category !== "School" || task.status !== "open", "school_task", null], [!task?.requiresYoutube, "requires_youtube", null],
    [eligibleAt > now, "eligibility_delay", eligibleAt], [input.state.mode !== "working", "work", null],
    [store.activeId !== null, "active", null], [schoolUsage(store, now) >= store.settings.dailyCap, "daily_cap", null],
    [store.cooldownUntil > now, "cooldown", store.cooldownUntil],
  ];
  const blocked = checks.find(([fails]) => fails);
  return { reason: blocked?.[1] ?? null, until: blocked?.[2] ?? null };
}
export function schoolGrant(store: SchoolStore, input: SchoolInput, minutes: number, purpose: string, now: number, id: string): SchoolStore {
  assertLocal(finite(now) && schoolEligibility(store, input, now).reason === null);
  assertLocal(store.settings.durations.includes(minutes) && minutes <= store.settings.dailyCap - schoolUsage(store, now));
  assertLocal(purpose.trim().length > 0 && purpose.length <= 500 && id.length > 0 && !store.history.some(pass => pass.id === id));
  const pass: SchoolPass = { id, taskId: input.task!.id, taskTitle: input.task!.title, blockName: store.settings.blockName, sessionId: input.state.sessionId ?? null,
    startedAt: now, requestedMinutes: minutes, expiresAt: now + minutes * SCHOOL_MINUTE, purpose,
    endedAt: null, endReason: null, actualMinutes: 0, intervals: [] };
  return { ...store, activeId: id, history: [...store.history, pass] };
}
export function schoolEnd(store: SchoolStore, reason: SchoolEndReason, now: number): SchoolStore {
  if (store.activeId === null) return store;
  return { ...store, activeId: null, cooldownUntil: Math.max(store.cooldownUntil, now + store.settings.cooldown * SCHOOL_MINUTE),
    history: store.history.map(pass => pass.id === store.activeId ? { ...pass, endedAt: now, endReason: reason, actualMinutes: schoolPassMinutes(pass, now) } : pass) };
}
const isRelaxation = (key: keyof SchoolSettings, before: SchoolSettings, after: SchoolSettings): boolean => ({
  enabled: false, blockName: before.enabled && before.blockName !== after.blockName,
  strict: before.strict && !after.strict, dailyCap: after.dailyCap > before.dailyCap,
  cooldown: after.cooldown < before.cooldown, eligibilityDelay: after.eligibilityDelay < before.eligibilityDelay,
  durations: after.durations.some(n => !before.durations.includes(n)),
})[key];
export function schoolSettingsChange(store: SchoolStore, next: SchoolSettings, generalName: string, now: number): SchoolStore {
  validateSchoolSettings(next); assertLocal(next.blockName === "" || next.blockName !== generalName);
  const changed = (Object.keys(next) as Array<keyof SchoolSettings>).filter(key => JSON.stringify(next[key]) !== JSON.stringify(store.settings[key]));
  const weak = changed.filter(key => store.settings.strict && isRelaxation(key, store.settings, next));
  const immediate = changed.filter(key => !weak.includes(key));
  const patch = { ...store.pending?.patch, ...Object.fromEntries(weak.map(key => [key, next[key]])) };
  immediate.forEach(key => { delete patch[key]; });
  (Object.keys(patch) as Array<keyof SchoolSettings>).filter(key => JSON.stringify(next[key]) === JSON.stringify(store.settings[key])).forEach(key => { delete patch[key]; });
  const newlyWeak = weak.filter(key => JSON.stringify(next[key]) !== JSON.stringify(store.pending?.patch[key]));
  const durations = weak.includes("durations") ? store.settings.durations.filter(n => next.durations.includes(n)) : next.durations;
  return { ...store, cooldownUntil: store.cooldownUntil > now ? store.cooldownUntil + Math.max(0, next.cooldown - store.settings.cooldown) * SCHOOL_MINUTE : store.cooldownUntil,
    settings: { ...store.settings, ...Object.fromEntries(immediate.map(key => [key, next[key]])), durations },
    pending: Object.keys(patch).length === 0 ? null : { id: newlyWeak.length > 0 ? crypto.randomUUID() : store.pending!.id,
      effectiveAt: newlyWeak.length > 0 ? now + RELAXATION_DELAY : store.pending!.effectiveAt, patch } };
}
export function schoolAdvance(store: SchoolStore, input: SchoolInput, now: number): { store: SchoolStore; desired: "start" | "stop" } {
  assertLocal(finite(now));
  const due = store.pending !== null && now >= store.pending.effectiveAt;
  let next: SchoolStore = due ? { ...store, settings: { ...store.settings, ...store.pending!.patch }, pending: null } : store;
  const pass = schoolActive(next);
  if (!pass) return { store: next, desired: "start" };
  const { task, state } = input;
  const invalid: Array<[boolean, SchoolEndReason]> = [
    [!next.settings.enabled || next.settings.blockName !== pass.blockName, "integration_disabled"], [task?.id !== pass.taskId, "task_switched"],
    [task?.category !== "School" || !task.requiresYoutube || task.status !== "open" || schoolEligibleAt(task, next.settings) > now, "task_became_ineligible"],
    [state.sessionEndedAt !== undefined && state.sessionEndedAt !== null && state.sessionEndedAt >= pass.startedAt || pass.sessionId !== null && state.sessionId !== pass.sessionId, "left_work"],
    [now >= pass.expiresAt, "expired"], [schoolUsage(next, now) >= next.settings.dailyCap, "daily_cap"],
    [!next.settings.durations.includes(pass.requestedMinutes) || schoolUsage(next, now) + Math.max(0, pass.expiresAt - now) / SCHOOL_MINUTE > next.settings.dailyCap, "settings_stricter"],
    [!input.adapterUsable, "adapter_failure"],
  ];
  const reason = invalid.find(([fails]) => fails)?.[1];
  next = reason ? schoolEnd(next, reason, now) : next;
  return { store: next, desired: next.activeId !== null && state.mode === "working" && !input.pending ? "stop" : "start" };
}
export function schoolRecover(store: SchoolStore, runtimeId: string, now: number): SchoolStore {
  if (store.runtimeId === runtimeId) return store;
  return { ...schoolEnd(store, "application_restart_recovery", now), runtimeId };
}
export const schoolBackup = (store: SchoolStore, now: number): SchoolStore => {
  const recovered = schoolRecover(store, "backup", now);
  return { ...recovered, runtimeId: null, history: recovered.history.map(pass => ({ ...pass, actualMinutes: schoolPassMinutes(pass, now), intervals: pass.intervals.map(interval => interval.endedAt === null ? { ...interval, endedAt: now, reason: "application_restart_recovery" } : interval) })) };
};
