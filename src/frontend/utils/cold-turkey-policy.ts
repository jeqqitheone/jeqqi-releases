import type { TimerState } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { getPreferences, setPreferences } from "./settings-api.ts";
import { loadSchoolStore } from "./school-youtube.ts";

export interface ColdTurkeySettings {
  enabled: boolean;
  blockName: string;
  allowPositiveBreak: boolean;
  blockAway: boolean;
  blockPause: boolean;
  allowOffDuty: boolean;
  unrestrictedWeekends: boolean;
}
export type ColdTurkeyPolicy = "BLOCK" | "ALLOW" | "DISABLED";
export type ColdTurkeyReason = "Work" | "Positive Break Wallet" | "Break Wallet depleted" | "Break allowance disabled"
  | "Away" | "Paused" | "Off Duty" | "Weekend unrestricted" | "Integration disabled";
export interface ColdTurkeyDecision { policy: ColdTurkeyPolicy; reason: ColdTurkeyReason }
export const DEFAULT_COLD_TURKEY: ColdTurkeySettings = {
  enabled: false, blockName: "", allowPositiveBreak: true, blockAway: true,
  blockPause: true, allowOffDuty: true, unrestrictedWeekends: true,
};

// Block names are literal CLI arguments. Quotes, backslashes and option-shaped names are excluded.
export const validBlockName = (name: string): boolean => name.length > 0 && name.length <= 120 && name === name.trim()
  && !/^[\-]/.test(name) && !/[\p{Cc}"\\]/u.test(name);

export function coldTurkeySettings(preferences: Record<string, string>): ColdTurkeySettings {
  const parsed: unknown = JSON.parse(preferences.cold_turkey ?? JSON.stringify(DEFAULT_COLD_TURKEY));
  assertLocal(parsed !== null && typeof parsed === "object" && !Array.isArray(parsed));
  const value = parsed as ColdTurkeySettings;
  assertLocal(Object.keys(value).sort().join() === Object.keys(DEFAULT_COLD_TURKEY).sort().join());
  assertLocal(Object.entries(value).every(([key, item]) => key === "blockName" ? typeof item === "string" : typeof item === "boolean"));
  assertLocal(value.blockName === "" && !value.enabled || validBlockName(value.blockName));
  return value;
}
export const loadColdTurkeySettings = async () => coldTurkeySettings(await getPreferences());
export async function saveColdTurkeySettings(settings: ColdTurkeySettings): Promise<void> {
  const school = loadSchoolStore();
  assertLocal(settings.blockName === "" || settings.blockName !== school.settings.blockName && settings.blockName !== school.pending?.patch.blockName);
  const value = { cold_turkey: JSON.stringify(settings) };
  coldTurkeySettings(value);
  await setPreferences({ ...await getPreferences(), ...value });
}

export function deriveColdTurkeyDecision({ settings, mode, breakBalance, localDate }: {
  settings: ColdTurkeySettings; mode: TimerState["mode"]; breakBalance: number; localDate: Date;
}): ColdTurkeyDecision {
  assertLocal(Number.isFinite(breakBalance) && Number.isFinite(localDate.getTime()));
  const allow = {
    idle: settings.allowOffDuty, working: false,
    breaking: settings.allowPositiveBreak && breakBalance > 0,
    paused: !settings.blockAway, tracking_paused: !settings.blockPause, off_duty: settings.allowOffDuty,
  }[mode];
  assertLocal(typeof allow === "boolean");
  const reason: ColdTurkeyReason = {
    idle: "Off Duty", working: "Work", paused: "Away", tracking_paused: "Paused", off_duty: "Off Duty",
    breaking: breakBalance <= 0 ? "Break Wallet depleted" : settings.allowPositiveBreak ? "Positive Break Wallet" : "Break allowance disabled",
  }[mode] as ColdTurkeyReason;
  return !settings.enabled ? { policy: "DISABLED", reason: "Integration disabled" }
    : settings.unrestrictedWeekends && [0, 6].includes(localDate.getDay()) ? { policy: "ALLOW", reason: "Weekend unrestricted" }
    : { policy: allow ? "ALLOW" : "BLOCK", reason };
}
export const deriveColdTurkeyPolicy = (input: Parameters<typeof deriveColdTurkeyDecision>[0]): ColdTurkeyPolicy => deriveColdTurkeyDecision(input).policy;
