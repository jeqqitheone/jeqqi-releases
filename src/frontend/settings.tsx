/** @jsxImportSource react */

import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useState } from "react";
import { Container, Input, Label } from "./components/ui/index.ts";
import { getAuthUser, getOnlineAuthStatus } from "./utils/auth.ts";
import { getLocalProfile, saveLocalProfile, type LocalProfile } from "./utils/local-profile.ts";
import {
  getBeeminderIntentGoals,
  getBeeminderGoalSlug, // legacy
  getBeeminderMinutesPerUnit,
  getBeeminderToken,
  getNotificationsEnabled,
  getNotificationThresholdHours,
  getTagTimeEnabled,
  getTagTimeGap,
  setTagTimeEnabled,
  setTagTimeGap,
  getTogglApiToken,
  getTogglWorkspaceId,
  setBeeminderIntentGoals,
  setBeeminderGoalSlug, // legacy
  setBeeminderMinutesPerUnit,
  setBeeminderToken,
  setNotificationsEnabled,
  setNotificationThresholdHours,
  setTogglApiToken,
  setTogglWorkspaceId,
} from "./utils/passphrase.ts";
import { getPreferences, setPreferences } from "./utils/settings-api.ts";
import { setFocusModeConfig } from "./utils/passphrase.ts";
import { exportFullBackup, wipeAllData } from "./utils/data-management.ts";
import { getNotificationPreferences, setNotificationPreference, type NotificationKind } from "./utils/notification-service.ts";
import yaml from "js-yaml";

// --- Break Fraction Presets ---

const BREAK_FRACTIONS = [
  { value: 1 / 2, label: "1/2", description: "Lazy (67% work time)" },
  { value: 1 / 3, label: "1/3", description: "Standard (75% work time)" },
  { value: 1 / 4, label: "1/4", description: "Industrious (80% work time)" },
  { value: 1 / 5, label: "1/5", description: "Hard (83% work time)" },
  { value: 1 / 6, label: "1/6", description: "Grinding (86% work time)" },
];

// --- Account Section ---

function AccountSection(
  { authUser }: { authUser: ReturnType<typeof getAuthUser> },
) {
  if (!authUser) {
    return (
      <section class="bg-white rounded-lg border border-gray-200 p-6">
        <h2 class="text-lg font-semibold mb-3">Account</h2>
        <p class="text-sm text-gray-600">
          You are not logged in. Settings are saved to the server for
          authenticated users.{" "}
          <a href="/" class="text-blue-500 hover:underline">
            Go back to the app
          </a>{" "}
          to log in.
        </p>
      </section>
    );
  }

  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-3">Account</h2>
      <p class="text-sm text-gray-700">
        Logged in as <strong>{authUser.email}</strong>
      </p>
    </section>
  );
}

function LocalProfileSection() {
  const [profile, setProfile] = useState<LocalProfile>(() => getLocalProfile());
  const [saved, setSaved] = useState(false);
  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-2">Local Profile</h2>
      <p class="text-xs text-gray-500 mb-3">This profile is stored on this device and does not require an online account.</p>
      <p class="text-xs text-gray-500 mb-2">Profile ID: {profile.id}</p>
      <Input value={profile.displayName} onChange={(displayName) => setProfile((current) => ({ ...current, displayName }))} placeholder="Display name" className="w-full max-w-sm" />
      <button type="button" onClick={() => { saveLocalProfile(profile); setSaved(true); }} class="mt-3 bg-gray-100 border border-gray-300 text-gray-700 px-3 py-1.5 rounded text-sm">Save local profile</button>
      {saved && <span class="text-xs text-green-600 ml-2">Saved locally</span>}
    </section>
  );
}

function OnlineAccountSection({ authUser }: { authUser: ReturnType<typeof getAuthUser> }) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  useEffect(() => { getOnlineAuthStatus().then(({ emailConfigured }) => setConfigured(emailConfigured)); }, []);
  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-2">Online Account / Cloud Sync</h2>
      {authUser ? <p class="text-sm text-gray-700">Signed in as <strong>{authUser.email}</strong>.</p> : configured === false ? <p class="text-sm text-gray-600">Not configured in this deployment. Online sign-in is optional; local timer data remains available offline.</p> : <p class="text-sm text-gray-600">Email magic-link sign-in is available when the deployment email provider is configured.</p>}
    </section>
  );
}

