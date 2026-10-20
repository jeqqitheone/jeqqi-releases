import { layoutEditingBuild } from "../utils/layout-tags.ts";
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
  return <div className="stats-pair" data-layout-id={layoutEditingBuild ? "headline-stats-stats-pair-c366c4" : undefined}>
    <SessionStatsDisplay title="Session Stats" stats={stats.session} formatMinutes={formatMinutes}>
      <div className="session-stats-actions" data-layout-id={layoutEditingBuild ? "headline-stats-session-stats-ac-fb5a61" : undefined}>
      <details className="session-details" data-layout-id={layoutEditingBuild ? "headline-stats-session-details-d3d2ac" : undefined}>
      <summary data-layout-id={layoutEditingBuild ? "headline-stats-session-details-fa5944" : undefined}>Session details</summary>
      <dl className="session-durations" data-layout-id={layoutEditingBuild ? "headline-stats-session-duration-45adf5" : undefined}>
        <div data-layout-id={layoutEditingBuild ? "headline-stats-div-eab57b" : undefined}><dt data-layout-id={layoutEditingBuild ? "headline-stats-accounted-work-b-504a8f" : undefined}>Accounted Work + Break</dt><dd data-layout-id={layoutEditingBuild ? "headline-stats-dd-469b40" : undefined}>{formatMinutes(stats.accounted)}</dd></div>
        <div data-layout-id={layoutEditingBuild ? "headline-stats-div-7a61a7" : undefined}><dt data-layout-id={layoutEditingBuild ? "headline-stats-elapsed-since-se-8add34" : undefined}>Elapsed since session start</dt><dd data-layout-id={layoutEditingBuild ? "headline-stats-dd-109385" : undefined}>{formatMinutes(stats.elapsed)}</dd></div>
      </dl>
      </details>
      {sessionActions}
      </div>
      {onboarding.isTipVisible("seen_stats") && <OnboardingTip onDismiss={() => {
        onboarding.dismissTip("seen_stats"); onboarding.complete("seen_break_fraction");
      }}>
        <p data-layout-id={layoutEditingBuild ? "headline-stats-and-track-your-c-51c9c1" : undefined}><strong data-layout-id={layoutEditingBuild ? "headline-stats-work-time-a1d742" : undefined}>Work Time</strong> and <strong data-layout-id={layoutEditingBuild ? "headline-stats-break-time-dda324" : undefined}>Break Time</strong> track your current timer session.</p>
        <p data-layout-id={layoutEditingBuild ? "headline-stats-shows-the-percen-12533d" : undefined}><strong data-layout-id={layoutEditingBuild ? "headline-stats-efficiency-bea828" : undefined}>Efficiency</strong> shows the percentage of Work + Break spent working.</p>
      </OnboardingTip>}
    </SessionStatsDisplay>
    <SessionStatsDisplay help="Since you started using J.E.Q.Q.I.; imported Focus history is excluded." title="Lifetime Stats" stats={stats.lifetime} formatMinutes={formatMinutes}>{lifetimeActions}</SessionStatsDisplay>
  </div>;
}
