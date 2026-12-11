import {SETTINGS_ANCESTRY} from "./utils/settings-ancestry.ts";
import {FocusModePreferences} from "./components/FocusModePreferences.tsx";
import {DEFAULT_YAML} from "./hooks/useFocusMode.ts";
import {SettingsCategories,SettingsCategory,SettingsCard} from "./components/SettingsCategories.tsx";
﻿import { layoutEditingBuild } from "./utils/layout-tags.ts";
/** @jsxImportSource react */

import "./components/interactive-theme.css";
import "./components/dialog-theme.css";
import "./components/settings-layout.css";
import { weekStartsOn } from "./utils/calendar.ts";
import { CalendarSettings } from "./components/CalendarSettings.tsx";
import { WalletResetSettings } from "./components/WalletResetSettings.tsx";
import { RecoverySettings } from "./components/RecoverySettings.tsx";
import "./components/task-surfaces.css";
import "./components/ui-refinements.css";
import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, useState } from "react";
declare const __JEQQI_DEV_WALLET__: boolean;
const DevLayout = typeof __JEQQI_DEV_WALLET__ !== "undefined" && __JEQQI_DEV_WALLET__
  ? lazy(() => import("./components/DevLayout.tsx").then(module => ({ default: module.DevLayout }))) : () => null;

import { useSettingsTaskDuty } from "./hooks/useTaskDuty.ts";
import { Container, Input, Label } from "./components/ui/index.ts";
import { getLocalProfile, saveLocalProfile } from "./utils/local-profile.ts";
import {
  getNotificationsEnabled,
  getNotificationThresholdHours,
  setNotificationsEnabled,
  setNotificationThresholdHours,
} from "./utils/passphrase.ts";
import { getPreferences, setPreferences } from "./utils/settings-api.ts";
import { AwayReasonsSettings } from "./components/AwayReasonsSettings.tsx";
import { ConfigurableReasonEditor } from "./components/ConfigurableReasonEditor.tsx";
import { AccountCloud } from "./components/AccountCloud.tsx";
import {ConnectionsSettings} from "./components/ConnectionsSettings.tsx";
import {IslamicCalendarSettings} from "./components/IslamicCalendar.tsx";
import { PrayerSettings } from "./components/PrayerSettings.tsx";
import { SalahGate } from "./components/SalahGate.tsx";
import { getFocusModeConfig, setFocusModeConfig } from "./utils/passphrase.ts";
import { exportFullBackup, restoreFullBackup, wipeAllData } from "./utils/data-management.ts";
import { getNotificationPreferences, setNotificationPreference, type NotificationKind } from "./utils/notification-service.ts";
import { loadFocusYaml } from "./utils/focus-yaml.ts";
import { loadLocalTimerState } from "./utils/local-startup.ts";
import { saveState } from "./utils/state-persistence.ts";
import { assertLocal } from "./utils/local-records.ts";
import { SystemIdleSettings } from "./components/SystemIdleSettings.tsx";
import { TimerFocusSettings } from "./components/ProductivitySettings.tsx";
import { Notification, NotificationLane } from "./components/Notification.tsx";
import { exportFocusCsv } from "./utils/focus-csv.ts";
import { UpdatesSection } from "./components/UpdatesSection.tsx";
import { persistSession } from "./utils/local-history.ts";
import { useBehaviorDay } from "./hooks/useBehaviorDay.ts";
import { loadProductivity, saveProductivity } from "./utils/productivity.ts";
import { PersonalizationSettings,PersonalizationLayoutSettings } from "./components/PersonalizationSettings.tsx";
import { BreakGraceSettings } from "./components/BreakGraceSettings.tsx";
import { ColdTurkeySection } from "./components/ColdTurkeySection.tsx";
import { endSchoolAccessBeforeDataChange } from "./utils/school-youtube-runtime.ts";
import { UnsavedNavigation,UnsavedNavigationHost } from "./components/UnsavedNavigation.tsx";
import "./components/continuation-layout.css";

// --- Break Fraction Presets ---

// --- Account Section ---

