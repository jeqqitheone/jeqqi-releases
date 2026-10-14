/** @jsxImportSource react */
import { useState } from "react";
import { InfoHelp } from "./WalletResetHelp.tsx";
import type { SchoolYoutubeRuntime } from "../hooks/useSchoolYoutube.ts";
import { loadSchoolStore, saveSchoolStore, schoolSettingsChange, schoolUsage, schoolPassMinutes, SCHOOL_DURATIONS, type SchoolSettings } from "../utils/school-youtube.ts";
import { SCHOOL_END_REASONS, schoolDiagnostic } from "../utils/school-youtube-copy.ts";
import { SchoolYoutubeReceipt } from "./SchoolYoutubeReceipt.tsx";

export function SchoolYoutubeSettings({ runtime, generalName, now }: { runtime: SchoolYoutubeRuntime; generalName: string; now: number }) {
  const { store } = runtime.status;
  const [draft, setDraft] = useState<SchoolSettings>({ ...store.settings, ...store.pending?.patch });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
  return <details className="school-youtube-settings"><summary>School YouTube Access</summary>
    <div className="school-youtube-content">
      <p>For temporary school access to work, YouTube must not also be blocked by another active Cold Turkey block. Put YouTube in this dedicated block if you want J.E.Q.Q.I. to control its temporary availability.</p>
      <p>Keep this Cold Turkey block ON and locked. Set its break type to Delay, with a 5-second wait and 15-minute break. <InfoHelp label="About native School YouTube breaks" text="J.E.Q.Q.I. temporarily requests Cold Turkey breaks instead of turning this block off. Longer passes use sequential protected 15-minute periods with a short re-block/countdown gap. Ending access revokes the current break. If J.E.Q.Q.I. closes, the current native period expires by itself." /></p>
      <small>Cold Turkey can still provide its own manual break controls. J.E.Q.Q.I. cannot prevent a deliberate manual break request.</small>
      <div>Strict School YouTube Access: {store.settings.strict ? "ON" : "OFF"}</div>
      <div>Today: {schoolUsage(store, now).toFixed(2)} / {store.settings.dailyCap} min used/reserved</div>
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
      <fieldset disabled={locked}><legend>allowed durations</legend>{[...new Set([...SCHOOL_DURATIONS, ...draft.durations])].sort((a, b) => a - b).map(minutes =>
        <label key={minutes}><input type="checkbox" aria-label={`Allow ${minutes} min School YouTube pass`} checked={draft.durations.includes(minutes)} disabled={!SCHOOL_DURATIONS.includes(minutes)}
          onChange={event => setDraft(previous => ({ ...previous, durations: event.target.checked ? [...previous.durations, minutes].sort((a, b) => a - b) : previous.durations.filter(n => n !== minutes) }))} />{minutes} min</label>)}</fieldset>
      <button type="button" disabled={locked} onClick={() => { void save(); }}>Save</button>
      <div className="school-youtube-actions"><button type="button" disabled={store.activeId === null} onClick={() => { void runtime.end(); }}>End access now</button>
        <button type="button" disabled={locked || store.activeId !== null} onClick={() => { void runtime.retry(); }}>Retry revoke</button></div>
      <SchoolYoutubeReceipt status={runtime.status} dev={runtime.dev} />
      {(error || runtime.error || runtime.status.failure) && <p role="alert">Cold Turkey setup needs attention: {schoolDiagnostic(error ?? runtime.error ?? runtime.status.failure?.error)}</p>}
      <details><summary>History</summary>{[...store.history].reverse().map(pass => <div key={pass.id} className="school-youtube-history"><strong>{pass.taskTitle}</strong>
        <div>Purpose: {pass.purpose}</div><div>{new Date(pass.startedAt).toLocaleString()} · {pass.requestedMinutes} min · {schoolPassMinutes(pass, now).toFixed(2)} min</div>
        <div>{pass.endedAt === null ? "School Access Pass" : `${new Date(pass.endedAt).toLocaleString()} · ${SCHOOL_END_REASONS[pass.endReason!]}`}</div></div>)}</details>
      <p>This helps prevent impulsive access; it cannot prevent deliberate changes. Exit Cold Turkey before real commands. J.E.Q.Q.I. leaves other blocks unchanged.</p>
    </div>
  </details>;
}
