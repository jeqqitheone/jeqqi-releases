import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import { useState } from "react";
import type { TaskRecord } from "../../shared/types.ts";
import type { SchoolYoutubeRuntime } from "../hooks/useSchoolYoutube.ts";
import { schoolActive, schoolUsage, schoolEligibleAt, schoolRemainingSeconds, SCHOOL_DURATIONS, SCHOOL_MINUTE, type SchoolUnavailable } from "../utils/school-youtube.ts";
import { SCHOOL_END_REASONS, schoolDiagnostic } from "../utils/school-youtube-copy.ts";
import { SchoolYoutubeReceipt } from "./SchoolYoutubeReceipt.tsx";

const REASONS: Record<SchoolUnavailable, string> = {
  disabled: "School YouTube Access is disabled.", adapter: "Cold Turkey unavailable", school_task: "Requires a School task",
  requires_youtube: "This task is not marked as requiring YouTube", eligibility_delay: "Available in",
  work: "Start Work to use School YouTube Access", active: "School Access Pass", daily_cap: "Daily YouTube limit reached",
  cooldown: "Cooldown:", pending: "Please wait while School YouTube Access updates.",
};
export const schoolCountdown = (ms: number) => `${Math.floor(Math.max(0, ms) / SCHOOL_MINUTE)}m ${Math.floor(Math.max(0, ms) / 1000) % 60}s`;
export function SchoolTaskYoutube({ task, eligibilityDelay, onChange }: { task: TaskRecord; eligibilityDelay: number; onChange: (checked: boolean) => void }) {
  return <div className="school-task-youtube" data-layout-id={layoutEditingBuild ? "school-task-you-school-task-yout-a9f428" : undefined}>
    <label data-layout-id={layoutEditingBuild ? "school-task-you-requires-you-tub-6c1252" : undefined}><input type="checkbox" aria-label={`Requires YouTube: ${task.id}`} checked={task.requiresYoutube ?? false} disabled={task.category !== "School"}
      onChange={event => onChange(event.target.checked)}  data-layout-id={layoutEditingBuild ? "school-task-you-input-3e36f5" : undefined}/>Requires YouTube</label>
    {task.requiresYoutube && <small data-layout-id={layoutEditingBuild ? "school-task-you-you-tube-eligibi-4871d2" : undefined}>YouTube eligibility available at {new Date(schoolEligibleAt(task, { eligibilityDelay })).toLocaleString()}</small>}
  </div>;
}
export function SchoolYoutubeAccess({ runtime, now, working }: { runtime: SchoolYoutubeRuntime; now: number; working: boolean }) {
  const [purpose, setPurpose] = useState("");
  const { store, failure } = runtime.status;
  const pass = schoolActive(store);
  const eligibility = runtime.eligibility();
  const used = schoolUsage(store, now), remaining = Math.max(0, store.settings.dailyCap - used);
  const purposeValid = purpose.trim().length > 0 && purpose.length <= 500;
  const reason = eligibility.reason === null ? null : REASONS[eligibility.reason];
  const phase = pass?.native?.phase ?? "interrupted";
  const previous = store.history.at(-1);
  const phases = { prepared: "Preparing native break", granting: "Requesting native break", countdown: "Waiting for native countdown",
    active: "Native access expected", between: "Between protected periods", revoking: "Revoking native break", completed: "Completed", failed: "Could not continue access", interrupted: "Interrupted" };
  return <details className="school-youtube-access" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-a-63af62" : undefined}><summary data-layout-id={layoutEditingBuild ? "school-youtube-school-you-tube-0515cd" : undefined}>School YouTube Access · {pass && working ? phases[phase] : "Desired: Blocked"}</summary>
    <div className="school-youtube-content" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-c-286d45" : undefined}>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-today-min-used-r-1949e1" : undefined}>Today: {used.toFixed(2)} / {store.settings.dailyCap} min used/reserved</div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-daily-cap-remain-463f05" : undefined}>Daily cap remaining: {remaining.toFixed(2)} minutes</div>
      {pass && <><div data-layout-id={layoutEditingBuild ? "school-youtube-task-d7ae9e" : undefined}>Task: {pass.taskTitle}</div><div data-layout-id={layoutEditingBuild ? "school-youtube-purpose-480af1" : undefined}>Purpose: {pass.purpose}</div>
        <div data-layout-id={layoutEditingBuild ? "school-youtube-expected-usable-0fb5c8" : undefined}>{phase === "granting" ? "Pending" : schoolCountdown(schoolRemainingSeconds(pass, now) * 1000)} expected usable access remaining</div>
        <div data-layout-id={layoutEditingBuild ? "school-youtube-period-ce767e" : undefined}>{phases[phase]} · Period {pass.native?.slice ?? 0} / {pass.native?.totalSlices ?? 0}</div>
        <small data-layout-id={layoutEditingBuild ? "school-youtube-each-protected-p-b0511d" : undefined}>Each protected period includes a 5-second wait, then 15 minutes of expected access.</small>
        <button type="button" onClick={() => { void runtime.end(); }} data-layout-id={layoutEditingBuild ? "school-youtube-end-access-now-047bba" : undefined}>End access now</button></>}
      {!pass && <>{runtime.task && <div data-layout-id={layoutEditingBuild ? "school-youtube-task-6e492c" : undefined}>Task: {runtime.task.title}</div>}<div data-layout-id={layoutEditingBuild ? "school-youtube-reason-eeaf51" : undefined}>Reason: {reason ?? "School Access Pass"} {eligibility.until !== null && schoolCountdown(eligibility.until - now)}</div>
        <label data-layout-id={layoutEditingBuild ? "school-youtube-why-do-you-need-30f0c4" : undefined}>Why do you need YouTube for this task?<textarea aria-label="Why do you need YouTube for this task?" value={purpose} maxLength={500} rows={2}
          disabled={runtime.status.busy} onChange={event => setPurpose(event.target.value)}  data-layout-id={layoutEditingBuild ? "school-youtube-why-do-you-need-53ccd3" : undefined}/></label>
        <div className="school-youtube-actions" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-a-93c14b" : undefined}>{store.settings.durations.map(minutes => <button key={minutes} type="button"
          disabled={!SCHOOL_DURATIONS.includes(minutes) || eligibility.reason !== null || !purposeValid || minutes > remaining}
          onClick={() => { void runtime.grant(minutes, purpose); }} data-layout-context={layoutEditingBuild ? minutes : undefined} data-layout-id={layoutEditingBuild ? "school-youtube-min-674880" : undefined}>{minutes} min</button>)}</div></>}
      <SchoolYoutubeReceipt status={runtime.status} dev={runtime.dev} />
      {!pass && previous?.endReason && <small data-layout-id={layoutEditingBuild ? "school-youtube-small-8f7d88" : undefined}>{SCHOOL_END_REASONS[previous.endReason]}</small>}
      {(runtime.error || failure) && <p role="alert" data-layout-id={layoutEditingBuild ? "school-youtube-cold-turkey-setu-d37151" : undefined}>Cold Turkey setup needs attention: {schoolDiagnostic(runtime.error ?? failure?.error)}</p>}
      <button type="button" disabled={runtime.status.busy || pass !== null} onClick={() => { void runtime.retry(); }} data-layout-id={layoutEditingBuild ? "school-youtube-retry-revoke-39222e" : undefined}>Retry revoke</button>
    </div>
  </details>;
}
