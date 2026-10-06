/** @jsxImportSource react */
import { useState } from "react";
import type { SchoolYoutubeRuntime } from "../hooks/useSchoolYoutube.ts";
import type { ColdTurkeyResult } from "../utils/cold-turkey-sync.ts";
import { loadSchoolStore, saveSchoolStore, schoolSettingsChange, schoolUsage, schoolPassMinutes, type SchoolSettings } from "../utils/school-youtube.ts";
import { SCHOOL_END_REASONS, schoolDiagnostic } from "../utils/school-youtube-copy.ts";
import { SchoolYoutubeReceipt } from "./SchoolYoutubeReceipt.tsx";

export function SchoolYoutubeSettings({ runtime, generalName, now }: { runtime: SchoolYoutubeRuntime; generalName: string; now: number }) {
  const { store } = runtime.status;
  const [draft, setDraft] = useState<SchoolSettings>({ ...store.settings, ...store.pending?.patch });
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testReceipt, setTestReceipt] = useState<ColdTurkeyResult | null>(null);
  const perform = async (action: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
    finally { setBusy(false); }
  };
  const save = () => perform(async () => {
    const next = schoolSettingsChange(loadSchoolStore(), draft, generalName, Date.now());
    saveSchoolStore(next); setDraft({ ...next.settings, ...next.pending?.patch }); await runtime.reconcile();
  });
  const locked = busy || runtime.status.busy;
  const duration = Math.min(...store.settings.durations);
  const canTestStop = runtime.eligibility().reason === null && duration <= store.settings.dailyCap - schoolUsage(store, now) && purpose.trim().length > 0 && purpose.length <= 500;
  return <details className="school-youtube-settings"><summary>School YouTube Access</summary>
    <div className="school-youtube-content">
      <p>For temporary school access to work, YouTube must not also be blocked by another active Cold Turkey block. Put YouTube in this dedicated block if you want J.E.Q.Q.I. to control its temporary availability.</p>
      <p>Create a separate, unlocked block with a unique name. School access is for studying, not Break time.</p>
      <div>Strict School YouTube Access: {store.settings.strict ? "ON" : "OFF"}</div>
      <div>Today: {schoolUsage(store, now).toFixed(2)} / {store.settings.dailyCap} min used</div>
      <label><input type="checkbox" aria-label="School YouTube enabled" checked={draft.enabled} disabled={locked}
        onChange={event => setDraft(previous => ({ ...previous, enabled: event.target.checked }))} />enabled</label>
      <label>dedicated block name<input aria-label="School YouTube block name" value={draft.blockName} maxLength={120} disabled={locked}
        placeholder="Your School YouTube block" onChange={event => setDraft(previous => ({ ...previous, blockName: event.target.value }))} /></label>
      <div className="school-youtube-block-name">Active saved block: <code>{JSON.stringify(store.settings.blockName)}</code></div>
      <small>Copy the block name exactly from Cold Turkey, including capitalization and spaces.</small>
      {store.pending && <div className="school-youtube-pending"><strong>Pending relaxation</strong>
        <ul>{Object.entries(store.pending.patch).map(([key, value]) => <li key={key}>{({ dailyCap: "daily cap", cooldown: "cooldown", eligibilityDelay: "eligibility delay", strict: "Strict School YouTube Access", durations: "allowed durations", blockName: "Pending replacement block name", enabled: "enabled" } as Record<string, string>)[key]}: <code>{JSON.stringify(value)}</code></li>)}</ul>
        <div>Effective: {new Date(store.pending.effectiveAt).toLocaleString()}</div>
        <button type="button" disabled={locked} onClick={() => { void perform(async () => { saveSchoolStore({ ...loadSchoolStore(), pending: null }); setDraft({ ...loadSchoolStore().settings }); await runtime.reconcile(); }); }}>Cancel pending change</button>
      </div>}
      {draft.blockName !== "" && draft.blockName === generalName && <p role="alert">Require the School YouTube block name to be different from the general Cold Turkey integration block name.</p>}
      <label><input type="checkbox" aria-label="Strict School YouTube Access" checked={draft.strict} disabled={locked}
        onChange={event => setDraft(previous => ({ ...previous, strict: event.target.checked }))} />Strict School YouTube Access</label>
      {([["dailyCap", "daily cap", 1], ["cooldown", "cooldown", 0], ["eligibilityDelay", "eligibility delay", 0]] as const).map(([key, label, min]) =>
        <label key={key}>{label} (min)<input aria-label={`School YouTube ${label}`} type="number" min={min} max={1440} value={draft[key]} disabled={locked}
          onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value === "" ? NaN : Number(event.target.value) }))} /></label>)}
      <fieldset disabled={locked}><legend>allowed durations</legend>{[...new Set([15, 30, 45, 60, 90, ...draft.durations])].sort((a, b) => a - b).map(minutes =>
        <label key={minutes}><input type="checkbox" aria-label={`Allow ${minutes} min School YouTube pass`} checked={draft.durations.includes(minutes)}
          onChange={event => setDraft(previous => ({ ...previous, durations: event.target.checked ? [...previous.durations, minutes].sort((a, b) => a - b) : previous.durations.filter(n => n !== minutes) }))} />{minutes} min</label>)}</fieldset>
      <button type="button" disabled={locked} onClick={() => { void save(); }}>Save</button>
      <label>Why do you need YouTube for this task?<textarea aria-label="School YouTube test purpose" value={purpose} maxLength={500} disabled={locked} onChange={event => setPurpose(event.target.value)} /></label>
      <p>Test Stop uses an eligible pass, then immediately ends access and re-blocks YouTube. Usage and cooldown still apply.</p>
      <div className="school-youtube-actions"><button type="button" disabled={locked || store.settings.blockName === ""} onClick={() => { void runtime.testStart(); }}>Test Start</button>
        <button type="button" disabled={locked || !canTestStop} onClick={() => { void perform(async () => { setTestReceipt(await runtime.testStop(duration, purpose)); }); }}>Test Stop</button></div>
      {testReceipt && <div>Test Stop receipt: {!testReceipt.success ? "Could not stop block" : testReceipt.mock ? "Stop simulated" : "Stop process exited 0"} · {JSON.stringify(testReceipt.dispatch?.blockName)}{testReceipt.mock && " · Simulated"}</div>}
      <SchoolYoutubeReceipt status={runtime.status} dev={runtime.dev} />
      {(error || runtime.error || runtime.status.failure) && <p role="alert">Cold Turkey setup needs attention: {schoolDiagnostic(error ?? runtime.error ?? runtime.status.failure?.error)}</p>}
      <details><summary>History</summary>{[...store.history].reverse().map(pass => <div key={pass.id} className="school-youtube-history"><strong>{pass.taskTitle}</strong>
        <div>Purpose: {pass.purpose}</div><div>{new Date(pass.startedAt).toLocaleString()} · {pass.requestedMinutes} min · {schoolPassMinutes(pass, now).toFixed(2)} min</div>
        <div>{pass.endedAt === null ? "School Access Pass" : `${new Date(pass.endedAt).toLocaleString()} · ${SCHOOL_END_REASONS[pass.endReason!]}`}</div></div>)}</details>
      <p>This helps prevent impulsive access; it cannot prevent deliberate changes. Exit Cold Turkey before real commands. J.E.Q.Q.I. leaves other blocks unchanged.</p>
    </div>
  </details>;
}