function LocalProfileSection({ onSaved }: { onSaved: () => void }) {
  const [displayName,setDisplayName]=useState(()=>getLocalProfile().displayName);
  const [saved,setSaved]=useState(displayName);
  const commit=()=>{saveLocalProfile({...getLocalProfile(),displayName});setSaved(displayName);onSaved();};
  return (
    <section id="local-profile" className="bg-white rounded-lg border border-gray-200 p-6" data-layout-id={layoutEditingBuild ? "local-profile-s-p-6-2194ab" : undefined}>
      <h2 className="text-lg font-semibold mb-2" data-layout-id={layoutEditingBuild ? "local-profile-s-local-profile-dcf90a" : undefined}>Local Profile</h2>
      <p className="text-xs text-gray-500 mb-3" data-layout-id={layoutEditingBuild ? "local-profile-s-this-profile-is-b36f53" : undefined}>This profile is stored on this device and does not require an online account.</p>
      <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "local-profile-s-profile-id-6e46d2" : undefined}>Profile ID: {getLocalProfile().id}</p>
      <Input value={displayName} onChange={setDisplayName} placeholder="Display name" className="w-full max-w-sm"  layoutId={layoutEditingBuild ? "local-profile-s-w-full-06274b" : undefined}/>
      <button type="button" disabled={displayName===saved} onClick={commit} className="mt-3 bg-gray-100 border border-gray-300 text-gray-700 px-3 py-1.5 rounded text-sm" data-layout-id={layoutEditingBuild ? "local-profile-s-save-local-profi-ffdbeb" : undefined}>Save local profile</button>
      {/* TODO: human review of specification-provided dirty state copy. */}
      <p role="status" data-layout-id={layoutEditingBuild ? "local-profile-s-p-1adbf2" : undefined}>{displayName!==saved?"Unsaved changes":""}</p>
      <UnsavedNavigation dirty={displayName!==saved} onSave={commit} onDiscard={()=>setDisplayName(saved)}/>
    </section>
  );
}

// --- Timer Section ---

