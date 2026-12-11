import {sameSettings} from "../utils/semantic-equality.ts";
import { useDevFeatures } from "../utils/dev-presentation.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { WorkspaceOverlay } from "./WorkspaceOverlay.tsx";
import { useColdTurkey, readColdTurkeyRuntime } from "../hooks/useColdTurkey.ts";
import { coldTurkeyInfo, type ColdTurkeyInfo, type ColdTurkeyDevControl } from "../utils/cold-turkey-adapter.ts";
import { DEFAULT_COLD_TURKEY, saveColdTurkeySettings, validBlockName, type ColdTurkeySettings } from "../utils/cold-turkey-policy.ts";
import type { ColdTurkeyCommand, ColdTurkeyStatus } from "../utils/cold-turkey-sync.ts";
import { useSchoolYoutube } from "../hooks/useSchoolYoutube.ts";
import { usePersonalization } from "../hooks/usePersonalization.ts";
import { savePersonalization } from "../utils/personalization.ts";
import { SchoolYoutubeSettings } from "./SchoolYoutubeSettings.tsx";
import { loadProductivity } from "../utils/productivity.ts";
import { initialTimerState } from "../utils/local-startup.ts";
import { assertLocal } from "../utils/local-records.ts";
import { loadSchoolStore, type SchoolInput } from "../utils/school-youtube.ts";
import { coldTurkeyDetection } from "../utils/cold-turkey-detection.ts";
import { UnsavedNavigation } from "./UnsavedNavigation.tsx";
import { getPreferences } from "../utils/settings-api.ts";
import { coldTurkeySettings } from "../utils/cold-turkey-policy.ts";

// TODO: human review of specification-provided English and new Latin copy throughout this feature.
const ERRORS: Record<string, string> = {
  missing: "Cold Turkey unavailable", tray_running: "Cold Turkey must be exited from the tray",
  invalid_name: "Block name is invalid.", configuration_invalid: "Cold Turkey setup needs attention",
  discovery_failed: "Cold Turkey unavailable", unavailable: "Cold Turkey unavailable",
  spawn_failed: "Cold Turkey unavailable", process_failed: "Cold Turkey setup needs attention",
  timeout: "The command outcome is unknown; check Cold Turkey.",
};
const OPTIONS: Array<[keyof Omit<ColdTurkeySettings, "enabled" | "blockName">, string]> = [
  ["allowPositiveBreak", "Allow distractions during Break when Break Wallet is positive"],
  ["blockAway", "Keep distractions blocked during Away"], ["blockPause", "Block during Pause"],
  ["allowOffDuty", "Allow distractions while Off Duty"], ["unrestrictedWeekends", "Unrestricted on weekends"],
];
const STEPS = ["Detection", "Preparation", "Cold Turkey block name", "Test", "Behavior", "Finish"];
function Receipt({ status }: { status: ColdTurkeyStatus }) {
  const outcome = status.busy ? "…" : status.result === null ? "—" : {
    start: status.result.success ? "Start succeeded" : "Could not start block",
    stop: status.result.success ? "Stop succeeded" : "Could not stop block",
  }[status.lastCommand ?? "stop"];
  return <div className="cold-turkey-receipt" aria-live="polite" data-layout-id={layoutEditingBuild ? "receipt-cold-turkey-rece-405397" : undefined}>
    <div data-layout-id={layoutEditingBuild ? "receipt-desired-a1aeb7" : undefined}>Desired: {{ BLOCK: "Blocked", ALLOW: "Allowed", DISABLED: "Disabled" }[status.desired]}</div>
    <div data-layout-id={layoutEditingBuild ? "receipt-reason-31610e" : undefined}>Reason: {status.reason}</div>
    <div data-layout-id={layoutEditingBuild ? "receipt-last-command-c533eb" : undefined}>Last command: {status.lastCommand === null ? "—" : outcome}{status.result?.mock && " · Simulated"}</div>
    <div data-layout-id={layoutEditingBuild ? "receipt-last-sync-09938d" : undefined}>Last sync: {status.syncedAt === null ? "—" : new Date(status.syncedAt).toLocaleTimeString()}</div>
    {status.result?.error && <p role="alert" data-layout-id={layoutEditingBuild ? "receipt-p-e9b716" : undefined}>{ERRORS[status.result.error] ?? "Cold Turkey setup needs attention"}</p>}
  </div>;
}

