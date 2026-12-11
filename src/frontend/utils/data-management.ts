import {noteAchievementAction} from './achievement-actions.ts';
﻿import {
  DEFAULT_STORE,
  loadProductivity,
  saveProductivity,
} from "./productivity.ts";
import { loadSalah } from "./salah.ts";
import { assertLocal } from "./local-records.ts";

import type { TimerState } from "../../shared/types.ts";
import { BACKUP_KEYS, createFullBackup } from "./data-backup.ts";
import { assetReferences, defaults, loadPersonalization, savePersonalization } from "./personalization.ts";
import { pruneAssets } from "./personalization-assets.ts";
export { createFullBackup, restoreFullBackup } from "./data-backup.ts";

const USER_DATA_KEYS = [
  ...BACKUP_KEYS,
  // New J.E.Q.Q.I. local data
  "jeqqi.timerState",
  "jeqqi.timerStateVersion",
  "jeqqi.onboarding",
  "jeqqi.preferences",

  // Existing thirdTimer/J.E.Q.Q.I. local data
  "thirdtimer_productivity_v1",
  "thirdtimer_notification_preferences_v1",
  "thirdtimer_help_seen",

  // Legacy timer data
  "timer_user_id",
  "timer_owner_token",
  "timer_passphrase",
  "timer_passphrases",
  "timer_display_name",
  "timer_session_intent",
  "timer_breaks_since_intent",

  // Legacy integrations/settings
  "beeminder_token",
  "beeminder_goal_slug",
  "beeminder_minutes_per_unit",
  "beeminder_intent_goals",
  "toggl_api_token",
  "toggl_workspace_id",

  // Legacy notification/focus settings
  "timer_notifications_enabled",
  "timer_notification_threshold_hours",
  "timer_tagtime_enabled",
  "timer_tagtime_gap_seconds",
  "timer_focus_mode_enabled",
  "timer_focus_mode_config",
];

function removeClientData(keepAppearance: boolean): void {
  const appearance = keepAppearance
    ? loadProductivity().appearance
    : DEFAULT_STORE.appearance;

  for (const key of USER_DATA_KEYS) {
    localStorage.removeItem(key);
  }

  // Remove other old thirdTimer/onboarding/nudge entries.
  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index);

    if (
      key &&
      (
        key.startsWith("studiokare_onboarding_") ||
        key.startsWith("onboarding_merged_") ||
        key.startsWith("timer_nudge_") ||
        key.startsWith("thirdtimer_") ||
        key.startsWith("jeqqi.")
      )
    ) {
      localStorage.removeItem(key);
    }
  }

  // Recreate a clean productivity store.
  saveProductivity({
    ...DEFAULT_STORE,
    appearance,
    tasks: [],
    segments: [],
    checkInDates: [],
    pendingCategoryMigrationIds: [],
    timelineEvents: [],
    checkpointMinutes: DEFAULT_STORE.checkpointMinutes,
  });
}

/**
 * Wipes all J.E.Q.Q.I. data stored on this computer.
 *
 * No server request is needed in the local desktop version.
 */
export async function wipeAllData(
  options: { keepAppearance: boolean },
): Promise<void> {
  const personalization = loadPersonalization();
  if (assetReferences(personalization).length > 0) await pruneAssets([]);
  assertLocal(loadSalah().active===null);
  removeClientData(options.keepAppearance);
  options.keepAppearance && savePersonalization({ ...defaults(), theme: personalization.theme, panelStyle: personalization.panelStyle, timerSize: personalization.timerSize, motion: personalization.motion });
}

/**
 * Export a complete local backup.
 */
export async function exportFullBackup(timerSnapshot?: TimerState): Promise<void> {
  const content = JSON.stringify(createFullBackup(timerSnapshot), null, 2);

  const url = URL.createObjectURL(
    new Blob([content], { type: "application/json" }),
  );

  const link = document.createElement("a");
  link.href = url;
  link.download = "jeqqi-backup.json";
  link.click();

  URL.revokeObjectURL(url);
  noteAchievementAction('backup');
}