function DataManagementSection() {
  const exportCsv = () => exportFocusCsv(loadProductivity());
  // TODO: human review of diagnostic copy.
  const [backupError, setBackupError] = useState("");
  const exportBackup = () => {
    setBackupError("");
    // TODO: human review of backup diagnostic copy.
    void exportFullBackup().catch(() => setBackupError("Could not export the backup. Check your local data."));
  };
  const restoreBackup = async (file: File) => {
    try {
      await endSchoolAccessBeforeDataChange();
      restoreFullBackup(await file.text());
      window.location.assign("/");
    } catch {
      // TODO: human review of restore diagnostic copy.
      // TODO: human review of diagnostic copy.
      setBackupError("Could not restore the backup. Check the backup file.");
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
      await endSchoolAccessBeforeDataChange();
      await wipeAllData({ keepAppearance });
      window.location.assign("/");
    } catch {
      setError("The data could not be wiped. Nothing was removed locally.");
      setWorking(false);
    }
  };

  return (
    <section id="data-management" className="bg-white rounded-lg border border-red-200 p-6" data-layout-id={layoutEditingBuild ? "data-management-p-6-f8d077" : undefined}>
      <h2 className="text-lg font-semibold mb-2" data-layout-id={layoutEditingBuild ? "data-management-data-amp-backup-67ffe3" : undefined}>Data &amp; Backup</h2>
      {/* TODO: human review of backup/restore copy. */}
      <div className="mb-4 space-y-2" data-layout-id={layoutEditingBuild ? "data-management-div-56dcef" : undefined}>
        <button type="button" onClick={exportCsv} className="block text-sm text-blue-600 hover:underline" data-layout-id={layoutEditingBuild ? "data-management-export-focus-csv-c6d49d" : undefined}>Export focus CSV</button>
        <button type="button" onClick={exportBackup} className="text-sm text-blue-600 hover:underline" data-layout-id={layoutEditingBuild ? "data-management-export-full-back-708ec2" : undefined}>Export full backup</button>
        <label className="block text-sm" data-layout-id={layoutEditingBuild ? "data-management-restore-full-bac-399d33" : undefined}>Restore full backup
          <input type="file" accept="application/json" aria-label="Restore full backup" className="block mt-1" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void restoreBackup(file); event.currentTarget.value = ""; }}  data-layout-id={layoutEditingBuild ? "data-management-restore-full-bac-3502cf" : undefined}/>
        </label>
        {/* TODO: human review of restore copy. */}<p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "data-management-restoring-replac-a3510d" : undefined}>Restoring replaces current data. Export a full backup first.</p>
        {backupError && <p role="alert" className="text-sm text-red-600" data-layout-id={layoutEditingBuild ? "data-management-p-9aa2e2" : undefined}>{backupError}</p>}
      </div>
      <div data-layout-id={layoutEditingBuild ? "settings-div-69666fc0" : undefined} className="settings-destructive" data-layout-transparent={layoutEditingBuild?"":undefined}><h3 data-layout-id={layoutEditingBuild ? "settings-h3-4a101aad" : undefined}>Wipe All Data</h3>
      <p className="text-sm text-gray-600 mb-3" data-layout-id={layoutEditingBuild ? "data-management-permanently-remo-8349d4" : undefined}>
        Permanently remove your tasks, focus records, timer state, history, streaks, analytics, and saved settings.
      </p>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="bg-red-600 text-white px-4 py-2 rounded text-sm hover:bg-red-700"
       data-layout-id={layoutEditingBuild ? "data-management-hover-bg-red-700-a46e46" : undefined}>
        Wipe All Data
      </button>
      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="wipe-title" data-layout-id={layoutEditingBuild ? "data-management-inset-0-291bbb" : undefined}>
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6" data-layout-id={layoutEditingBuild ? "data-management-w-full-e00aa2" : undefined}>
            <h3 id="wipe-title" className="text-lg font-semibold text-red-700" data-layout-id={layoutEditingBuild ? "data-management-wipe-all-data-0aa089" : undefined}>Wipe all data?</h3>
            <p className="text-sm text-gray-700 mt-2" data-layout-id={layoutEditingBuild ? "data-management-this-permanently-641e02" : undefined}>
              This permanently erases tasks, subtasks, estimates, focus records, ratings, tags, timer state, break balance, session history, streaks, analytics caches, and saved settings. The application itself will remain installed.
            </p>
            <button type="button" onClick={exportBackup} className="mt-4 text-sm text-blue-600 hover:underline" data-layout-id={layoutEditingBuild ? "data-management-export-backup-fi-afd3ba" : undefined}>
              Export Backup First
            </button>
            {backupError && <p role="alert" className="text-sm text-red-600 mt-2" data-layout-id={layoutEditingBuild ? "data-management-p-ed6685" : undefined}>{backupError}</p>}
            <label className="flex items-center gap-2 mt-4 text-sm text-gray-700" data-layout-id={layoutEditingBuild ? "data-management-keep-appearance-c0ea6d" : undefined}>
              <input type="checkbox" checked={keepAppearance} onChange={(event) => setKeepAppearance(event.currentTarget.checked)}  data-layout-id={layoutEditingBuild ? "data-management-input-aa7d58" : undefined}/>
              Keep appearance preferences
            </label>
            <p className="text-xs text-gray-500 mt-1" data-layout-id={layoutEditingBuild ? "data-management-by-default-the-s-cdec64" : undefined}>By default, the selected appearance is wiped too.</p>
            <label className="block text-sm font-medium mt-4 text-gray-700" data-layout-id={layoutEditingBuild ? "data-management-type-delete-to-e-f6fa05" : undefined}>
              Type DELETE to enable permanent deletion
              <input value={typed} onInput={(event) => setTyped((event.target as HTMLInputElement).value)} className="block w-full mt-1 border border-gray-300 rounded px-3 py-2" autoComplete="off"  data-layout-id={layoutEditingBuild ? "data-management-w-full-d97091" : undefined}/>
            </label>
            {error && <p className="text-sm text-red-600 mt-2" data-layout-id={layoutEditingBuild ? "data-management-p-eca58e" : undefined}>{error}</p>}
            <div className="flex justify-end gap-2 mt-5" data-layout-id={layoutEditingBuild ? "data-management-div-4f08f4" : undefined}>
              <button type="button" onClick={close} disabled={working} className="px-3 py-2 text-sm text-gray-600" data-layout-id={layoutEditingBuild ? "data-management-cancel-110c64" : undefined}>Cancel</button>
              <button type="button" onClick={() => void wipe()} disabled={typed !== "DELETE" || working} className="px-3 py-2 rounded text-sm bg-red-700 text-white disabled:opacity-40" data-layout-id={layoutEditingBuild ? "data-management-disabled-opacity-5996d8" : undefined}>{working ? "Wiping..." : "Permanently Wipe Data"}</button>
            </div>
          </div>
        </div>
      )}
      </div>
    </section>
  );
}

