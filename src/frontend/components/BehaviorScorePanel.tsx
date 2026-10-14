/** @jsxImportSource react */

import type { BehaviorComponents, BehaviorDay } from "../../shared/types.ts";
import { formatMinutes } from "../../shared/utils.ts";
import { behaviorLabel } from "../utils/behavior-score.ts";
import { recentBehaviorDays } from "../utils/behavior-days.ts";
import { InfoHelp } from "./WalletResetHelp.tsx";
import { AnalyticsDetails } from "./AnalyticsDetails.tsx";
import { assertLocal } from "../utils/local-records.ts";

const components: Array<{ key: keyof BehaviorComponents; label: string; max: number }> = [
  { key: "breakDiscipline", label: "Break discipline", max: 30 },
  { key: "focusContinuity", label: "Focus continuity", max: 25 },
  { key: "debtRecovery", label: "Debt recovery", max: 20 },
  { key: "taskStability", label: "Task stability", max: 15 },
  { key: "workRestBalance", label: "Work/rest balance", max: 10 },
];

function points(value: number): string {
  return (Math.floor(value * 10) / 10).toFixed(1).replace(/\.0$/, "");
}

function ComponentBreakdown({ values }: { values: BehaviorComponents }) {
  return <dl className="space-y-1 text-sm">{components.map(({ key, label, max }) => <div className="flex justify-between gap-3" key={key}><dt>{label}{key === "focusContinuity" && <InfoHelp label={label} text="How consistently you stayed in focused Work without unnecessary interruptions." />}{key === "taskStability" && <InfoHelp label={label} text="How consistently your Work stayed attached to intended tasks." />}</dt><dd>{points(values[key])} / {max}<progress max={max} value={values[key]} aria-label={label} /></dd></div>)}</dl>;
}

export function BehaviorScorePanel({ days }: { days: BehaviorDay[] }) {
  const recent = recentBehaviorDays(days);
  const completed = days.filter(day => day.behaviorScore?.version === 1)
    .sort((left, right) => right.date.localeCompare(left.date));
  // TODO: human review of specification-provided score copy and Latin explanatory copy.
  return <section className="mt-5 space-y-3" aria-label="Recent Behavior Score">
    <h4 className="text-base font-semibold">Recent Behavior Score <InfoHelp label="Recent Behavior Score" text="A personal J.E.Q.Q.I. summary based on your recent work and rest patterns. It is not a scientific measure of productivity." /></h4>
    {recent.total == null ? <p className="text-sm text-gray-500">Behavior Score will appear after your first Work period in the desktop app.</p> : <>
      <div className="behavior-score-overview"><strong className="text-lg"><span>Recent Behavior</span><span>{points(recent.total)} / 100</span><span>{behaviorLabel(recent.total)}</span></strong><div className="text-sm text-gray-500">{recent.count} days analyzed</div></div>
      {recent.components && <ComponentBreakdown values={recent.components} />}
      {recent.trend != null && <div className="text-sm text-gray-600">{recent.trend > 0 ? "↑" : recent.trend < 0 ? "↓" : "↔"} {points(Math.abs(recent.trend))} points vs. the previous 10 days</div>}

      <AnalyticsDetails id="behavior-days" label="Scored days"><div className="mt-2 space-y-3">{completed.map(session => {
        assertLocal(session.behaviorScore);
        const score = session.behaviorScore;
        const metrics = score.metrics;
        return <details className="border border-gray-200 rounded p-2" key={session.date}>
          <summary className="cursor-pointer"><strong>Behavior Score: {points(score.total)} / 100 — {behaviorLabel(score.total)}</strong><span className="block text-xs text-gray-500">{session.date} · v{score.version} · {session.final ? "Historical day" : "Today (provisional)"}</span></summary>
          <div className="mt-2"><ComponentBreakdown values={score} /></div>
          <div className="mt-2 text-xs text-gray-600">{formatMinutes(metrics.focusMinutes)} Focus · {formatMinutes(metrics.breakMinutes)} Break · {metrics.awayCount} Away periods<br />{formatMinutes(metrics.maxDebtMinutes)} deepest Break debt · {metrics.endDebtMinutes === 0 ? metrics.maxDebtMinutes > 0 ? "Debt repaid" : "No debt" : `${formatMinutes(metrics.endDebtMinutes)} debt remaining`} · {metrics.taskSwitches} task switches<br />{metrics.microFocusSegments} Focus segments under 5m · {formatMinutes(metrics.longestWorkMinutes)} longest continuous Work</div>
        </details>;
      })}</div></AnalyticsDetails>
    </>}
  </section>;
}
