/** @jsxImportSource react */
import type { ReactNode } from "react";
import type { SessionRecord, TimerState } from "../../shared/types.ts";
import { formatMinutes } from "../../shared/utils.ts";
import type { ProductivityStore } from "../utils/productivity.ts";
import type { UseOnboardingReturn } from "../hooks/useOnboarding.ts";
import { headlineStats } from "../utils/headline-stats.ts";
import { SessionStatsDisplay } from "./SessionStats.tsx";
import { OnboardingTip } from "./OnboardingTip.tsx";

// TODO: human review of the English headline labels and session explanation.
export function HeadlineStats({ state, store, history, now, onboarding, sessionActions, lifetimeActions }: {
  state: TimerState; store: ProductivityStore; history: SessionRecord[]; now: number; onboarding: UseOnboardingReturn;
  sessionActions?: ReactNode;
  lifetimeActions?: ReactNode;
}) {
  const stats = headlineStats(state, store, history, now);
  return <div className="stats-pair">
    <SessionStatsDisplay title="Session Stats" stats={stats.session} formatMinutes={formatMinutes}>
      <div className="session-stats-actions">
      <details className="session-details">
      <summary>Session details</summary>
      <dl className="session-durations">
        <div><dt>Accounted Work + Break</dt><dd>{formatMinutes(stats.accounted)}</dd></div>
        <div><dt>Elapsed since session start</dt><dd>{formatMinutes(stats.elapsed)}</dd></div>
      </dl>
      </details>
      {sessionActions}
      </div>
      {onboarding.isTipVisible("seen_stats") && <OnboardingTip onDismiss={() => {
        onboarding.dismissTip("seen_stats"); onboarding.complete("seen_break_fraction");
      }}>
        <p><strong>Work Time</strong> and <strong>Break Time</strong> track your current timer session.</p>
        <p><strong>Efficiency</strong> shows the percentage of Work + Break spent working.</p>
      </OnboardingTip>}
    </SessionStatsDisplay>
    <SessionStatsDisplay help="Since you started using J.E.Q.Q.I.; imported Focus history is excluded." title="Lifetime Stats" stats={stats.lifetime} formatMinutes={formatMinutes}>{lifetimeActions}</SessionStatsDisplay>
  </div>;
}