// --- Timer Section ---

function TimerSection(
  { authUser }: { authUser: ReturnType<typeof getAuthUser> },
) {
  const [currentFraction, setCurrentFraction] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authUser) {
      setLoading(false);
      return;
    }
    fetch("/api/me/state")
      .then((r) => r.ok ? r.json() : null)
      .then((state) => {
        if (state?.breakFraction != null) {
          setCurrentFraction(state.breakFraction);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authUser]);

  const handleChange = async (fraction: number) => {
    if (!authUser) return;
    setSaving(true);
    try {
      // Load current state, update break fraction, save back
      const resp = await fetch("/api/me/state");
      const state = resp.ok ? await resp.json() : null;
      if (state) {
        await fetch("/api/me/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            state: { ...state, breakFraction: fraction },
          }),
        });
      }
      setCurrentFraction(fraction);
    } catch {
      // silently fail
    }
    setSaving(false);
  };

  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-3">Timer</h2>
      {!authUser && (
        <p class="text-xs text-gray-400 mb-2">
          Log in to change timer settings from here.
        </p>
      )}
      <Label>Break Fraction</Label>
      {loading ? <p class="text-sm text-gray-500">Loading...</p> : (
        <>
          <div class="flex gap-2 mt-1">
            {BREAK_FRACTIONS.map((f) => (
              <button
                key={f.value}
                onClick={() => handleChange(f.value)}
                disabled={!authUser || saving}
                title={f.description}
                class={`px-3 py-1.5 text-sm border rounded font-semibold transition-colors disabled:opacity-50 ${
                  currentFraction === f.value
                    ? "bg-blue-300 border-blue-400 hover:bg-blue-400"
                    : "bg-gray-100 border-gray-300 hover:bg-gray-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {currentFraction != null && (
            <p class="text-sm text-gray-600 mt-2">
              Current:{" "}
              {BREAK_FRACTIONS.find((f) => f.value === currentFraction)
                ?.description ?? `1/${Math.round(1 / currentFraction)}`}
            </p>
          )}
        </>
      )}
    </section>
  );
}

// --- Beeminder Section ---

const DEFAULT_INTENT_GOALS_YAML = `# Map intentions to Beeminder goal slugs.
# Each line: intent: goal-slug
# Example:
# writing: writing-goal
# coding: coding-hours
`;

function BeeminderSection(
  { authUser }: { authUser: ReturnType<typeof getAuthUser> },
) {
  const [token, setToken] = useState("");
  const [intentGoalsYaml, setIntentGoalsYaml] = useState("");
  const [minutesPerUnit, setMinutesPerUnit] = useState("15");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<
    { type: "success" | "error"; message: string } | null
  >(null);

  useEffect(() => {
    if (!authUser) {
      setLoading(false);
      return;
    }
    getPreferences()
      .then(async (prefs) => {
        // First check for new YAML format
        if (prefs.beeminder_intent_goals) {
          setToken(prefs.beeminder_token || "");
          setIntentGoalsYaml(prefs.beeminder_intent_goals);
          setMinutesPerUnit(prefs.beeminder_minutes_per_unit || "15");
          return;
        }
        // Fall back to legacy global goal for migration
        const hasServerPrefs = !!(prefs.beeminder_token || prefs.beeminder_goal_slug);
        if (hasServerPrefs) {
          setToken(prefs.beeminder_token || "");
          // Migrate legacy goal to YAML format as a fallback
          if (prefs.beeminder_goal_slug) {
            setIntentGoalsYaml(`(default): ${prefs.beeminder_goal_slug}`);
          } else {
            setIntentGoalsYaml("");
          }
          setMinutesPerUnit(prefs.beeminder_minutes_per_unit || "15");
          return;
        }
        // Migrate localStorage values to the server for existing users
        // who configured Beeminder via the Timeline UI before the Settings page existed
        const localToken = getBeeminderToken() || "";
        const localLegacyGoal = getBeeminderGoalSlug() || "";
        const localMinutes = String(getBeeminderMinutesPerUnit());
        const localYaml = getBeeminderIntentGoals() || "";
        setToken(localToken);
        // If YAML exists locally, use it; otherwise migrate legacy goal
        setIntentGoalsYaml(localYaml || (localLegacyGoal ? `(default): ${localLegacyGoal}` : ""));
        setMinutesPerUnit(localMinutes);
        if (localToken || localLegacyGoal || localYaml) {
          await setPreferences({
            beeminder_token: localToken,
            beeminder_intent_goals: localYaml || (localLegacyGoal ? `(default): ${localLegacyGoal}` : ""),
            beeminder_minutes_per_unit: localMinutes,
          }).catch(() => {});
        }
      })
      .catch(() => {
        // Server unreachable â€” show localStorage values
        setToken(getBeeminderToken() || "");
        setIntentGoalsYaml(getBeeminderIntentGoals() || "");
        setMinutesPerUnit(String(getBeeminderMinutesPerUnit()));
      })
      .finally(() => setLoading(false));
  }, [authUser]);

  const handleSave = async () => {
    if (!authUser) return;
    setSaving(true);
    setFeedback(null);

    // Validate YAML (basic check for non-empty key:value pairs)
    if (intentGoalsYaml.trim()) {
      const lines = intentGoalsYaml.split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"));
      for (const line of lines) {
        if (!line.includes(":")) {
          setFeedback({ type: "error", message: "Invalid format: each line must be 'intent: goal-slug'" });
          setSaving(false);
          return;
        }
      }
    }

    try {
      await setPreferences({
        beeminder_token: token,
        beeminder_intent_goals: intentGoalsYaml,
        beeminder_minutes_per_unit: minutesPerUnit,
      });
      // Sync to localStorage so Timeline UI stays consistent
      setBeeminderToken(token || null);
      setBeeminderIntentGoals(intentGoalsYaml || null);
      setBeeminderMinutesPerUnit(Number(minutesPerUnit) || 15);
      setFeedback({ type: "success", message: "Saved" });
    } catch {
      setFeedback({ type: "error", message: "Failed to save" });
    }
    setSaving(false);
  };

  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-3">Integrations â€” Beeminder</h2>
      <p class="text-xs text-gray-500 mb-3">
        Map intentions to Beeminder goal slugs. Sessions with unmapped intents cannot be sent to Beeminder.
      </p>
      {!authUser && (
        <p class="text-xs text-gray-400 mb-2">Log in to configure Beeminder.</p>
      )}
      {loading
        ? <p class="text-sm text-gray-500">Loading...</p>
        : (
          <div class="space-y-3 max-w-sm">
            <div>
              <Label>Auth Token</Label>
              <Input
                type="password"
                value={token}
                onChange={setToken}
                placeholder="Beeminder API token"
                className="w-full"
                size="sm"
                disabled={!authUser}
              />
            </div>
            <div>
              <Label>Intent Goals (YAML)</Label>
              <textarea
                value={intentGoalsYaml}
                onInput={(e) => setIntentGoalsYaml((e.target as HTMLTextAreaElement).value)}
                disabled={!authUser}
                rows={6}
                className="w-full mt-1 px-3 py-2 text-sm font-mono border border-gray-300 rounded bg-white disabled:opacity-50 disabled:bg-gray-50"
                placeholder={DEFAULT_INTENT_GOALS_YAML}
                spellcheck={false}
              />
              <p class="text-xs text-gray-400 mt-1">
                Format: <code>intention: goal-slug</code> per line. Leave empty to disable Beeminder.
              </p>
            </div>
            <div>
              <Label>Minutes per Unit</Label>
              <Input
                type="number"
                value={minutesPerUnit}
                onChange={setMinutesPerUnit}
                placeholder="15"
                className="w-full"
                size="sm"
                disabled={!authUser}
              />
            </div>
            <div class="flex items-center gap-3">
              <button
                onClick={handleSave}
                disabled={!authUser || saving}
                class="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
              {feedback && (
                <span
                  class={`text-sm ${
                    feedback.type === "success"
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                >
                  {feedback.message}
                </span>
              )}
            </div>
          </div>
        )}
    </section>
  );
}

// --- Toggl Section ---

function TogglSection(
  { authUser }: { authUser: ReturnType<typeof getAuthUser> },
) {
  const [token, setToken] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [feedback, setFeedback] = useState<
    { type: "success" | "error"; message: string } | null
  >(null);

  useEffect(() => {
    if (!authUser) {
      setLoading(false);
      return;
    }
    getPreferences()
      .then(async (prefs) => {
        const hasServerPrefs =
          !!(prefs.toggl_api_token || prefs.toggl_workspace_id);
        if (hasServerPrefs) {
          setToken(prefs.toggl_api_token || "");
          setWorkspaceId(prefs.toggl_workspace_id || "");
          return;
        }
        // Migrate localStorage values to the server
        const localToken = getTogglApiToken() || "";
        const localWorkspace = getTogglWorkspaceId() || "";
        setToken(localToken);
        setWorkspaceId(localWorkspace);
        if (localToken || localWorkspace) {
          await setPreferences({
            toggl_api_token: localToken,
            toggl_workspace_id: localWorkspace,
          }).catch(() => {});
        }
      })
      .catch(() => {
        setToken(getTogglApiToken() || "");
        setWorkspaceId(getTogglWorkspaceId() || "");
      })
      .finally(() => setLoading(false));
  }, [authUser]);

  const handleFetchWorkspace = async () => {
    if (!token) return;
    setFetching(true);
    setFeedback(null);
    try {
      const resp = await fetch("/api/integrations/toggl/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!resp.ok) {
        setFeedback({ type: "error", message: "Failed to fetch workspace" });
      } else {
        const data = await resp.json();
        setWorkspaceId(String(data.workspaceId));
        setFeedback({ type: "success", message: "Workspace fetched" });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error" });
    }
    setFetching(false);
  };

  const handleSave = async () => {
    if (!authUser) return;
    setSaving(true);
    setFeedback(null);
    try {
      await setPreferences({
        toggl_api_token: token,
        toggl_workspace_id: workspaceId,
      });
      setTogglApiToken(token || null);
      setTogglWorkspaceId(workspaceId || null);
      setFeedback({ type: "success", message: "Saved" });
    } catch {
      setFeedback({ type: "error", message: "Failed to save" });
    }
    setSaving(false);
  };

  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-3">
        Integrations â€” Toggl Track [BETA]
      </h2>
      <p class="text-xs text-gray-500 mb-3">
        Send completed work sessions to Toggl from the History timeline.
      </p>
      {!authUser && (
        <p class="text-xs text-gray-400 mb-2">
          Log in to configure Toggl Track.
        </p>
      )}
      {loading
        ? <p class="text-sm text-gray-500">Loading...</p>
        : (
          <div class="space-y-3 max-w-sm">
            <div>
              <Label>API Token</Label>
              <Input
                type="password"
                value={token}
                onChange={setToken}
                placeholder="Toggl API token"
                className="w-full"
                size="sm"
                disabled={!authUser}
              />
              <p class="text-xs text-gray-400 mt-1">
                Find your token at{" "}
                <a
                  href="https://track.toggl.com/profile"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-blue-500 hover:underline"
                >
                  track.toggl.com/profile
                </a>
              </p>
            </div>
            <div>
              <Label>Workspace ID</Label>
              <div class="flex gap-2">
                <Input
                  value={workspaceId}
                  onChange={setWorkspaceId}
                  placeholder="e.g. 1234567"
                  className="flex-1"
                  size="sm"
                  disabled={!authUser}
                />
                <button
                  onClick={handleFetchWorkspace}
                  disabled={!authUser || !token || fetching}
                  class="bg-gray-100 border border-gray-300 text-gray-700 px-3 py-1 rounded text-sm hover:bg-gray-200 disabled:opacity-50"
                >
                  {fetching ? "..." : "Fetch"}
                </button>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <button
                onClick={handleSave}
                disabled={!authUser || saving}
                class="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
              {feedback && (
                <span
                  class={`text-sm ${
                    feedback.type === "success"
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                >
                  {feedback.message}
                </span>
              )}
            </div>
          </div>
        )}
    </section>
  );
}

function DataManagementSection() {
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [keepAppearance, setKeepAppearance] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    if (working) return;
    setConfirming(false);
    setTyped("");
    setError("");
  };

  const wipe = async () => {
    if (typed !== "DELETE") return;
    setWorking(true);
    setError("");
    try {
      await wipeAllData({ keepAppearance });
      window.location.assign("/");
    } catch {
      setError("The data could not be wiped. Nothing was removed locally.");
      setWorking(false);
    }
  };

  return (
    <section id="data-management" class="bg-white rounded-lg border border-red-200 p-6">
      <h2 class="text-lg font-semibold mb-2">Data Management</h2>
      <p class="text-sm text-gray-600 mb-3">
        Permanently remove your tasks, focus records, timer state, history, streaks, analytics, and saved settings.
      </p>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        class="bg-red-600 text-white px-4 py-2 rounded text-sm hover:bg-red-700"
      >
        Wipe All Data
      </button>
      {confirming && (
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="wipe-title">
          <div class="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 id="wipe-title" class="text-lg font-semibold text-red-700">Wipe all data?</h3>
            <p class="text-sm text-gray-700 mt-2">
              This permanently erases tasks, subtasks, estimates, focus records, ratings, tags, timer state, break balance, session history, streaks, analytics caches, and saved settings. The application itself will remain installed.
            </p>
            <button type="button" onClick={() => void exportFullBackup()} class="mt-4 text-sm text-blue-600 hover:underline">
              Export Backup First
            </button>
            <label class="flex items-center gap-2 mt-4 text-sm text-gray-700">
              <input type="checkbox" checked={keepAppearance} onChange={(event) => setKeepAppearance(event.currentTarget.checked)} />
              Keep appearance preferences
            </label>
            <p class="text-xs text-gray-500 mt-1">By default, the selected appearance is wiped too.</p>
            <label class="block text-sm font-medium mt-4 text-gray-700">
              Type DELETE to enable permanent deletion
              <input value={typed} onInput={(event) => setTyped((event.target as HTMLInputElement).value)} class="block w-full mt-1 border border-gray-300 rounded px-3 py-2" autoComplete="off" />
            </label>
            {error && <p class="text-sm text-red-600 mt-2">{error}</p>}
            <div class="flex justify-end gap-2 mt-5">
              <button type="button" onClick={close} disabled={working} class="px-3 py-2 text-sm text-gray-600">Cancel</button>
              <button type="button" onClick={() => void wipe()} disabled={typed !== "DELETE" || working} class="px-3 py-2 rounded text-sm bg-red-700 text-white disabled:opacity-40">{working ? "Wiping..." : "Permanently Wipe Data"}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// --- Notification Section ---

function NotificationSection() {
  const [enabled, setEnabled] = useState(() => getNotificationsEnabled());
  const [threshold, setThreshold] = useState(() => String(getNotificationThresholdHours()));
  const [permission, setPermission] = useState(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unavailable"
  );
  const [notificationPreferences, setNotificationPreferences] = useState(() => getNotificationPreferences());
  const notificationLabels: Array<[NotificationKind, string]> = [
    ["focusCheckpoint", "Focus checkpoints"], ["goalReached", "Daily goal reached"], ["breakThreshold", "Break balance threshold"],
    ["breakDebt", "Break debt entered"], ["deadlineApproaching", "Deadline approaching"], ["deadlineCrossed", "Projected finish crosses deadline"],
  ];

  const handleEnableTest = async () => {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      setNotificationsEnabled(true);
      setEnabled(true);
      new Notification("Third Timer", { body: "Notifications are working!" });
    }
  };

  const handleToggle = () => {
    const next = !enabled;
    setNotificationsEnabled(next);
    setEnabled(next);
  };

  const handleThresholdChange = (val: string) => {
    setThreshold(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      setNotificationThresholdHours(num);
    }
  };

  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-3">Notifications</h2>
      <p class="text-xs text-gray-500 mb-3">
        Get a browser notification when your timer has been running for a long time.
      </p>
      {permission === "unavailable" ? (
        <p class="text-sm text-gray-500">
          Notifications are not supported in this browser.
        </p>
      ) : (
        <div class="space-y-3 max-w-sm">
          {permission === "denied" ? (
            <p class="text-sm text-amber-600">
              Notifications are blocked. Please allow notifications for this site in your browser settings.
            </p>
          ) : permission !== "granted" ? (
            <button
              onClick={handleEnableTest}
              class="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
            >
              Enable & Test
            </button>
          ) : (
            <>
              <div class="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="notifications-enabled"
                  checked={enabled}
                  onChange={handleToggle}
                  class="rounded"
                />
                <label for="notifications-enabled" class="text-sm text-gray-700">
                  Enabled
                </label>
              </div>
              <button
                onClick={handleEnableTest}
                class="text-sm text-blue-600 hover:underline"
              >
                Send test notification
              </button>
            </>
          )}
          <div>
            <Label>Threshold (hours)</Label>
            <Input
              type="number"
              value={threshold}
              onChange={handleThresholdChange}
              placeholder="8"
              className="w-full"
              size="sm"
            />
          </div>
          <div class="border-t border-gray-100 pt-3 space-y-2">
            <p class="text-xs font-semibold text-gray-600">Notification types</p>
            {notificationLabels.map(([kind, label]) => (
              <label key={kind} class="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={notificationPreferences[kind]} onChange={(event) => { const enabled = event.currentTarget.checked; setNotificationPreference(kind, enabled); setNotificationPreferences((previous) => ({ ...previous, [kind]: enabled })); }} />
                {label}
              </label>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// --- TagTime Section ---

function TagTimeSection() {
  const [enabled, setEnabled] = useState(() => getTagTimeEnabled());
  const [gapMinutes, setGapMinutes] = useState(() => String(Math.round(getTagTimeGap() / 60)));
  const [permission, setPermission] = useState(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unavailable"
  );

  const handleToggle = () => {
    const next = !enabled;
    setTagTimeEnabled(next);
    setEnabled(next);
  };

  const handleRequestPermission = async () => {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      setTagTimeEnabled(true);
      setEnabled(true);
      new Notification("TagTime Ping", { body: "TagTime notifications are working!" });
    }
  };

  const handleGapChange = (val: string) => {
    setGapMinutes(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      setTagTimeGap(Math.round(num * 60));
    }
  };

  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-3">TagTime Pings</h2>
      <p class="text-xs text-gray-500 mb-3">
        Stochastic time-tracking pings at random intervals (Poisson process).
        Requires browser notification permission. Changes take effect on next page load.
      </p>
      {permission === "unavailable" ? (
        <p class="text-sm text-gray-500">
          Notifications are not supported in this browser.
        </p>
      ) : (
        <div class="space-y-3 max-w-sm">
          {permission === "denied" ? (
            <p class="text-sm text-amber-600">
              Notifications are blocked. Please allow notifications for this site in your browser settings.
            </p>
          ) : permission !== "granted" ? (
            <button
              onClick={handleRequestPermission}
              class="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
            >
              Enable Notifications
            </button>
          ) : (
            <>
              <div class="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="tagtime-enabled"
                  checked={enabled}
                  onChange={handleToggle}
                  class="rounded"
                />
                <label for="tagtime-enabled" class="text-sm text-gray-700">
                  Enabled
                </label>
              </div>
              <div>
                <Label>Average gap between pings (minutes)</Label>
                <Input
                  type="number"
                  value={gapMinutes}
                  onChange={handleGapChange}
                  placeholder="45"
                  className="w-full"
                  size="sm"
                />
                <p class="text-xs text-gray-400 mt-1">
                  Default: 45 minutes. Use a small value (e.g. 0.5) for testing.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

// --- Focus Mode Section ---

const DEFAULT_FOCUS_YAML = `sections:
  header: false
  stats: true
  breakFraction: false
  resetSession: false
  history: false
  helpText: false
  footer: false
`;

function FocusModeSection(
  { authUser }: { authUser: ReturnType<typeof getAuthUser> },
) {
  const [yamlText, setYamlText] = useState(DEFAULT_FOCUS_YAML);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<
    { type: "success" | "error"; message: string } | null
  >(null);

  useEffect(() => {
    if (!authUser) {
      setLoading(false);
      return;
    }
    getPreferences()
      .then((prefs) => {
        if (prefs.focus_mode_config) {
          setYamlText(prefs.focus_mode_config);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authUser]);

  const handleSave = async () => {
    if (!authUser) return;
    setFeedback(null);

    // Validate YAML
    try {
      const parsed = yaml.load(yamlText);
      if (!parsed || typeof parsed !== "object" || !(parsed as Record<string, unknown>).sections) {
        setFeedback({ type: "error", message: "YAML must have a 'sections' key" });
        return;
      }
    } catch (e) {
      setFeedback({ type: "error", message: `Invalid YAML: ${(e as Error).message}` });
      return;
    }

    setSaving(true);
    try {
      await setPreferences({ focus_mode_config: yamlText });
      // Sync to localStorage so the main app picks it up
      setFocusModeConfig(yamlText);
      setFeedback({ type: "success", message: "Saved" });
    } catch {
      setFeedback({ type: "error", message: "Failed to save" });
    }
    setSaving(false);
  };

  return (
    <section class="bg-white rounded-lg border border-gray-200 p-6">
      <h2 class="text-lg font-semibold mb-3">Focus Mode</h2>
      <p class="text-xs text-gray-500 mb-3">
        Configure which UI sections are visible when focus mode is enabled.
        Toggle focus mode on/off from the main timer page.
      </p>
      {!authUser && (
        <p class="text-xs text-gray-400 mb-2">Log in to configure focus mode.</p>
      )}
      {loading
        ? <p class="text-sm text-gray-500">Loading...</p>
        : (
          <div class="space-y-3 max-w-sm">
            <div>
              <Label>YAML Configuration</Label>
              <textarea
                value={yamlText}
                onInput={(e) => setYamlText((e.target as HTMLTextAreaElement).value)}
                disabled={!authUser}
                rows={10}
                class="w-full mt-1 px-3 py-2 text-sm font-mono border border-gray-300 rounded bg-white disabled:opacity-50 disabled:bg-gray-50"
                spellcheck={false}
              />
            </div>
            <div class="flex items-center gap-3">
              <button
                onClick={handleSave}
                disabled={!authUser || saving}
                class="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
              {feedback && (
                <span
                  class={`text-sm ${
                    feedback.type === "success"
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                >
                  {feedback.message}
                </span>
              )}
            </div>
          </div>
        )}
    </section>
  );
}

// --- Settings Page ---

function SettingsPage() {
  const [authUser] = useState(() => getAuthUser());

  return (
    <Container size="md">
      <div class="flex items-center justify-between mb-6">
        <h1 class="text-xl font-bold">Settings</h1>
        <a href="/" class="text-sm text-gray-500 hover:text-gray-700">
          &larr; Back to app
        </a>
      </div>
      <div class="space-y-4">
        <AccountSection authUser={authUser} />
        <LocalProfileSection />
        <OnlineAccountSection authUser={authUser} />
        <TimerSection authUser={authUser} />
        <NotificationSection />
        <TagTimeSection />
        <FocusModeSection authUser={authUser} />
        <BeeminderSection authUser={authUser} />
        <TogglSection authUser={authUser} />
        <DataManagementSection />
      </div>
    </Container>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<SettingsPage />);


