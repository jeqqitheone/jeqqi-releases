import { layoutEditingBuild } from "../utils/layout-tags.ts";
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
  return <dl className="space-y-1 text-sm" data-layout-id={layoutEditingBuild ? "component-break-dl-71493b" : undefined}>{components.map(({ key, label, max }) => <div className="flex justify-between gap-3" key={key} data-layout-context={layoutEditingBuild ? key : undefined} data-layout-id={layoutEditingBuild ? "component-break-div-0faf07" : undefined}><dt data-layout-id={layoutEditingBuild ? "component-break-dt-db1450" : undefined}>{label}{key === "focusContinuity" && <InfoHelp label={label} text="How consistently you stayed in focused Work without unnecessary interruptions."  layoutId={layoutEditingBuild ? "component-break-info-help-09eb41" : undefined}/>}{key === "taskStability" && <InfoHelp label={label} text="How consistently your Work stayed attached to intended tasks."  layoutId={layoutEditingBuild ? "component-break-info-help-1f4636" : undefined}/>}</dt><dd data-layout-id={layoutEditingBuild ? "component-break-d1caf2" : undefined}>{points(values[key])} / {max}<progress max={max} value={values[key]} aria-label={label}  data-layout-id={layoutEditingBuild ? "component-break-progress-d36eab" : undefined}/></dd></div>)}</dl>;
}

export function BehaviorScorePanel({ days }: { days: BehaviorDay[] }) {
  const recent = recentBehaviorDays(days);
  const completed = days.filter(day => day.behaviorScore?.version === 1)
    .sort((left, right) => right.date.localeCompare(left.date));
  // TODO: human review of specification-provided score copy and Latin explanatory copy.
  return <section className="mt-5 space-y-3" aria-label="Recent Behavior Score" data-layout-id={layoutEditingBuild ? "behavior-score-recent-behavior-7e7839" : undefined}>
    <h4 className="text-base font-semibold" data-layout-id={layoutEditingBuild ? "behavior-score-recent-behavior-17e611" : undefined}>Recent Behavior Score <InfoHelp label="Recent Behavior Score" text="A personal J.E.Q.Q.I. summary based on your recent work and rest patterns. It is not a scientific measure of productivity."  layoutId={layoutEditingBuild ? "behavior-score-info-help-0867e6" : undefined}/></h4>
    {recent.total == null ? <p className="text-sm text-gray-500" data-layout-id={layoutEditingBuild ? "behavior-score-behavior-score-w-189c9b" : undefined}>Behavior Score will appear after your first Work period in the desktop app.</p> : <>
      <div className="behavior-score-overview" data-layout-id={layoutEditingBuild ? "behavior-score-behavior-score-o-6c29b2" : undefined}><strong className="text-lg" data-layout-id={layoutEditingBuild ? "behavior-score-strong-ddc457" : undefined}><span data-layout-id={layoutEditingBuild ? "behavior-score-recent-behavior-5cb56a" : undefined}>Recent Behavior</span><span data-layout-id={layoutEditingBuild ? "behavior-score-100-2754e6" : undefined}>{points(recent.total)} / 100</span><span data-layout-id={layoutEditingBuild ? "behavior-score-span-15a8ce" : undefined}>{behaviorLabel(recent.total)}</span></strong><div className="text-sm text-gray-500" data-layout-id={layoutEditingBuild ? "behavior-score-days-analyzed-6692de" : undefined}>{recent.count} days analyzed</div></div>
      {recent.components && <ComponentBreakdown values={recent.components} />}
      {recent.trend != null && <div className="text-sm text-gray-600" data-layout-id={layoutEditingBuild ? "behavior-score-points-vs-the-pr-e3c5dc" : undefined}>{recent.trend > 0 ? "↑" : recent.trend < 0 ? "↓" : "↔"} {points(Math.abs(recent.trend))} points vs. the previous 10 days</div>}

      <AnalyticsDetails id="behavior-days" label="Scored days"><div className="mt-2 space-y-3" data-layout-id={layoutEditingBuild ? "behavior-score-div-9d7f7d" : undefined}>{completed.map(session => {
        assertLocal(session.behaviorScore);
        const score = session.behaviorScore;
        const metrics = score.metrics;
        return <details className="border border-gray-200 rounded p-2" key={session.date} data-layout-id={layoutEditingBuild ? "behavior-score-p-2-c52db0" : undefined}>
          <summary className="cursor-pointer" data-layout-id={layoutEditingBuild ? "behavior-score-cursor-pointer-5ba14f" : undefined}><strong data-layout-id={layoutEditingBuild ? "behavior-score-behavior-score-1-234216" : undefined}>Behavior Score: {points(score.total)} / 100 — {behaviorLabel(score.total)}</strong><span className="block text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "behavior-score-v-fbd45e" : undefined}>{session.date} · v{score.version} · {session.final ? "Historical day" : "Today (provisional)"}</span></summary>
          <div className="mt-2" data-layout-id={layoutEditingBuild ? "behavior-score-div-c7f59f" : undefined}><ComponentBreakdown values={score} /></div>
          <div className="mt-2 text-xs text-gray-600" data-layout-id={layoutEditingBuild ? "behavior-score-focus-break-away-f4da27" : undefined}>{formatMinutes(metrics.focusMinutes)} Focus · {formatMinutes(metrics.breakMinutes)} Break · {metrics.awayCount} Away periods<br />{formatMinutes(metrics.maxDebtMinutes)} deepest Break debt · {metrics.endDebtMinutes === 0 ? metrics.maxDebtMinutes > 0 ? "Debt repaid" : "No debt" : `${formatMinutes(metrics.endDebtMinutes)} debt remaining`} · {metrics.taskSwitches} task switches<br />{metrics.microFocusSegments} Focus segments under 5m · {formatMinutes(metrics.longestWorkMinutes)} longest continuous Work</div>
        </details>;
      })}</div></AnalyticsDetails>
    </>}
  </section>;
}
