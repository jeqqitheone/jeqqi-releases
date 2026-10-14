import { invoke, isTauri } from "@tauri-apps/api/core";
import type { TimerState } from "../../shared/types.ts";
import { appendProductivityEvent, type ProductivityStore } from "./productivity.ts";
import { recordBehaviorBoundary } from "./behavior-session.ts";
import { updateBehaviorDays } from "./behavior-days.ts";
import { startOffDuty } from "./timer-actions.ts";
import { cutTaskDuty } from "./task-elapsed.ts";
import { assertLocal } from "./local-records.ts";
import { getPreferences, setPreferences } from "./settings-api.ts";

export interface IdleSettings { enabled: boolean; minutes: number }
export interface SystemIdle { observedAt: number; lastInputAt: number; idleMillis: number }
export const IDLE_THRESHOLDS = [15, 30, 45, 60, 90] as const;
export const DEFAULT_IDLE_SETTINGS: IdleSettings = { enabled: true, minutes: 30 };
export function idleSettings(preferences: Record<string, string>): IdleSettings {
  const enabled = preferences.auto_off_duty ?? "true";
  const minutes = preferences.auto_off_duty_minutes ?? "30";
  assertLocal(["true", "false"].includes(enabled) && IDLE_THRESHOLDS.some(value => String(value) === minutes));
  return { enabled: enabled === "true", minutes: Number(minutes) };
}
export const loadIdleSettings = async () => idleSettings(await getPreferences());
export async function saveIdleSettings(settings: IdleSettings): Promise<void> {
  const values = { auto_off_duty: String(settings.enabled), auto_off_duty_minutes: String(settings.minutes) };
  idleSettings(values);
  await setPreferences({ ...await getPreferences(), ...values });
}
export const desktopIdleAvailable = isTauri;
export const getSystemIdle = (): Promise<SystemIdle | null> => isTauri() ? invoke<SystemIdle>("system_idle") : Promise.resolve(null);

export function applySystemIdle(store: ProductivityStore, state: TimerState, idle: SystemIdle, settings: IdleSettings): {
  store: ProductivityStore; state: TimerState; cutoff?: number;
} {
  assertLocal([idle.observedAt, idle.lastInputAt, idle.idleMillis].every(Number.isFinite) && idle.idleMillis >= 0 &&
    idle.lastInputAt <= idle.observedAt && Math.abs(idle.observedAt - idle.lastInputAt - idle.idleMillis) <= 1);
  assertLocal(typeof settings.enabled === "boolean" && IDLE_THRESHOLDS.includes(settings.minutes as typeof IDLE_THRESHOLDS[number]));
  if (!settings.enabled || state.mode !== "working" || idle.idleMillis < settings.minutes * 60000) return { store, state };
  assertLocal(state.workStartTime !== null && state.workStartTime <= idle.observedAt);
  // Only the still-open Work interval can be cut back; committed task history is never rewritten.
  const cutoff = Math.max(state.workStartTime, idle.lastInputAt);
  assertLocal(store.openTaskStartedAt === null || store.openTaskStartedAt <= cutoff);
  const passive = new Set(["checkpoint_reached", "debt_began", "debt_repaid", "behavior_sample", "goal_reached"]);
  const trimmed = { ...store, timelineEvents: store.timelineEvents.filter(item => Date.parse(item.timestamp) <= cutoff || !passive.has(item.type)) };
  const stateAfter = startOffDuty(state, cutoff).newState;
  const closed = recordBehaviorBoundary(trimmed, state, "stop", cutoff);
  const recorded = appendProductivityEvent(closed, "off_duty_started", cutoff, {
    balanceAtEnd: stateAfter.savedBreakMinutes, source: "system_idle", lastInputAt: idle.lastInputAt,
    observedAt: idle.observedAt, thresholdMinutes: settings.minutes,
  });
  return { state: stateAfter, store: updateBehaviorDays(cutTaskDuty(recorded,cutoff,idle.observedAt), stateAfter, idle.observedAt, cutoff), cutoff };
}
