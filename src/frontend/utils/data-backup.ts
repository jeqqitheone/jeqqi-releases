import { dataShape, validateProductivity, validateTimer } from "./accounting-validation.ts";
import type { TimerState } from "../../shared/types.ts";
import { recoverAccounting } from "./accounting-persistence.ts";
import { migrateTaskEffort } from "./task-effort.ts";
import { DEFAULT_STORE, type ProductivityStore } from "./productivity.ts";
import { assertLocal, STORAGE_KEY } from "./local-records.ts";
import { graceSeconds } from "./break-grace.ts";
import { idleSettings } from "./system-idle.ts";
import { coldTurkeySettings } from "./cold-turkey-policy.ts";
import { protectionSettings } from "./work-protection.ts";
import { SCHOOL_KEY, validateSchoolStore, schoolBackup, loadSchoolStore, schoolProtectionPending } from "./school-youtube.ts";

import { assertRewardRestore } from "./rewards.ts";
import { TUTORIAL_PREFERENCE } from "./tutorial.ts";
import { PERSONALIZATION_KEY, validatePersonalization,defaults } from "./personalization.ts";
import {cosmeticRestore,upgradeCosmetics} from './cosmetics.ts';
import { SALAH_KEY, validateSalah, loadSalah } from "./salah.ts";
import { CALENDAR_KEY,validateCalendar } from "./calendar-notes.ts";
import {ISLAMIC_CALENDAR_KEY,validateIslamicCalendar} from "./islamic-calendar.ts";
import { layoutEditingBuild } from "./layout-tags.ts";
import { isDevLayoutKey,validateLayoutBackup } from "./conditional-layout.ts";
import { BROWSER_KEY,validateBrowser } from "./task-browser.ts";

import {CANVAS_KEY,validateCanvasSettings} from "./canvas-settings.ts";
import {ADAPTIVE_KEY} from "./adaptive-types.ts";
import {validateAdaptive} from "./adaptive-store.ts";
import {ACHIEVEMENT_ACTION_KEY,validateAchievementActions} from './achievement-actions.ts';
import {SCHEDULE_GUIDE_KEY,validateScheduleGuide} from "./schedule-guide.ts";

export const BACKUP_KEYS = [
  ADAPTIVE_KEY,
  SCHEDULE_GUIDE_KEY,
  ACHIEVEMENT_ACTION_KEY,
  CANVAS_KEY,
  BROWSER_KEY,
  CALENDAR_KEY,
  ISLAMIC_CALENDAR_KEY,
  SALAH_KEY,
  TUTORIAL_PREFERENCE,
  PERSONALIZATION_KEY,
  SCHOOL_KEY,
  "jeqqi.timerStateVersion", "jeqqi.preferences", "jeqqi.onboarding",
  "thirdtimer_local_profile_v1", "thirdtimer_notification_preferences_v1", "thirdtimer_help_seen",
  "timer_display_name", "notifications_enabled", "notification_threshold_hours",
  "tagtime_enabled", "tagtime_gap", "focus_mode_enabled", "focus_mode_config",
] as const;

export interface FullBackup {
  version: 1;
  devLayouts?: Record<string,string>;
  productivity: Record<string, unknown>;
  timerState: Record<string, unknown> | null;
  localStorage: Record<string, string | null>;
}

type Data = Record<string, unknown>;
const { object, finite, date, optional, text } = dataShape;

function validateJson(value: unknown): void {
  assertLocal(typeof value !== "number" || finite(value));
  if (value !== null && typeof value === "object") {
    assertLocal(Object.keys(value).every(key => !["__proto__", "constructor", "prototype"].includes(key)));
    Object.values(value).forEach(validateJson);
  }
}

