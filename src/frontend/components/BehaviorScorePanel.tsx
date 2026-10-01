/** @jsxImportSource react */

import type { BehaviorComponents, BehaviorDay } from "../../shared/types.ts";
import { formatMinutes } from "../../shared/utils.ts";
import { behaviorLabel } from "../utils/behavior-score.ts";
import { recentBehaviorDays } from "../utils/behavior-days.ts";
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
  return <dl className="space-y-1 text-sm">{components.map(({ key, label, max }) => <div className="flex justify-between gap-3" key={key}><dt>{label}</dt><dd>{points(values[key])} / {max}</dd></div>)}</dl>;
}

export function BehaviorScorePanel({ days }: { days: BehaviorDay[] }) {
  const recent = recentBehaviorDays(days);
  const completed = days.filter(day => day.behaviorScore?.version === 1)
    .sort((left, right) => right.date.localeCompare(left.date));
  // TODO: human review of specification-provided score copy and Latin explanatory copy.
  return <section className="mt-5 space-y-3" aria-label="Recent Behavior Score">
    <h4 className="text-base font-semibold">Recent Behavior Score</h4>
    {recent.total == null ? <p className="text-sm text-gray-500">Aestimatio morum post Work nativum diei apparebit.</p> : <>
      <div><strong className="text-lg">Recent Behavior: {points(recent.total)} / 100 — {behaviorLabel(recent.total)}</strong><div className="text-sm text-gray-500">{recent.count} days analyzed</div></div>
      {recent.components && <ComponentBreakdown values={recent.components} />}
      {recent.trend != null && <div className="text-sm text-gray-600">{recent.trend > 0 ? "↑" : recent.trend < 0 ? "↓" : "↔"} {points(Math.abs(recent.trend))} puncta contra decem dies anteriores</div>}
      <p className="text-xs text-gray-500">Scala heuristica propria J.E.Q.Q.I.; mensura scientifica productivitatis humanae non est. Decem dies recentes pari pondere aestimantur.</p>
      <details className="text-sm"><summary className="cursor-pointer font-semibold">Dies aestimati</summary><div className="mt-2 space-y-3">{completed.map(session => {
        assertLocal(session.behaviorScore);
        const score = session.behaviorScore;
        const metrics = score.metrics;
        return <details className="border border-gray-200 rounded p-2" key={session.date}>
          <summary className="cursor-pointer"><strong>Behavior Score: {points(score.total)} / 100 — {behaviorLabel(score.total)}</strong><span className="block text-xs text-gray-500">{session.date} · v{score.version} · {session.final ? "dies historicus" : "dies hodiernus provisorius"}</span></summary>
          <div className="mt-2"><ComponentBreakdown values={score} /></div>
          <div className="mt-2 text-xs text-gray-600">{formatMinutes(metrics.focusMinutes)} Focus · {formatMinutes(metrics.breakMinutes)} Break · {metrics.awayCount} Away periods<br />{formatMinutes(metrics.maxDebtMinutes)} deepest Break debt · {metrics.endDebtMinutes === 0 ? metrics.maxDebtMinutes > 0 ? "Debt repaid" : "Sine debito" : `${formatMinutes(metrics.endDebtMinutes)} debiti reliqui`} · {metrics.taskSwitches} task switches<br />{metrics.microFocusSegments} segmenta Focus breviora quam 5m · {formatMinutes(metrics.longestWorkMinutes)} Work continuum maximum</div>
        </details>;
      })}</div></details>
    </>}
  </section>;
}