function DevMode({ control, disabled, onChange }: {
  control: ColdTurkeyDevControl; disabled: boolean; onChange: (enabled: boolean) => Promise<void>;
}) {
  const devVisible=useDevFeatures();
  return devVisible && control.dev && <div className="cold-turkey-dev" data-real={control.realEnabled} data-layout-id={layoutEditingBuild ? "dev-mode-cold-turkey-dev-e435b3" : undefined}>
    <p data-layout-id={layoutEditingBuild ? "dev-mode-p-24d4e8" : undefined}>{control.realEnabled ? "Dev mode: REAL Cold Turkey control is enabled for this session." : "Dev mode: Cold Turkey commands are simulated."}</p>
    {control.canEnableReal && <label data-layout-id={layoutEditingBuild ? "dev-mode-label-8e2fe4" : undefined}><input type="checkbox" aria-label="Allow real Cold Turkey control for this Dev session" checked={control.realEnabled} disabled={disabled}
      onChange={event => { void onChange(event.target.checked); }}  data-layout-id={layoutEditingBuild ? "dev-mode-allow-real-cold-504c4f" : undefined}/><span data-layout-id={layoutEditingBuild ? "dev-mode-allow-real-cold-468074" : undefined}>Allow real Cold Turkey control for this Dev session</span></label>}
  </div>;
}

