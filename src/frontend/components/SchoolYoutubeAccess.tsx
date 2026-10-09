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
  return <div className="school-task-youtube">
    <label><input type="checkbox" aria-label={`Requires YouTube: ${task.id}`} checked={task.requiresYoutube ?? false} disabled={task.category !== "School"}
      onChange={event => onChange(event.target.checked)} />Requires YouTube</label>
    {task.requiresYoutube && <small>YouTube eligibility available at {new Date(schoolEligibleAt(task, { eligibilityDelay })).toLocaleString()}</small>}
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
  return <details className="school-youtube-access"><summary>School YouTube Access · {pass && working ? phases[phase] : "Desired: Blocked"}</summary>
    <div className="school-youtube-content">
      <div>Today: {used.toFixed(2)} / {store.settings.dailyCap} min used/reserved</div>
      <div>Daily cap remaining: {remaining.toFixed(2)} minutes</div>
      {pass && <><div>Task: {pass.taskTitle}</div><div>Purpose: {pass.purpose}</div>
        <div>{phase === "granting" ? "Pending" : schoolCountdown(schoolRemainingSeconds(pass, now) * 1000)} expected usable access remaining</div>
        <div>{phases[phase]} · Period {pass.native?.slice ?? 0} / {pass.native?.totalSlices ?? 0}</div>
        <small>Each protected period includes a 5-second wait, then 15 minutes of expected access.</small>
        <button type="button" onClick={() => { void runtime.end(); }}>End access now</button></>}
      {!pass && <>{runtime.task && <div>Task: {runtime.task.title}</div>}<div>Reason: {reason ?? "School Access Pass"} {eligibility.until !== null && schoolCountdown(eligibility.until - now)}</div>
        <label>Why do you need YouTube for this task?<textarea aria-label="Why do you need YouTube for this task?" value={purpose} maxLength={500} rows={2}
          disabled={runtime.status.busy} onChange={event => setPurpose(event.target.value)} /></label>
        <div className="school-youtube-actions">{store.settings.durations.map(minutes => <button key={minutes} type="button"
          disabled={!SCHOOL_DURATIONS.includes(minutes) || eligibility.reason !== null || !purposeValid || minutes > remaining}
          onClick={() => { void runtime.grant(minutes, purpose); }}>{minutes} min</button>)}</div></>}
      <SchoolYoutubeReceipt status={runtime.status} dev={runtime.dev} />
      {!pass && previous?.endReason && <small>{SCHOOL_END_REASONS[previous.endReason]}</small>}
      {(runtime.error || failure) && <p role="alert">Cold Turkey setup needs attention: {schoolDiagnostic(runtime.error ?? failure?.error)}</p>}
      <button type="button" disabled={runtime.status.busy || pass !== null} onClick={() => { void runtime.retry(); }}>Retry revoke</button>
    </div>
  </details>;
}
