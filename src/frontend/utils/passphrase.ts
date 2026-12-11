const OWNER_TOKEN_KEY = "timer_owner_token";
const PASSPHRASE_KEY = "timer_passphrase";
const DISPLAY_NAME_KEY = "timer_display_name";

export function getOwnerToken(): string {
  let token = localStorage.getItem(OWNER_TOKEN_KEY);
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem(OWNER_TOKEN_KEY, token);
  }
  return token;
}

const PASSPHRASES_KEY = "timer_passphrases";

export function getPassphrases(): string[] {
  const stored = localStorage.getItem(PASSPHRASES_KEY);
  if (stored) return JSON.parse(stored);
  // Migrate from old single key
  const old = localStorage.getItem(PASSPHRASE_KEY);
  if (old) {
    const arr = [old];
    localStorage.setItem(PASSPHRASES_KEY, JSON.stringify(arr));
    localStorage.removeItem(PASSPHRASE_KEY);
    return arr;
  }
  return [];
}

export function addPassphrase(passphrase: string): void {
  const current = getPassphrases();
  if (!current.includes(passphrase)) {
    current.push(passphrase);
    localStorage.setItem(PASSPHRASES_KEY, JSON.stringify(current));
  }
}

export function removePassphrase(passphrase: string): void {
  const current = getPassphrases().filter(p => p !== passphrase);
  localStorage.setItem(PASSPHRASES_KEY, JSON.stringify(current));
}

/** @deprecated Use getPassphrases() instead. Returns first passphrase or null for backward compat. */
export function getPassphrase(): string | null {
  const all = getPassphrases();
  return all.length > 0 ? all[0] : null;
}

/** @deprecated Use addPassphrase/removePassphrase instead. */
export function setPassphrase(value: string | null): void {
  if (value) {
    addPassphrase(value);
  } else {
    // Clear all passphrases (legacy behavior)
    localStorage.setItem(PASSPHRASES_KEY, JSON.stringify([]));
    localStorage.removeItem(PASSPHRASE_KEY);
  }
}

export function getDisplayName(): string | null {
  return localStorage.getItem(DISPLAY_NAME_KEY);
}

export function setDisplayName(value: string | null): void {
  if (value) {
    localStorage.setItem(DISPLAY_NAME_KEY, value);
  } else {
    localStorage.removeItem(DISPLAY_NAME_KEY);
  }
}

export async function saveDisplayNameToServer(displayName: string | null): Promise<void> {
  try {
    // Lazy import to avoid circular dependency
    const { getAuthUser } = await import("./auth.ts");
    const authUser = getAuthUser();
    if (authUser) {
      await fetch("/api/me/display-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      });
    } else {
      const { getUserId } = await import("./user-id.ts");
      await fetch("/api/display-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: getUserId(), displayName }),
      });
    }
  } catch (e) {
    console.warn("Failed to save display name:", e);
  }
}

const SESSION_INTENT_KEY = "timer_session_intent";
const BREAKS_SINCE_INTENT_KEY = "timer_breaks_since_intent";

export function getSessionIntent(): string | null {
  return localStorage.getItem(SESSION_INTENT_KEY);
}

export function setSessionIntent(value: string | null): void {
  if (value) {
    localStorage.setItem(SESSION_INTENT_KEY, value);
  } else {
    localStorage.removeItem(SESSION_INTENT_KEY);
  }
  setBreaksSinceIntent(0);
}

export function getBreaksSinceIntent(): number {
  const val = localStorage.getItem(BREAKS_SINCE_INTENT_KEY);
  return val ? parseInt(val, 10) : 0;
}

export function setBreaksSinceIntent(n: number): void {
  localStorage.setItem(BREAKS_SINCE_INTENT_KEY, String(n));
}

export function incrementBreaksSinceIntent(): void {
  setBreaksSinceIntent(getBreaksSinceIntent() + 1);
}

const BEEMINDER_TOKEN_KEY = "beeminder_token";
const BEEMINDER_GOAL_SLUG_KEY = "beeminder_goal_slug"; // Legacy â€” use intent goals instead
const BEEMINDER_MINUTES_PER_UNIT_KEY = "beeminder_minutes_per_unit";
const BEEMINDER_INTENT_GOALS_KEY = "beeminder_intent_goals";

/**
 * Parse the intent-goals YAML string into a map.
 * Returns a Map<intent, goalSlug>, or null if YAML is empty/malformed.
 */
export function parseBeeminderIntentGoals(yaml: string | null): Map<string, string> | null {
  if (!yaml) return null;
  try {
    // js-yaml is loaded in settings.tsx, but we need a browser-compatible parser here
    // For simplicity, parse key: value lines manually (YAML 1.1 simple format)
    const result = new Map<string, string>();
    const lines = yaml.split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"));
    for (const line of lines) {
      const colonIdx = line.indexOf(":");
      if (colonIdx > 0) {
        const key = line.slice(0, colonIdx).trim();
        const value = line.slice(colonIdx + 1).trim();
        if (key && value) {
          result.set(key, value);
        }
      }
    }
    return result.size > 0 ? result : null;
  } catch {
    return null;
  }
}

export function getBeeminderIntentGoals(): string | null {
  return localStorage.getItem(BEEMINDER_INTENT_GOALS_KEY);
}

export function setBeeminderIntentGoals(value: string | null): void {
  if (value) {
    localStorage.setItem(BEEMINDER_INTENT_GOALS_KEY, value);
  } else {
    localStorage.removeItem(BEEMINDER_INTENT_GOALS_KEY);
  }
}