export function ColdTurkeySection() {
  const personalization = usePersonalization();
  const runtime = useColdTurkey(readColdTurkeyRuntime);
  const [schoolInput, setSchoolInput] = useState<{ input: SchoolInput; observedAt: number | null }>({ input: { state: initialTimerState(), task: null, adapterUsable: false, pending: true }, observedAt: null });
  const school = useSchoolYoutube(schoolInput.input, { runtimeId: runtime.devControl.runtimeId,
    mock: runtime.devControl.dev && !runtime.devControl.realEnabled, generalName: runtime.settings.blockName }, schoolInput.observedAt);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(DEFAULT_COLD_TURKEY);
  const [info, setInfo] = useState<ColdTurkeyInfo | null>(null);
  const [detectionFailure, setDetectionFailure] = useState<string | null>(null);
  const detection = coldTurkeyDetection(info, detectionFailure, isTauri());
  const realDev = runtime.devControl.realEnabled;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tested, setTested] = useState<{ start: boolean; stop: boolean }>({ start: false, stop: false });
  const [testStarted, setTestStarted] = useState(false);
  const attention = error ?? runtime.error;
  const schoolStore = loadSchoolStore();
  const collision = draft.blockName !== "" && (draft.blockName === schoolStore.settings.blockName || draft.blockName === schoolStore.pending?.patch.blockName);
  const canCommand = validBlockName(draft.blockName) && info !== null
    && !collision && (info.dev && !realDev || info.executable !== null && !info.uiRunning && info.error === null);

  useEffect(() => {
    let cancelled = false;
    if (runtime.observedAt === null) return;
    void readColdTurkeyRuntime().then(captured => {
      const store = loadProductivity();
      if (!cancelled) setSchoolInput({ input: { state: captured.state, task: store.tasks.find(task => task.id === store.activeTaskId) ?? null, adapterUsable: false, pending: false }, observedAt: runtime.observedAt });
    }).catch(() => { if (!cancelled) { void school.end(); setError("configuration_invalid"); } });
    return () => { cancelled = true; };
  }, [runtime.observedAt]);

  const action = async (work: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await work(); }
    catch { setError("configuration_invalid"); }
    finally { setBusy(false); }
  };
  const detect = async () => {
    setInfo(null); setDetectionFailure(null);
    try { setInfo(await coldTurkeyInfo()); }
    catch (failure) { setDetectionFailure(failure instanceof Error ? failure.message : String(failure)); }
  };
  const configure = () => {
    runtime.suspend(true); setDraft(runtime.settings); setStep(0); setTested({ start: false, stop: false });
    setTestStarted(false); setOpen(true); void action(detect);
  };
  const close = () => {
    if (busy || testStarted) return;
    setOpen(false); runtime.suspend(false); void runtime.retry();
  };
  const command = async (command: ColdTurkeyCommand) => {
    if (!canCommand || busy) return;
    await action(async () => {
      // Even a failed Start may have changed external state; require an explicit Stop before closing.
      if (command === "start") setTestStarted(true);
      await runtime.command(draft.blockName, command);
      const success = runtimeStatus().result?.success === true;
      if (command === "stop" && success) setTestStarted(false);
      setTested(previous => ({ ...previous, [command]: success }));
    });
  };
  const runtimeStatus = () => runtime.getStatus();
  const finish = () => action(async () => {
    const old = runtime.settings;
    if (old.enabled && old.blockName !== draft.blockName) {
      await runtime.command(old.blockName, "stop");
      if (!runtimeStatus().result?.success) return;
    }
    const config = { ...draft, enabled: true };
    await saveColdTurkeySettings(config); runtime.update(config); setOpen(false); runtime.suspend(false); await runtime.retry();
  });
  const disconnect = () => action(async () => {
    runtime.suspend(true);
    await runtime.command(runtime.settings.blockName, "stop");
    await saveColdTurkeySettings(DEFAULT_COLD_TURKEY); runtime.update(DEFAULT_COLD_TURKEY);
    runtime.suspend(false); await runtime.retry();
  });

  const enableReal = (enabled: boolean) => action(async () => {
    if (!enabled || schoolStore.activeId !== null) assertLocal(await school.canDisableReal());
    await runtime.devOptIn(enabled); setTested({ start: false, stop: false });
  });

  return <>
    <UnsavedNavigation dirty={open&&!sameSettings(draft,runtime.settings)} onSave={async()=>{assertLocal(!busy&&!testStarted&&tested.start&&tested.stop);await finish();assertLocal(sameSettings(coldTurkeySettings(await getPreferences()),{...draft,enabled:true}));}} onDiscard={()=>{assertLocal(!busy&&!testStarted);close();}}/>
    <section id="cold-turkey" className="bg-white" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-section-23f408" : undefined}>
      <h2 data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-inte-c8bcda" : undefined}>Cold Turkey Integration</h2>
      {!open && <DevMode control={runtime.devControl} disabled={busy} onChange={enableReal} />}
      {!runtime.settings.enabled && <p data-layout-id={layoutEditingBuild ? "cold-turkey-sec-use-a-cold-turke-84d95d" : undefined}>Use a Cold Turkey block based on your J.E.Q.Q.I. work/rest state.</p>}
      {runtime.settings.enabled && <><p data-layout-id={layoutEditingBuild ? "cold-turkey-sec-status-4e4f14" : undefined}>Status: {attention || runtime.status.result?.success === false ? "Needs attention" : "Connected"}</p>
        <p className="cold-turkey-name" title={runtime.settings.blockName} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-name-66ef18" : undefined}>Block: {runtime.settings.blockName}</p></>}
      {(runtime.settings.enabled || runtime.status.lastCommand !== null) && <Receipt status={runtime.status} />}
      {attention && <p role="alert" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-p-b2e951" : undefined}>{ERRORS[attention] ?? "Cold Turkey setup needs attention"}</p>}
      <div className="cold-turkey-actions" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-acti-149e41" : undefined}>
        <button type="button" disabled={busy} onClick={configure} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-button-82c3b2" : undefined}>{runtime.settings.enabled ? "Configure" : "Set Up Cold Turkey"}</button>
        {runtime.settings.enabled && <>
          <button type="button" disabled={busy} onClick={configure} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-test-02aa34" : undefined}>Test</button>
          <button type="button" disabled={busy} onClick={() => { void runtime.retry(); }} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-retry-1eb749" : undefined}>Retry</button>
          <button type="button" disabled={busy} onClick={() => { void disconnect(); }} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-disconnect-e95d0b" : undefined}>Disconnect</button>
        </>}
      </div>
      {/* TODO: owner-provided School panel visibility wording. */}
      <label className="school-panel-visibility" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-school-panel-vis-22ecec" : undefined}><input type="checkbox" checked={personalization.schoolPanelVisible !== false} onChange={event => savePersonalization({ ...personalization, schoolPanelVisible: event.target.checked })}  data-layout-id={layoutEditingBuild ? "cold-turkey-sec-input-7ad9b0" : undefined}/>Show School YouTube panel on main screen</label>
      <SchoolYoutubeSettings runtime={school} generalName={runtime.settings.blockName} now={runtime.observedAt ?? Date.now()} />
    </section>
    {open && <WorkspaceOverlay layoutId={layoutEditingBuild ? "cold-turkey-sec-workspace-overla-ff7d02" : undefined} title="Cold Turkey Integration" onClose={close} closeDisabled={busy || testStarted}>
      <div className="cold-turkey-wizard" aria-busy={busy} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-wiza-4e6b30" : undefined}>
        <h3 data-layout-id={layoutEditingBuild ? "cold-turkey-sec-e0613b" : undefined}>{step + 1}. {STEPS[step]}</h3>
        <p data-layout-id={layoutEditingBuild ? "cold-turkey-sec-p-74604a" : undefined}>{detection.title}</p>
        {detection.detail && <p role="alert" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-p-567902" : undefined}>{detection.detail}</p>}
        <DevMode control={runtime.devControl} disabled={busy || testStarted} onChange={enableReal} />
        {info?.uiRunning && <p role="alert" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-must-3b78be" : undefined}>Cold Turkey must be exited from the system tray before J.E.Q.Q.I. can control the selected block.</p>}
        <button type="button" disabled={busy} onClick={() => { void action(detect); }} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-check-again-798864" : undefined}>Check Again</button>
        {step === 1 && <><ol data-layout-id={layoutEditingBuild ? "cold-turkey-sec-ol-83a543" : undefined}><li data-layout-id={layoutEditingBuild ? "cold-turkey-sec-configure-your-b-dc5497" : undefined}>Configure your block in Cold Turkey.</li><li data-layout-id={layoutEditingBuild ? "cold-turkey-sec-make-sure-the-bl-335514" : undefined}>Make sure the block is unlocked.</li><li data-layout-id={layoutEditingBuild ? "cold-turkey-sec-close-the-cold-t-fcb22b" : undefined}>Close the Cold Turkey window.</li><li data-layout-id={layoutEditingBuild ? "cold-turkey-sec-right-click-its-3d6f8d" : undefined}>Right-click its tray icon and choose Exit.</li><li data-layout-id={layoutEditingBuild ? "cold-turkey-sec-return-to-j-e-q-e4b1a4" : undefined}>Return to J.E.Q.Q.I. and test the integration.</li></ol>
          <p data-layout-id={layoutEditingBuild ? "cold-turkey-sec-choose-a-continu-8862c1" : undefined}>Choose a continuous block without schedules, automatic starts, breaks, or computer shutdown.</p></>}
        {step >= 2 && <label data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-bloc-30dc50" : undefined}>Cold Turkey block name<input aria-label="Cold Turkey block name" aria-invalid={!validBlockName(draft.blockName)} maxLength={120} value={draft.blockName} disabled={busy || testStarted} onChange={event => {
          setDraft(previous => ({ ...previous, blockName: event.target.value })); setTested({ start: false, stop: false });
        }}  data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-bloc-ddefdd" : undefined}/></label>}
        {step >= 2 && !validBlockName(draft.blockName) && <p data-layout-id={layoutEditingBuild ? "cold-turkey-sec-enter-the-exact-54695a" : undefined}>Enter the exact name (1–120 characters), without leading or trailing spaces, quotes, backslashes, or control characters.</p>}
        {step >= 2 && collision && <p role="alert" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-require-the-scho-2cdcee" : undefined}>Require the School YouTube block name to be different from the general Cold Turkey integration block name.</p>}
        {step === 2 && <p data-layout-id={layoutEditingBuild ? "cold-turkey-sec-create-an-unlock-86dfbb" : undefined}>Create an unlocked block with this name in Cold Turkey first.<br />J.E.Q.Q.I. controls when the block runs; Cold Turkey controls what it blocks.</p>}
        {step >= 3 && <><div className="cold-turkey-actions" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-acti-c6bd4d" : undefined}><button type="button" disabled={busy || !canCommand} onClick={() => { void command("start"); }} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-start-test-block-607364" : undefined}>Start Test Block</button>
          <button type="button" disabled={busy || !canCommand} onClick={() => { void command("stop"); }} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-stop-test-block-421b59" : undefined}>Stop Test Block</button></div>
          <p data-layout-id={layoutEditingBuild ? "cold-turkey-sec-only-the-process-7df5a0" : undefined}>Only the process result is reported; external block status is unknown. Verify the block yourself. After Start, a successful Stop is required before closing.</p><Receipt status={runtime.status} /></>}
        {step >= 4 && <div className="cold-turkey-options" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-opti-4357e4" : undefined}>{OPTIONS.map(([key, label]) => <label key={key} data-layout-context={layoutEditingBuild ? key : undefined} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-label-30b049" : undefined}><input type="checkbox" disabled={busy} checked={draft[key]} onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.checked }))}  data-layout-id={layoutEditingBuild ? "cold-turkey-sec-input-f2730e" : undefined}/>{label}</label>)}</div>}
        {attention && <p role="alert" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-p-b2e951" : undefined}>{ERRORS[attention] ?? "Cold Turkey setup needs attention"}</p>}
        <div className="cold-turkey-actions" data-layout-id={layoutEditingBuild ? "cold-turkey-sec-cold-turkey-acti-a81e61" : undefined}>
          <button type="button" disabled={busy || testStarted || step === 0} onClick={() => setStep(value => value - 1)} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-back-7f6d60" : undefined}>Back</button>
          <button type="button" disabled={busy || testStarted || step === 5 || (step === 0 && !(info?.dev && !realDev || info?.executable && !info.uiRunning && !info.error)) || (step === 2 && !validBlockName(draft.blockName)) || (step >= 3 && !(tested.start && tested.stop))} onClick={() => setStep(value => value + 1)} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-continue-36b333" : undefined}>Continue</button>
          <button type="button" disabled={busy || testStarted || step !== 5 || !canCommand || !tested.start || !tested.stop} onClick={() => { void finish(); }} data-layout-id={layoutEditingBuild ? "cold-turkey-sec-finish-setup-35acb2" : undefined}>Finish Setup</button>
        </div>
      </div>
    </WorkspaceOverlay>}
  </>;
}
