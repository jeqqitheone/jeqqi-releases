import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import { useState } from "react";
import { InfoHelp } from "./WalletResetHelp.tsx";
import type { SchoolYoutubeRuntime } from "../hooks/useSchoolYoutube.ts";
import { loadSchoolStore, saveSchoolStore, schoolSettingsChange, schoolUsage, schoolPassMinutes, SCHOOL_DURATIONS, type SchoolSettings } from "../utils/school-youtube.ts";
import { SCHOOL_END_REASONS, schoolDiagnostic } from "../utils/school-youtube-copy.ts";
import { SchoolYoutubeReceipt } from "./SchoolYoutubeReceipt.tsx";
import { UnsavedNavigation } from "./UnsavedNavigation.tsx";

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
  const committed={...store.settings,...store.pending?.patch},dirty=JSON.stringify(draft)!==JSON.stringify(committed);
  return <details className="school-youtube-settings" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-s-18acbf" : undefined}><summary data-layout-id={layoutEditingBuild ? "school-youtube-school-you-tube-cd7306" : undefined}>School YouTube Access</summary>
    <div className="school-youtube-content" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-c-3e0687" : undefined}>
      {/* TODO: human review of specification-provided deferred configuration feedback. */}
      <p role="status" data-layout-id={layoutEditingBuild ? "school-youtube-p-00c220" : undefined}>{dirty?"Unsaved changes":""}</p>
      <UnsavedNavigation dirty={dirty} onSave={async()=>{const next=schoolSettingsChange(loadSchoolStore(),draft,generalName,Date.now());saveSchoolStore(next);setDraft({...next.settings,...next.pending?.patch});await runtime.reconcile();}} onDiscard={()=>setDraft(committed)}/>
      <p data-layout-id={layoutEditingBuild ? "school-youtube-for-temporary-sc-683283" : undefined}>For temporary school access to work, YouTube must not also be blocked by another active Cold Turkey block. Put YouTube in this dedicated block if you want J.E.Q.Q.I. to control its temporary availability.</p>
      <p data-layout-id={layoutEditingBuild ? "school-youtube-keep-this-cold-t-00475a" : undefined}>Keep this Cold Turkey block ON and locked. Set its break type to Delay, with a 5-second wait and 15-minute break. <InfoHelp label="About native School YouTube breaks" text="J.E.Q.Q.I. temporarily requests Cold Turkey breaks instead of turning this block off. Longer passes use sequential protected 15-minute periods with a short re-block/countdown gap. Ending access revokes the current break. If J.E.Q.Q.I. closes, the current native period expires by itself."  layoutId={layoutEditingBuild ? "school-youtube-info-help-768720" : undefined}/></p>
      <small data-layout-id={layoutEditingBuild ? "school-youtube-cold-turkey-can-0570dd" : undefined}>Cold Turkey can still provide its own manual break controls. J.E.Q.Q.I. cannot prevent a deliberate manual break request.</small>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-strict-school-yo-61886a" : undefined}>Strict School YouTube Access: {store.settings.strict ? "ON" : "OFF"}</div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-today-min-used-r-1cf33e" : undefined}>Today: {schoolUsage(store, now).toFixed(2)} / {store.settings.dailyCap} min used/reserved</div>
      <label data-layout-id={layoutEditingBuild ? "school-youtube-enabled-f032dc" : undefined}><input type="checkbox" aria-label="School YouTube enabled" checked={draft.enabled} disabled={locked}
        onChange={event => setDraft(previous => ({ ...previous, enabled: event.target.checked }))}  data-layout-id={layoutEditingBuild ? "school-youtube-school-you-tube-7a6979" : undefined}/>enabled</label>
      <label data-layout-id={layoutEditingBuild ? "school-youtube-dedicated-block-29b5ae" : undefined}>dedicated block name<input aria-label="School YouTube block name" value={draft.blockName} maxLength={120} disabled={locked}
        placeholder="Your School YouTube block" onChange={event => setDraft(previous => ({ ...previous, blockName: event.target.value }))}  data-layout-id={layoutEditingBuild ? "school-youtube-school-you-tube-676796" : undefined}/></label>
      <div className="school-youtube-block-name" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-b-3edb09" : undefined}>Active saved block: <code data-layout-id={layoutEditingBuild ? "school-youtube-code-46f202" : undefined}>{JSON.stringify(store.settings.blockName)}</code></div>
      <small data-layout-id={layoutEditingBuild ? "school-youtube-copy-the-block-n-709713" : undefined}>Copy the block name exactly from Cold Turkey, including capitalization and spaces.</small>
      {store.pending && <div className="school-youtube-pending" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-p-aee23e" : undefined}><strong data-layout-id={layoutEditingBuild ? "school-youtube-pending-relaxati-1d9923" : undefined}>Pending relaxation</strong>
        <ul data-layout-id={layoutEditingBuild ? "school-youtube-ul-f5415e" : undefined}>{Object.entries(store.pending.patch).map(([key, value]) => <li key={key} data-layout-id={layoutEditingBuild ? "school-youtube-a03ad4" : undefined}>{({ dailyCap: "daily cap", cooldown: "cooldown", eligibilityDelay: "eligibility delay", strict: "Strict School YouTube Access", durations: "allowed durations", blockName: "Pending replacement block name", enabled: "enabled" } as Record<string, string>)[key]}: <code data-layout-id={layoutEditingBuild ? "school-youtube-code-138d31" : undefined}>{JSON.stringify(value)}</code></li>)}</ul>
        <div data-layout-id={layoutEditingBuild ? "school-youtube-effective-8cf10e" : undefined}>Effective: {new Date(store.pending.effectiveAt).toLocaleString()}</div>
        <button type="button" disabled={locked} onClick={() => { void perform(async () => { saveSchoolStore({ ...loadSchoolStore(), pending: null }); setDraft({ ...loadSchoolStore().settings }); await runtime.reconcile(); }); }} data-layout-id={layoutEditingBuild ? "school-youtube-cancel-pending-c-c0f836" : undefined}>Cancel pending change</button>
      </div>}
      {draft.blockName !== "" && draft.blockName === generalName && <p role="alert" data-layout-id={layoutEditingBuild ? "school-youtube-require-the-scho-5181cb" : undefined}>Require the School YouTube block name to be different from the general Cold Turkey integration block name.</p>}
      <label data-layout-id={layoutEditingBuild ? "school-youtube-strict-school-yo-3508a7" : undefined}><input type="checkbox" aria-label="Strict School YouTube Access" checked={draft.strict} disabled={locked}
        onChange={event => setDraft(previous => ({ ...previous, strict: event.target.checked }))}  data-layout-id={layoutEditingBuild ? "school-youtube-strict-school-yo-d13aa9" : undefined}/>Strict School YouTube Access</label>
      {([["dailyCap", "daily cap", 1], ["cooldown", "cooldown", 0], ["eligibilityDelay", "eligibility delay", 0]] as const).map(([key, label, min]) =>
        <label key={key} data-layout-context={layoutEditingBuild ? key : undefined} data-layout-id={layoutEditingBuild ? "school-youtube-min-3aac44" : undefined}>{label} (min)<input aria-label={`School YouTube ${label}`} type="number" min={min} max={1440} value={draft[key]} disabled={locked}
          onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value === "" ? NaN : Number(event.target.value) }))}  data-layout-id={layoutEditingBuild ? "school-youtube-input-905653" : undefined}/></label>)}
      <fieldset disabled={locked} data-layout-id={layoutEditingBuild ? "school-youtube-fieldset-d636d4" : undefined}><legend data-layout-id={layoutEditingBuild ? "school-youtube-allowed-duration-62f11f" : undefined}>allowed durations</legend>{[...new Set([...SCHOOL_DURATIONS, ...draft.durations])].sort((a, b) => a - b).map(minutes =>
        <label key={minutes} data-layout-context={layoutEditingBuild ? minutes : undefined} data-layout-id={layoutEditingBuild ? "school-youtube-min-de4996" : undefined}><input type="checkbox" aria-label={`Allow ${minutes} min School YouTube pass`} checked={draft.durations.includes(minutes)} disabled={!SCHOOL_DURATIONS.includes(minutes)}
          onChange={event => setDraft(previous => ({ ...previous, durations: event.target.checked ? [...previous.durations, minutes].sort((a, b) => a - b) : previous.durations.filter(n => n !== minutes) }))}  data-layout-id={layoutEditingBuild ? "school-youtube-input-e4a910" : undefined}/>{minutes} min</label>)}</fieldset>
      <button type="button" disabled={locked} onClick={() => { void save(); }} data-layout-id={layoutEditingBuild ? "school-youtube-save-a96031" : undefined}>Save</button>
      <div className="school-youtube-actions" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-a-364489" : undefined}><button type="button" disabled={store.activeId === null} onClick={() => { void runtime.end(); }} data-layout-id={layoutEditingBuild ? "school-youtube-end-access-now-cbf443" : undefined}>End access now</button>
        <button type="button" disabled={locked || store.activeId !== null} onClick={() => { void runtime.retry(); }} data-layout-id={layoutEditingBuild ? "school-youtube-retry-revoke-e672be" : undefined}>Retry revoke</button></div>
      <SchoolYoutubeReceipt status={runtime.status} dev={runtime.dev} />
      {(error || runtime.error || runtime.status.failure) && <p role="alert" data-layout-id={layoutEditingBuild ? "school-youtube-cold-turkey-setu-8b2a4c" : undefined}>Cold Turkey setup needs attention: {schoolDiagnostic(error ?? runtime.error ?? runtime.status.failure?.error)}</p>}
      <details data-layout-id={layoutEditingBuild ? "school-youtube-details-16c384" : undefined}><summary data-layout-id={layoutEditingBuild ? "school-youtube-history-b2abfc" : undefined}>History</summary>{[...store.history].reverse().map(pass => <div key={pass.id} className="school-youtube-history" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-h-132518" : undefined}><strong data-layout-id={layoutEditingBuild ? "school-youtube-strong-5aee46" : undefined}>{pass.taskTitle}</strong>
        <div data-layout-id={layoutEditingBuild ? "school-youtube-purpose-8bc57f" : undefined}>Purpose: {pass.purpose}</div><div data-layout-id={layoutEditingBuild ? "school-youtube-min-min-2c1d04" : undefined}>{new Date(pass.startedAt).toLocaleString()} · {pass.requestedMinutes} min · {schoolPassMinutes(pass, now).toFixed(2)} min</div>
        <div data-layout-id={layoutEditingBuild ? "school-youtube-div-dd07fb" : undefined}>{pass.endedAt === null ? "School Access Pass" : `${new Date(pass.endedAt).toLocaleString()} · ${SCHOOL_END_REASONS[pass.endReason!]}`}</div></div>)}</details>
      <p data-layout-id={layoutEditingBuild ? "school-youtube-this-helps-preve-967520" : undefined}>This helps prevent impulsive access; it cannot prevent deliberate changes. Exit Cold Turkey before real commands. J.E.Q.Q.I. leaves other blocks unchanged.</p>
    </div>
  </details>;
}
