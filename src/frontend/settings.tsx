/** @jsxImportSource react */

import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { Container, Input, Label } from "./components/ui/index.ts";
import { getAuthUser, getOnlineAuthStatus } from "./utils/auth.ts";
import { getLocalProfile, saveLocalProfile, type LocalProfile } from "./utils/local-profile.ts";
import {
  getNotificationsEnabled,
  getNotificationThresholdHours,
  getTagTimeEnabled,
  getTagTimeGap,
  setTagTimeEnabled,
  setTagTimeGap,
  setNotificationsEnabled,
  setNotificationThresholdHours,
} from "./utils/passphrase.ts";
import { getPreferences, setPreferences } from "./utils/settings-api.ts";
import { setFocusModeConfig } from "./utils/passphrase.ts";
import { exportFullBackup, restoreFullBackup, wipeAllData } from "./utils/data-management.ts";
import { getNotificationPreferences, setNotificationPreference, type NotificationKind } from "./utils/notification-service.ts";
import { loadFocusYaml } from "./utils/focus-yaml.ts";
import { loadLocalTimerState } from "./utils/local-startup.ts";
import { saveState } from "./utils/state-persistence.ts";
import { assertLocal } from "./utils/local-records.ts";
import { SystemIdleSettings } from "./components/SystemIdleSettings.tsx";
import { useBehaviorDay } from "./hooks/useBehaviorDay.ts";
import { loadProductivity, saveProductivity } from "./utils/productivity.ts";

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
      <section className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-semibold mb-3">Account</h2>
        <p className="text-sm text-gray-600">
          You are not logged in. Settings are saved to the server for
          authenticated users.{" "}
          <a href="/" className="text-blue-500 hover:underline">
            Go back to the app
          </a>{" "}
          to log in.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-lg border border-gray-200 p-6">
      <h2 className="text-lg font-semibold mb-3">Account</h2>
      <p className="text-sm text-gray-700">
        Logged in as <strong>{authUser.email}</strong>
      </p>
    </section>
  );
}

function LocalProfileSection() {
  const [profile, setProfile] = useState<LocalProfile>(() => getLocalProfile());
  const [saved, setSaved] = useState(false);
  return (
    <section className="bg-white rounded-lg border border-gray-200 p-6">
      <h2 className="text-lg font-semibold mb-2">Local Profile</h2>
      <p className="text-xs text-gray-500 mb-3">This profile is stored on this device and does not require an online account.</p>
      <p className="text-xs text-gray-500 mb-2">Profile ID: {profile.id}</p>
      <Input value={profile.displayName} onChange={(displayName) => setProfile((current) => ({ ...current, displayName }))} placeholder="Display name" className="w-full max-w-sm" />
      <button type="button" onClick={() => { saveLocalProfile(profile); setSaved(true); }} className="mt-3 bg-gray-100 border border-gray-300 text-gray-700 px-3 py-1.5 rounded text-sm">Save local profile</button>
      {saved && <span className="text-xs text-green-600 ml-2">Saved locally</span>}
    </section>
  );
}

function OnlineAccountSection({ authUser }: { authUser: ReturnType<typeof getAuthUser> }) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  useEffect(() => { getOnlineAuthStatus().then(({ emailConfigured }) => setConfigured(emailConfigured)); }, []);
  return (
    <section className="bg-white rounded-lg border border-gray-200 p-6">
      <h2 className="text-lg font-semibold mb-2">Online Account / Cloud Sync</h2>
      {authUser ? <p className="text-sm text-gray-700">Signed in as <strong>{authUser.email}</strong>.</p> : configured === false ? <p className="text-sm text-gray-600">Not configured in this deployment. Online sign-in is optional; local timer data remains available offline.</p> : <p className="text-sm text-gray-600">Email magic-link sign-in is available when the deployment email provider is configured.</p>}
    </section>
  );
}

// --- Timer Section ---