const obsoletePreference = (key: string) => /^(beeminder_|toggl_|auth_|admin_|owner_token$)/.test(key);
function validateSetting(key: string, value: string | null): void {
  assertLocal(BACKUP_KEYS.includes(key as typeof BACKUP_KEYS[number]));
  assertLocal(value === null || text(value));
  if (value === null) return;
  const validators: Record<string, (raw: string) => void> = {
    [ADAPTIVE_KEY]: raw => validateAdaptive(JSON.parse(raw)),
    [SCHEDULE_GUIDE_KEY]: raw => validateScheduleGuide(JSON.parse(raw)),
      [ACHIEVEMENT_ACTION_KEY]: raw => validateAchievementActions(JSON.parse(raw)),
    [CANVAS_KEY]: raw => validateCanvasSettings(JSON.parse(raw)),
    [BROWSER_KEY]: raw => validateBrowser(JSON.parse(raw)),
    [CALENDAR_KEY]: raw => validateCalendar(JSON.parse(raw)),
    [ISLAMIC_CALENDAR_KEY]: raw => validateIslamicCalendar(JSON.parse(raw)),
    [SALAH_KEY]: raw => validateSalah(JSON.parse(raw)),
    [TUTORIAL_PREFERENCE]: raw => { const preference = JSON.parse(raw); assertLocal(object(preference) && preference.version === 1 && ["completed", "skipped"].includes(preference.status as string) && date(preference.recordedAt)); },
    [PERSONALIZATION_KEY]: raw => validatePersonalization(JSON.parse(raw)),
    [SCHOOL_KEY]: raw => validateSchoolStore(JSON.parse(raw)),
    "jeqqi.preferences": raw => {
      const parsed: unknown = JSON.parse(raw);assertLocal(object(parsed));validateJson(parsed);
      assertLocal(Object.entries(parsed).every(([name, item]) => !obsoletePreference(name) && text(item)));
      idleSettings(parsed as Record<string, string>);
      graceSeconds(parsed as Record<string, string>);
      coldTurkeySettings(parsed as Record<string, string>);
      protectionSettings(parsed as Record<string, string>);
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
  value.devLayouts!==undefined&&validateLayoutBackup(value.devLayouts);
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

export function inspectFullBackup(value:unknown):FullBackup {validateBackup(value);assertLocal(value.version===1&&object(value.productivity)&&object(value.localStorage)&&Object.hasOwn(value,"timerState"));return value as unknown as FullBackup;}

export function createFullBackup(timerSnapshot?: TimerState): FullBackup {
  recoverAccounting();
  const productivity: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? JSON.stringify(DEFAULT_STORE));
  const timerState: unknown = timerSnapshot ?? JSON.parse(localStorage.getItem("jeqqi.timerState") ?? "null");
  const settings = Object.fromEntries(BACKUP_KEYS.filter(key=>key!==ADAPTIVE_KEY||localStorage.getItem(key)!==null).map(key => [key, localStorage.getItem(key)]));
  if(settings[PERSONALIZATION_KEY]!==null){const p=JSON.parse(settings[PERSONALIZATION_KEY]!);validatePersonalization(p);settings[PERSONALIZATION_KEY]=JSON.stringify(upgradeCosmetics(p));}
  if (settings[SCHOOL_KEY] !== null) settings[SCHOOL_KEY] = JSON.stringify(schoolBackup(JSON.parse(settings[SCHOOL_KEY]!), Date.now()));
  if (settings["jeqqi.preferences"] !== null) {
    const preferences: unknown = JSON.parse(settings["jeqqi.preferences"]);assertLocal(object(preferences));
    settings["jeqqi.preferences"] = JSON.stringify(Object.fromEntries(Object.entries(preferences).filter(([key]) => !obsoletePreference(key))));
  }
  // TODO: human review of English Dev backup labels; layout bytes include both variants and recovery archives.
  const devLayouts=layoutEditingBuild?Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)!).filter(isDevLayoutKey).map(key=>[key,localStorage.getItem(key)!])):undefined;
  const backup = { version: 1, productivity, timerState, localStorage: settings,...(devLayouts===undefined?{}:{devLayouts}) };
  validateBackup(backup);
  return { ...backup, productivity: migrateTaskEffort(backup.productivity as unknown as ProductivityStore) as unknown as Data } as FullBackup;
}

export function restoreFullBackup(content: string): void {
  assertLocal(loadSalah().active===null);
  assertLocal(JSON.parse(localStorage.getItem("jeqqi.timerState")??"null")?.scheduledPause===undefined);
  const backup: unknown = JSON.parse(content);
  validateBackup(backup);
  assertRewardRestore(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? JSON.stringify(DEFAULT_STORE)) as ProductivityStore, (backup.productivity ?? backup) as unknown as ProductivityStore);
  const currentSchool = loadSchoolStore();
  assertLocal(currentSchool.activeId === null && !currentSchool.history.some(pass => schoolProtectionPending(pass, Date.now())));
  const writes: Record<string, string | null> = {
    [ADAPTIVE_KEY]: null,
    [SCHEDULE_GUIDE_KEY]: null,
      [ACHIEVEMENT_ACTION_KEY]: null,
    "jeqqi.accountingTransaction": null,
    [PERSONALIZATION_KEY]: null,
    [SCHOOL_KEY]: null,
    ...(backup.localStorage as Record<string, string | null> | undefined),
    ...(layoutEditingBuild?backup.devLayouts as Record<string,string>|undefined:{}),
    [STORAGE_KEY]: JSON.stringify(migrateTaskEffort((backup.productivity ?? backup) as unknown as ProductivityStore)),
    ...(Object.hasOwn(backup, "timerState") ? { "jeqqi.timerState": backup.timerState === null ? null : JSON.stringify(backup.timerState) } : {}),
  };
  if(writes[PERSONALIZATION_KEY]!==null&&writes[PERSONALIZATION_KEY]!==undefined)writes[PERSONALIZATION_KEY]=JSON.stringify(cosmeticRestore(JSON.parse(writes[PERSONALIZATION_KEY]!),upgradeCosmetics(JSON.parse(localStorage.getItem(PERSONALIZATION_KEY)??JSON.stringify(defaults()))),((backup.productivity??backup) as unknown as ProductivityStore).achievements?.unlocks??{}));
  if (writes[SCHOOL_KEY] !== null) writes[SCHOOL_KEY] = JSON.stringify(schoolBackup(JSON.parse(writes[SCHOOL_KEY]!), Date.now()));
  layoutEditingBuild&&backup.devLayouts!==undefined&&localStorage.setItem(`jeqqi.dev.layout.before-full-restore.${Date.now()}-${crypto.randomUUID()}`,JSON.stringify(Object.fromEntries(Object.keys(backup.devLayouts as object).map(key=>[key,localStorage.getItem(key)]))));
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