/**
 * Get the goal slug for a given intent.
 * Returns the mapped goal if intent-goals YAML is configured, otherwise falls back to legacy global goal.
 * Handles special "(default)" fallback mapping.
 */
export function getBeeminderGoalForIntent(intent: string | null): string | null {
  const yaml = getBeeminderIntentGoals();
  if (yaml) {
    const goals = parseBeeminderIntentGoals(yaml);
    if (goals) {
      // First try exact intent match
      if (intent && goals.has(intent)) {
        return goals.get(intent) ?? null;
      }
      // Fall back to (default) if no exact match
      if (goals.has("(default)")) {
        return goals.get("(default)") ?? null;
      }
    }
    // YAML is present but no mapping for this intent â€” return null
    return null;
  }
  // Fallback to legacy global goal for backward compat (only if no YAML configured)
  return getBeeminderGoalSlug();
}



export function getBeeminderToken(): string | null {
  return localStorage.getItem(BEEMINDER_TOKEN_KEY);
}

export function setBeeminderToken(value: string | null): void {
  if (value) {
    localStorage.setItem(BEEMINDER_TOKEN_KEY, value);
  } else {
    localStorage.removeItem(BEEMINDER_TOKEN_KEY);
  }
}

/** @deprecated Use getBeeminderIntentGoals and getBeeminderGoalForIntent instead. Only used for backward compat migration. */
export function getBeeminderGoalSlug(): string | null {
  return localStorage.getItem(BEEMINDER_GOAL_SLUG_KEY);
}

/** @deprecated Use setBeeminderIntentGoals instead. Only used for backward compat migration. */
export function setBeeminderGoalSlug(value: string | null): void {
  if (value) {
    localStorage.setItem(BEEMINDER_GOAL_SLUG_KEY, value);
  } else {
    localStorage.removeItem(BEEMINDER_GOAL_SLUG_KEY);
  }
}

export function getBeeminderMinutesPerUnit(): number {
  const val = localStorage.getItem(BEEMINDER_MINUTES_PER_UNIT_KEY);
  return val ? parseFloat(val) : 15;
}

export function setBeeminderMinutesPerUnit(value: number): void {
  localStorage.setItem(BEEMINDER_MINUTES_PER_UNIT_KEY, String(value));
}

const TOGGL_API_TOKEN_KEY = "toggl_api_token";
const TOGGL_WORKSPACE_ID_KEY = "toggl_workspace_id";

export function getTogglApiToken(): string | null {
  return localStorage.getItem(TOGGL_API_TOKEN_KEY);
}

export function setTogglApiToken(value: string | null): void {
  if (value) {
    localStorage.setItem(TOGGL_API_TOKEN_KEY, value);
  } else {
    localStorage.removeItem(TOGGL_API_TOKEN_KEY);
  }
}

export function getTogglWorkspaceId(): string | null {
  return localStorage.getItem(TOGGL_WORKSPACE_ID_KEY);
}

export function setTogglWorkspaceId(value: string | null): void {
  if (value) {
    localStorage.setItem(TOGGL_WORKSPACE_ID_KEY, value);
  } else {
    localStorage.removeItem(TOGGL_WORKSPACE_ID_KEY);
  }
}

const NOTIFICATIONS_ENABLED_KEY = "notifications_enabled";
const NOTIFICATION_THRESHOLD_HOURS_KEY = "notification_threshold_hours";

export function getNotificationsEnabled(): boolean {
  return localStorage.getItem(NOTIFICATIONS_ENABLED_KEY) === "true";
}

export function setNotificationsEnabled(v: boolean): void {
  localStorage.setItem(NOTIFICATIONS_ENABLED_KEY, String(v));
}

export function getNotificationThresholdHours(): number {
  const val = localStorage.getItem(NOTIFICATION_THRESHOLD_HOURS_KEY);
  return val ? parseFloat(val) : 8;
}

export function setNotificationThresholdHours(v: number): void {
  localStorage.setItem(NOTIFICATION_THRESHOLD_HOURS_KEY, String(v));
}

const TAGTIME_ENABLED_KEY = "tagtime_enabled";
const TAGTIME_GAP_KEY = "tagtime_gap";

export function getTagTimeEnabled(): boolean {
  return localStorage.getItem(TAGTIME_ENABLED_KEY) === "true";
}

export function setTagTimeEnabled(v: boolean): void {
  localStorage.setItem(TAGTIME_ENABLED_KEY, String(v));
}

export function getTagTimeGap(): number {
  const val = localStorage.getItem(TAGTIME_GAP_KEY);
  return val ? parseInt(val, 10) : 2700;
}

export function setTagTimeGap(v: number): void {
  localStorage.setItem(TAGTIME_GAP_KEY, String(v));
}

const FOCUS_MODE_ENABLED_KEY = "focus_mode_enabled";
const FOCUS_MODE_CONFIG_KEY = "focus_mode_config";

export function getFocusModeEnabled(): boolean {
  return localStorage.getItem(FOCUS_MODE_ENABLED_KEY) === "true";
}

export function setFocusModeEnabled(v: boolean): void {
  localStorage.setItem(FOCUS_MODE_ENABLED_KEY, String(v));
}

export function getFocusModeConfig(): string | null {
  return localStorage.getItem(FOCUS_MODE_CONFIG_KEY);
}

export function setFocusModeConfig(v: string | null): void {
  if (v) {
    localStorage.setItem(FOCUS_MODE_CONFIG_KEY, v);
  } else {
    localStorage.removeItem(FOCUS_MODE_CONFIG_KEY);
  }
  globalThis.dispatchEvent?.(new Event("jeqqi-focus-config"));
}