function TimerSection() {
  const [currentFraction, setCurrentFraction] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadLocalTimerState().then((state) => {
      setCurrentFraction(state.breakFraction);
      setLoading(false);
    });
  }, []);

  const handleChange = async (fraction: number) => {
    setSaving(true);
      // Load current state, update break fraction, save back
    const state = await loadLocalTimerState();
    const result = await saveState({ ...state, breakFraction: fraction });
    assertLocal(result.success);
    setCurrentFraction(fraction);
    setSaving(false);
  };

  return (
    <section className="bg-white rounded-lg border border-gray-200 p-6">
      <h2 className="text-lg font-semibold mb-3">Timer</h2>
      <Label>Break Fraction</Label>
      {loading ? <p className="text-sm text-gray-500">Loading...</p> : (
        <>
          <div className="flex gap-2 mt-1">
            {BREAK_FRACTIONS.map((f) => (
              <button
                key={f.value}
                onClick={() => handleChange(f.value)}
                disabled={saving}
                title={f.description}
                className={`px-3 py-1.5 text-sm border rounded font-semibold transition-colors disabled:opacity-50 ${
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
            <p className="text-sm text-gray-600 mt-2">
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

function DataManagementSection() {
  const [backupError, setBackupError] = useState("");
  const exportBackup = () => {
    setBackupError("");
    // TODO: human review of backup diagnostic copy.
    void exportFullBackup().catch(() => setBackupError("Copia integra exportari non potest; data localia inspice."));
  };
  const restoreBackup = async (file: File) => {
    try {
      restoreFullBackup(await file.text());
      window.location.assign("/");
    } catch {
      // TODO: human review of restore diagnostic copy.
      setBackupError("Copia restitui non potest; data localia inspice.");
    }
  };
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
    <section id="data-management" className="bg-white rounded-lg border border-red-200 p-6">
      <h2 className="text-lg font-semibold mb-2">Data Management</h2>
      {/* TODO: human review of backup/restore copy. */}
      <div className="mb-4 space-y-2">
        <button type="button" onClick={exportBackup} className="text-sm text-blue-600 hover:underline">Exporta copiam integram</button>
        <label className="block text-sm">Restitue copiam integram
          <input type="file" accept="application/json" aria-label="Restitue copiam integram" className="block mt-1" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void restoreBackup(file); event.currentTarget.value = ""; }} />
        </label>
        <p className="text-xs text-gray-500">Restitutio data praesentia substituit. Prius copiam integram exporta.</p>
        {backupError && <p role="alert" className="text-sm text-red-600">{backupError}</p>}
      </div>
      <p className="text-sm text-gray-600 mb-3">
        Permanently remove your tasks, focus records, timer state, history, streaks, analytics, and saved settings.
      </p>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="bg-red-600 text-white px-4 py-2 rounded text-sm hover:bg-red-700"
      >
        Wipe All Data
      </button>
      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="wipe-title">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 id="wipe-title" className="text-lg font-semibold text-red-700">Wipe all data?</h3>
            <p className="text-sm text-gray-700 mt-2">
              This permanently erases tasks, subtasks, estimates, focus records, ratings, tags, timer state, break balance, session history, streaks, analytics caches, and saved settings. The application itself will remain installed.
            </p>
            <button type="button" onClick={exportBackup} className="mt-4 text-sm text-blue-600 hover:underline">
              Export Backup First
            </button>
            {backupError && <p role="alert" className="text-sm text-red-600 mt-2">{backupError}</p>}
            <label className="flex items-center gap-2 mt-4 text-sm text-gray-700">
              <input type="checkbox" checked={keepAppearance} onChange={(event) => setKeepAppearance(event.currentTarget.checked)} />
              Keep appearance preferences
            </label>
            <p className="text-xs text-gray-500 mt-1">By default, the selected appearance is wiped too.</p>
            <label className="block text-sm font-medium mt-4 text-gray-700">
              Type DELETE to enable permanent deletion
              <input value={typed} onInput={(event) => setTyped((event.target as HTMLInputElement).value)} className="block w-full mt-1 border border-gray-300 rounded px-3 py-2" autoComplete="off" />
            </label>
            {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
            <div className="flex justify-end gap-2 mt-5">
              <button type="button" onClick={close} disabled={working} className="px-3 py-2 text-sm text-gray-600">Cancel</button>
              <button type="button" onClick={() => void wipe()} disabled={typed !== "DELETE" || working} className="px-3 py-2 rounded text-sm bg-red-700 text-white disabled:opacity-40">{working ? "Wiping..." : "Permanently Wipe Data"}</button>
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
    <section className="bg-white rounded-lg border border-gray-200 p-6">
      <h2 className="text-lg font-semibold mb-3">Notifications</h2>
      <p className="text-xs text-gray-500 mb-3">
        Get a browser notification when your timer has been running for a long time.
      </p>
      {permission === "unavailable" ? (
        <p className="text-sm text-gray-500">
          Notifications are not supported in this browser.
        </p>
      ) : (
        <div className="space-y-3 max-w-sm">
          {permission === "denied" ? (
            <p className="text-sm text-amber-600">
              Notifications are blocked. Please allow notifications for this site in your browser settings.
            </p>
          ) : permission !== "granted" ? (
            <button
              onClick={handleEnableTest}
              className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
            >
              Enable & Test
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="notifications-enabled"
                  checked={enabled}
                  onChange={handleToggle}
                  className="rounded"
                />
                <label htmlFor="notifications-enabled" className="text-sm text-gray-700">
                  Enabled
                </label>
              </div>
              <button
                onClick={handleEnableTest}
                className="text-sm text-blue-600 hover:underline"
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
          <div className="border-t border-gray-100 pt-3 space-y-2">
            <p className="text-xs font-semibold text-gray-600">Notification types</p>
            {notificationLabels.map(([kind, label]) => (
              <label key={kind} className="flex items-center gap-2 text-sm text-gray-700">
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
    <section className="bg-white rounded-lg border border-gray-200 p-6">
      <h2 className="text-lg font-semibold mb-3">TagTime Pings</h2>
      <p className="text-xs text-gray-500 mb-3">
        Stochastic time-tracking pings at random intervals (Poisson process).
        Requires browser notification permission. Changes take effect on next page load.
      </p>
      {permission === "unavailable" ? (
        <p className="text-sm text-gray-500">
          Notifications are not supported in this browser.
        </p>
      ) : (
        <div className="space-y-3 max-w-sm">
          {permission === "denied" ? (
            <p className="text-sm text-amber-600">
              Notifications are blocked. Please allow notifications for this site in your browser settings.
            </p>
          ) : permission !== "granted" ? (
            <button
              onClick={handleRequestPermission}
              className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
            >
              Enable Notifications
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="tagtime-enabled"
                  checked={enabled}
                  onChange={handleToggle}
                  className="rounded"
                />
                <label htmlFor="tagtime-enabled" className="text-sm text-gray-700">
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
                <p className="text-xs text-gray-400 mt-1">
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

function FocusModeSection() {
  const [yamlText, setYamlText] = useState(DEFAULT_FOCUS_YAML);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<
    { type: "success" | "error"; message: string } | null
  >(null);

  useEffect(() => {
    getPreferences()
      .then((prefs) => {
        if (prefs.focus_mode_config) {
          setYamlText(prefs.focus_mode_config);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setFeedback(null);

    // Validate YAML
    try {
      const parsed = loadFocusYaml(yamlText);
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
    <section className="bg-white rounded-lg border border-gray-200 p-6">
      <h2 className="text-lg font-semibold mb-3">Focus Mode</h2>
      <p className="text-xs text-gray-500 mb-3">
        Configure which UI sections are visible when focus mode is enabled.
        Toggle focus mode on/off from the main timer page.
      </p>
      {loading
        ? <p className="text-sm text-gray-500">Loading...</p>
        : (
          <div className="space-y-3 max-w-sm">
            <div>
              <Label>YAML Configuration</Label>
              <textarea
                value={yamlText}
                onInput={(e) => setYamlText((e.target as HTMLTextAreaElement).value)}
                rows={10}
                className="w-full mt-1 px-3 py-2 text-sm font-mono border border-gray-300 rounded bg-white disabled:opacity-50 disabled:bg-gray-50"
                spellCheck={false}
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
              {feedback && (
                <span
                  className={`text-sm ${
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
  const behaviorError = useBehaviorDay(async () => ({ state: await loadLocalTimerState(), store: loadProductivity(), loading: false }),
    async (state, store, cutoff) => {
      saveProductivity(store);
      if (cutoff !== undefined) assertLocal((await saveState(state)).success);
    });

  return (
    <Container size="md">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Settings</h1>
        <a href="/" className="text-sm text-gray-500 hover:text-gray-700">
          &larr; Back to app
        </a>
      </div>
      <div className="space-y-4">
        {/* TODO: human review of native idle diagnostic copy. */}
        {behaviorError !== null && <p role="alert" className="text-sm text-red-600">Computatio diei vel inertiae defecit: {behaviorError}</p>}
        <AccountSection authUser={authUser} />
        <LocalProfileSection />
        <OnlineAccountSection authUser={authUser} />
        <TimerSection />
        <SystemIdleSettings />
        <NotificationSection />
        <TagTimeSection />
        <FocusModeSection />
        <DataManagementSection />
      </div>
    </Container>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<SettingsPage />);