// --- Notification Section ---

function NotificationSection() {
  const [enabled, setEnabled] = useState(() => getNotificationsEnabled());
  const [threshold, setThreshold] = useState(() => String(getNotificationThresholdHours()));
  const [permission, setPermission] = useState(() =>
    typeof globalThis.Notification !== "undefined" ? globalThis.Notification.permission : "unavailable"
  );
  const [notificationPreferences, setNotificationPreferences] = useState(() => getNotificationPreferences());
  const notificationLabels: Array<[NotificationKind, string]> = [
    ["focusCheckpoint", "Focus checkpoints"], ["goalReached", "Daily goal reached"], ["breakThreshold", "Break balance threshold"],
    ["breakDebt", "Break debt entered"], ["deadlineApproaching", "Deadline approaching"], ["deadlineCrossed", "Projected finish crosses deadline"],
  ];

  const handleEnableTest = async () => {
    if (typeof globalThis.Notification === "undefined") return;
    const result = await globalThis.Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      setNotificationsEnabled(true);
      setEnabled(true);
      new globalThis.Notification("J.E.Q.Q.I.", { body: "Notifications are working!" });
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
    <section id="notifications" className="bg-white rounded-lg border border-gray-200 p-6" data-layout-id={layoutEditingBuild ? "notification-se-p-6-1da246" : undefined}>
      <h2 className="text-lg font-semibold mb-3" data-layout-id={layoutEditingBuild ? "notification-se-notifications-478178" : undefined}>Notifications</h2>
      <p className="text-xs text-gray-500 mb-3" data-layout-id={layoutEditingBuild ? "notification-se-get-a-browser-no-c09dfe" : undefined}>
        Get a browser notification when your timer has been running for a long time.
      </p>
      {permission === "unavailable" ? (
        <p className="text-sm text-gray-500" data-layout-id={layoutEditingBuild ? "notification-se-notifications-ar-a0bfc2" : undefined}>
          Notifications are not supported in this browser.
        </p>
      ) : (
        <div className="notification-settings" data-layout-id={layoutEditingBuild ? "notification-se-notification-set-c42990" : undefined}>
          <div className="notification-controls" data-layout-id={layoutEditingBuild ? "notification-se-notification-con-dedfec" : undefined}>
          {permission === "denied" ? (
            <p className="text-sm text-amber-600" data-layout-id={layoutEditingBuild ? "notification-se-notifications-ar-c1d05f" : undefined}>
              Notifications are blocked. Please allow notifications for this site in your browser settings.
            </p>
          ) : permission !== "granted" ? (
            <button
              onClick={handleEnableTest}
              className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
             data-layout-id={layoutEditingBuild ? "notification-se-hover-bg-blue-70-e5e1f0" : undefined}>
              Enable & Test
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2" data-layout-id={layoutEditingBuild ? "notification-se-div-e33c43" : undefined}>
                <input
                  type="checkbox"
                  id="notifications-enabled"
                  checked={enabled}
                  onChange={handleToggle}
                  className="rounded"
                 data-layout-id={layoutEditingBuild ? "notification-se-input-06db9e" : undefined}/>
                <label htmlFor="notifications-enabled" className="text-sm text-gray-700" data-layout-id={layoutEditingBuild ? "notification-se-enabled-2e1293" : undefined}>
                  Enabled
                </label>
              </div>
              <button
                onClick={handleEnableTest}
                className="text-sm text-blue-600 hover:underline"
               data-layout-id={layoutEditingBuild ? "notification-se-send-test-notifi-a73f4d" : undefined}>
                Send test notification
              </button>
            </>
          )}
          <div className="notification-threshold" data-layout-id={layoutEditingBuild ? "notification-se-notification-thr-06d097" : undefined}>
            <Label>Threshold (hours)</Label>
            <Input
              type="number"
              value={threshold}
              onChange={handleThresholdChange}
              placeholder="8"
              className="w-full"
              size="sm"
             layoutId={layoutEditingBuild ? "notification-se-w-full-0f79a1" : undefined}/>
          </div>
          </div>
          <div className="border-t border-gray-100 pt-3 mt-3" data-layout-id={layoutEditingBuild ? "notification-se-div-1b32d6" : undefined}>
            <p className="text-xs font-semibold text-gray-600" data-layout-id={layoutEditingBuild ? "notification-se-notification-typ-514af1" : undefined}>Notification types</p>
            <div className="notification-types" data-layout-id={layoutEditingBuild ? "notification-se-notification-typ-7e97c6" : undefined}>
            {notificationLabels.map(([kind, label]) => (
              <label key={kind} className="flex items-center gap-2 text-sm text-gray-700" data-layout-context={layoutEditingBuild ? kind : undefined} data-layout-id={layoutEditingBuild ? "notification-se-label-502582" : undefined}>
                <input type="checkbox" checked={notificationPreferences[kind]} onChange={(event) => { const enabled = event.currentTarget.checked; setNotificationPreference(kind, enabled); setNotificationPreferences((previous) => ({ ...previous, [kind]: enabled })); }}  data-layout-id={layoutEditingBuild ? "notification-se-input-c6798d" : undefined}/>
                {label}
              </label>
            ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// --- TagTime Section ---

// --- Focus Mode Section ---

const DEFAULT_FOCUS_YAML = DEFAULT_YAML;

function FocusModeSection() {
  const [yamlText, setYamlText] = useState(DEFAULT_FOCUS_YAML);
  const [savedYaml,setSavedYaml]=useState(DEFAULT_FOCUS_YAML);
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
          setSavedYaml(prefs.focus_mode_config);
        }
      })
      .catch(() => setFeedback({type:"error",message:"Could not load the configuration."}))
      .finally(() => setLoading(false));
  }, []);

  useEffect(()=>{
    const refresh=()=>{if(yamlText===savedYaml){const next=getFocusModeConfig()??DEFAULT_YAML;setYamlText(next);setSavedYaml(next);}};
    addEventListener("jeqqi-focus-config",refresh);return()=>removeEventListener("jeqqi-focus-config",refresh);
  },[yamlText,savedYaml]);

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
      const preferences=await getPreferences();
      assertLocal((preferences.focus_mode_config??DEFAULT_YAML)===savedYaml);
      await setPreferences({ ...preferences,focus_mode_config: yamlText });
      // Sync to localStorage so the main app picks it up
      setFocusModeConfig(yamlText);
      setSavedYaml(yamlText);
      setFeedback({ type: "success", message: "Saved" });
    } catch {
      setFeedback({ type: "error", message: "Failed to save" });
    }
    setSaving(false);
  };

  return (
    <section className="bg-white rounded-lg border border-gray-200 p-6" data-layout-id={layoutEditingBuild ? "focus-mode-sect-p-6-2dd33b" : undefined}>
      <h2 className="text-lg font-semibold mb-3" data-layout-id={layoutEditingBuild ? "focus-mode-sect-focus-mode-18d629" : undefined}>Focus Mode</h2>
      {/* TODO: human review of specification-provided dirty-state copy and Latin load error. */}
      <p role="status" data-layout-id={layoutEditingBuild ? "focus-mode-sect-p-d809d4" : undefined}>{yamlText!==savedYaml?"Unsaved changes":""}</p>
      <UnsavedNavigation dirty={yamlText!==savedYaml} onSave={async()=>{const parsed=loadFocusYaml(yamlText);assertLocal(parsed&&typeof parsed==="object"&&(parsed as Record<string,unknown>).sections);const preferences=await getPreferences();assertLocal((preferences.focus_mode_config??DEFAULT_YAML)===savedYaml);await setPreferences({...preferences,focus_mode_config:yamlText});setFocusModeConfig(yamlText);setSavedYaml(yamlText);}} onDiscard={()=>setYamlText(savedYaml)}/>
      <p className="text-xs text-gray-500 mb-3" data-layout-id={layoutEditingBuild ? "focus-mode-sect-configure-which-f3f40a" : undefined}>
        Configure which UI sections are visible when focus mode is enabled.
        Toggle focus mode on/off from the main timer page.
      </p>
      {loading
        ? <p className="text-sm text-gray-500" data-layout-id={layoutEditingBuild ? "focus-mode-sect-loading-7c6246" : undefined}>Loading...</p>
        : (
          <div className="space-y-3 max-w-sm" data-layout-id={layoutEditingBuild ? "focus-mode-sect-div-46610c" : undefined}>
            <div data-layout-id={layoutEditingBuild ? "focus-mode-sect-div-1090c3" : undefined}>
              <Label>YAML Configuration</Label>
              <textarea
                value={yamlText}
                onInput={(e) => setYamlText((e.target as HTMLTextAreaElement).value)}
                rows={10}
                className="w-full mt-1 px-3 py-2 text-sm font-mono border border-gray-300 rounded bg-white disabled:opacity-50 disabled:bg-gray-50"
                spellCheck={false}
               data-layout-id={layoutEditingBuild ? "focus-mode-sect-w-full-62befb" : undefined}/>
            </div>
            <div className="flex items-center gap-3" data-layout-id={layoutEditingBuild ? "focus-mode-sect-div-647393" : undefined}>
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
               data-layout-id={layoutEditingBuild ? "focus-mode-sect-hover-bg-blue-70-1f86da" : undefined}>
                {saving ? "Saving..." : "Save"}
              </button>
              {feedback && (
                <span
                  className={`text-sm ${
                    feedback.type === "success"
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                 data-layout-id={layoutEditingBuild ? "focus-mode-sect-span-acfb0b" : undefined}>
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
  useSettingsTaskDuty();
  const [calendarWeekStart,setCalendarWeekStart]=useState(()=>weekStartsOn(loadProductivity()));
  const [notification, setNotification] = useState(0);
  const behaviorError = useBehaviorDay(async () => ({ state: await loadLocalTimerState(), store: loadProductivity(), loading: false }),
    async (state, store, cutoff) => {
      saveProductivity(store);
      if (cutoff !== undefined) {
        persistSession({ workTime: state.totalWorkTime, breakTime: state.totalBreakTime, breakFraction: state.breakFraction,
          sessionStartedAt: state.sessionStartedAt, sessionId: state.sessionId, endedAt: cutoff, explicitSession: true });
        assertLocal((await saveState(state)).success);
      }
    });

  return (
    <Container size="lg" className="settings-screen">
      <UnsavedNavigationHost/>
      <Suspense fallback={null}><DevLayout /></Suspense>
      {/* TODO: human review of the retained profile feedback in the header notification lane. */}
      <NotificationLane>{notification > 0 && <Notification key={notification} message="Saved locally" type="success" onClose={() => setNotification(0)} />}</NotificationLane>
        {/* TODO: human review of native idle diagnostic copy. */}
        {behaviorError !== null && <p role="alert" className="text-sm text-red-600" data-layout-id={layoutEditingBuild ? "settings-page-behavior-day-or-9d6cd7" : undefined}>Behavior Day or system idle update failed: {behaviorError}</p>}
      {/* TODO: human review of the English workspace region labels. */}
      {/* TODO: human review of the specification-provided Timer & Session heading. */}
{/* TODO: human review of the specification-provided Integrations heading. */}
{/* TODO: human review of the specification-provided Advanced heading. */}
      <SettingsCategories header={<div className="settings-header flex items-center justify-between" data-layout-id={layoutEditingBuild ? "settings-page-settings-header-0eae96" : undefined}>
        <h1 className="header-brand text-xl font-bold" data-layout-id={layoutEditingBuild ? "settings-page-header-brand-6897b5" : undefined}>Settings</h1>
        <a href="/" className="header-controls text-sm text-gray-500 hover:text-gray-700" data-layout-id={layoutEditingBuild ? "settings-page-header-controls-41532e" : undefined}>
          &larr; Back to app
        </a>
      </div>}>
        <SettingsCategory id="general" label="General">
          <SettingsCard title="Timer & Sessions" className="settings-timer" layoutId={layoutEditingBuild?"settings-page-settings-timer-bbba02":undefined}><SystemIdleSettings /><a data-layout-id={layoutEditingBuild?"settings-adaptive-schedule-link":undefined} href="./adaptive.html">Open Adaptive Schedule</a></SettingsCard>
          <SettingsCard title="Goals & Checkpoints"><TimerFocusSettings /></SettingsCard>
          <SettingsCard title="Activity Reasons"><details data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.timer:undefined} data-layout-id={layoutEditingBuild ? "settings-page-details-b799dc" : undefined}><summary data-layout-id={layoutEditingBuild ? "settings-page-manage-away-reas-167412" : undefined}>Manage Away Reasons</summary><AwayReasonsSettings /></details><details data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.timer:undefined} data-layout-id={layoutEditingBuild ? "settings-page-details-146afd" : undefined}><summary data-layout-id={layoutEditingBuild ? "settings-page-manage-break-rea-f26767" : undefined}>Manage Break Reasons</summary><ConfigurableReasonEditor type="break" /></details></SettingsCard>
        </SettingsCategory>
        <SettingsCategory id="wallet" label="Break Wallet">
          <SettingsCard title="Wallet Rules"><BreakGraceSettings /><WalletResetSettings weekStart={calendarWeekStart} /></SettingsCard>
          <SettingsCard title="Debt Recovery"><RecoverySettings /></SettingsCard>
        </SettingsCategory>
        <SettingsCategory id="salah" label="Salah & Calendar">
          <PrayerSettings /><SettingsCard title="Calendar"><CalendarSettings onChange={setCalendarWeekStart} /><IslamicCalendarSettings sourceParent={SETTINGS_ANCESTRY.integrations} /></SettingsCard>
        </SettingsCategory>
        <SettingsCategory id="appearance" label="Appearance"><PersonalizationSettings showLayout={false}/><FocusModePreferences layout={<PersonalizationLayoutSettings/>}/></SettingsCategory>
        <SettingsCategory id="notifications" label="Notifications"><NotificationSection /></SettingsCategory>
        <SettingsCategory id="integrations" label="Integrations" className="settings-integrations" layoutId={layoutEditingBuild?"settings-page-settings-integra-839b58":undefined}><AccountCloud/><ConnectionsSettings/><ColdTurkeySection /></SettingsCategory>
        <SettingsCategory id="advanced" label="Data & Advanced"><DataManagementSection /><LocalProfileSection onSaved={() => setNotification(value => value + 1)} /><UpdatesSection /><details data-layout-id={layoutEditingBuild ? "settings-page-settings-focus-bde762" : undefined} className="settings-card"><summary data-layout-id={layoutEditingBuild ? "settings-summary-56c57c6f" : undefined}>Advanced Focus Mode configuration</summary><div className="settings-advanced-content" data-layout-id={layoutEditingBuild?"settings-page-settings-advance-408907":undefined}><FocusModeSection /></div></details></SettingsCategory>
      </SettingsCategories>
    </Container>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<SalahGate><SettingsPage /></SalahGate>);


