import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { InfoHelp } from "./WalletResetHelp.tsx";
import { AnalyticsDetails } from "./AnalyticsDetails.tsx";
import type { BreakAnalytics } from "../utils/break-analytics.ts";
import { formatMinutes } from "../../shared/utils.ts";

// TODO: human review of the English historical analytics labels and explanations.
const quantity = (value: number | null) => value === null ? "Not recorded" : `${Math.round(value * 10) / 10}m`;
const elapsed = (value: number | null) => value === null ? "Not recorded" : formatMinutes(value);
const percent = (value: number | null) => value === null ? "Not recorded" : `${Math.round(value * 100)}%`;
function HistoricalMetric({ label, value, help = "" }: { label: string; value: string; help?: string }) {
  return <div className="metric" data-metric={label} tabIndex={0} aria-label={`${label}: ${value}${help ? `. ${help}` : ""}`} data-layout-id={layoutEditingBuild ? "historical-metr-div-f5f74d" : undefined}>
    <strong data-layout-id={layoutEditingBuild ? "historical-metr-strong-4836d5" : undefined}>{value}{value === "Not recorded" && <InfoHelp label="Unavailable" text="Some older records don't contain enough detail to calculate this accurately."  layoutId={layoutEditingBuild ? "historical-metr-info-help-78c5cd" : undefined}/>}</strong><span className="metric-label" data-layout-id={layoutEditingBuild ? "historical-metr-metric-label-49a972" : undefined}><span data-layout-id={layoutEditingBuild ? "historical-metr-span-96548e" : undefined}>{label}</span>{help && <InfoHelp label={label} text={help}  layoutId={layoutEditingBuild ? "historical-metr-info-help-04b471" : undefined}/>}</span>
  </div>;
}

export function BreakAnalyticsPanel({ data }: { data: BreakAnalytics }) {
  const details = [
    ["Resolved by adjustment", data.adjustedEpisodeCount],
    ["Resolved by reset", data.resetEpisodeCount],
    ["Correction-origin episodes", data.correctionEpisodeCount],
    ["Incomplete episodes", data.incompleteEpisodeCount],
    ["Started before this period", data.carriedEpisodeCount],
    ["Resolved with correction and Work", data.mixedEpisodeCount],
    ["Debt affected by a correction", data.correctionAffectedEpisodeCount],
  ] as const;
  const detailRows = (rows: typeof details[number][]) => rows.map(([label, value]) => <div key={label} data-layout-context={layoutEditingBuild ? label : undefined} data-layout-id={layoutEditingBuild ? "break-analytics-div-7dd62b" : undefined}><dt data-layout-id={layoutEditingBuild ? "break-analytics-dt-9d7de6" : undefined}>{label}</dt><dd data-layout-id={layoutEditingBuild ? "break-analytics-dd-0eaee8" : undefined}>{value}</dd></div>);
  const accounting = (value: number, complete = true) => data.hasActivityData && complete ? quantity(value)
    : data.hasActivityData && value !== 0 ? `${quantity(value)} recorded` : "Not recorded";
  const debt = (value: number, duration = false) => data.debtCoverage === "none" ? "Not recorded" : duration ? elapsed(value) : quantity(value);
  const count = (value: number) => data.debtCoverage === "none" ? "Not recorded" : String(value);
  const coverage = { none: "Insufficient accounting data", partial: "Partial debt history", complete: "Recorded borrowing history" };
  return <div className="break-analytics" data-layout-id={layoutEditingBuild ? "break-analytics-break-analytics-ac1b74" : undefined}>
    <p className="text-xs text-gray-500" role="status" data-layout-id={layoutEditingBuild ? "break-analytics-p-a13f34" : undefined}>{data.hasActivityData ? coverage[data.debtCoverage]
      : data.debtCoverage === "none" ? "Insufficient accounting data" : "No accounting activity in this period"}</p>
    <div className="break-analytics-grid" data-layout-id={layoutEditingBuild ? "break-analytics-break-analytics-711104" : undefined}>
      <section role="region" aria-label="Break Overview" data-layout-id={layoutEditingBuild ? "break-analytics-break-overview-79377f" : undefined}>
        <h4 data-layout-id={layoutEditingBuild ? "break-analytics-break-overview-f8f8f7" : undefined}>Break Overview</h4>
        <div className="analytics-metrics" data-layout-id={layoutEditingBuild ? "break-analytics-analytics-metric-6e72f7" : undefined}>
          <HistoricalMetric label="Break earned" value={accounting(data.breakEarnedMinutes, data.earnedComplete)} help="Recorded native Work earnings plus manual Work at its recorded ratio. Imported Focus is excluded." />
          <HistoricalMetric label="Break taken" value={accounting(data.breakTakenMinutes, data.takenComplete)} help="Timed discretionary Break plus manual Break. Away and wallet corrections are excluded." />
          <HistoricalMetric label="Break utilization" value={data.utilization === null ? data.hasActivityData && data.earnedComplete && data.breakEarnedMinutes === 0 ? "No earned break" : "Not recorded" : percent(data.utilization)} help="How much of the break time you earned was actually used." />
          <HistoricalMetric label="Break overrun" value={debt(data.breakOverrunMinutes)} help="Break time used beyond what was available." />
          <HistoricalMetric label="Net Work/Break activity" value={data.earnedComplete && data.takenComplete ? accounting(data.netActivityMinutes) : "Not recorded"} help="Earned minus taken; excludes administrative wallet movements." />
        </div>
        <details data-layout-id={layoutEditingBuild ? "breakanalyticspanel-details-e635ab68" : undefined} className="break-ledger-details"><summary data-layout-id={layoutEditingBuild ? "breakanalyticspanel-summary-418e661a" : undefined}>Break ledger details</summary><div data-layout-id={layoutEditingBuild ? "breakanalyticspanel-div-4b11283d" : undefined} className="analytics-metrics">          <HistoricalMetric label="Carryover retained" value={quantity(data.carriedCreditMinutes)} />
          <HistoricalMetric label="Break credit expired" value={quantity(data.expiredCreditMinutes)} />
          <HistoricalMetric label="Manual correction" value={data.correctionComplete ? quantity(data.correctionMinutes) : "Revision history missing"} help="Direct wallet adjustments posted in this period. Resets are classified separately." />
</div>        <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-analytics-manual-work-earn-137e2a" : undefined}>Manual Work earned: {quantity(data.manualEarnedMinutes)} · Manual Break taken: {quantity(data.manualTakenMinutes)}</p></details>
        {!(data.earnedComplete && data.takenComplete) && <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-analytics-activity-totals-afac34" : undefined}>Activity totals are incomplete; utilization is unavailable.</p>}
      </section>
      <section role="region" aria-label="Historical borrowing" data-layout-id={layoutEditingBuild ? "break-analytics-debt-ccb1da" : undefined}>
        <AnalyticsDetails id="debt" label="Historical borrowing">
        <div className="analytics-metrics" data-layout-id={layoutEditingBuild ? "break-analytics-analytics-metric-ba5df2" : undefined}>
          <HistoricalMetric label="Debt episodes" value={count(data.episodeCount)} help="Observed borrowing episodes, including those carried into this period. Correction-origin and unobserved debt are excluded; this is not your current debt." />
          <HistoricalMetric label="Deepest debt" value={debt(data.deepestDebtMinutes)} help="Maximum observed depth of borrowing episodes in this period. Does not measure unobserved or correction-origin debt." />
          <HistoricalMetric label="Total time below zero" value={debt(data.timeBelowZeroMinutes, true)} />
          <HistoricalMetric label="Average debt depth" value={data.averageDebtDepthMinutes === null ? "No timed debt sample" : quantity(data.averageDebtDepthMinutes)} help="How far below zero your wallet was on average during debt periods." />
          <HistoricalMetric label="Total debt repaid" value={debt(data.debtRepaidMinutes)} help="Earned Break applied while recorded debt was negative; includes Work, earned performance and recovery bonuses against correction-origin debt; excludes adjustment and reset amounts." />
          <HistoricalMetric label="Average repayment duration" value={data.averageRepaymentMinutes === null ? "No completed repayment" : elapsed(data.averageRepaymentMinutes)} help="How long it took to return from negative Break Wallet to zero." />
          <HistoricalMetric label="Longest repayment duration" value={data.longestRepaymentMinutes === null ? "No completed repayment" : elapsed(data.longestRepaymentMinutes)} />
          <HistoricalMetric label="Debt episodes fully repaid" value={count(data.repaidEpisodeCount)} />
          <HistoricalMetric label="Unresolved episodes" value={count(data.unresolvedEpisodeCount)} help="Recorded episodes with no supported recovery by this period's cutoff. Open tails may be unobserved; see coverage status." />
        </div>
        <details className="debt-details" data-layout-id={layoutEditingBuild ? "break-analytics-debt-details-eca9ec" : undefined}>
          <summary data-layout-id={layoutEditingBuild ? "break-analytics-debt-details-83a3e8" : undefined}>Debt details</summary>
          <dl className="debt-detail-values" data-layout-id={layoutEditingBuild ? "break-analytics-debt-detail-valu-4106d9" : undefined}>{detailRows(details.filter(([, value]) => value !== 0))}</dl><p data-layout-id={layoutEditingBuild ? "breakanalyticspanel-p-67607a09" : undefined} className="text-xs">Only nonzero audit counters are shown. These describe recorded history, not the live wallet.</p>
        </details></AnalyticsDetails>
      </section>
    </div>
    <AnalyticsDetails id="break-patterns" label="Patterns">
      <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-analytics-active-days-with-71f3db" : undefined}>Active days with debt: {data.activeDaysWithDebtPercent === null ? "Unavailable" : `${Math.round(data.activeDaysWithDebtPercent)}%`} · Average per active day ? Break earned: {quantity(data.averageDailyEarnedMinutes)} · taken: {quantity(data.averageDailyTakenMinutes)}</p>
      <div className="break-history-grid" data-layout-id={layoutEditingBuild ? "break-analytics-break-history-gr-8c144f" : undefined}>
        <section className="break-history-card" aria-label="Debt by day" data-layout-id={layoutEditingBuild ? "break-analytics-debt-by-day-625188" : undefined}><h4 data-layout-id={layoutEditingBuild ? "break-analytics-debt-by-day-cb1e40" : undefined}>Debt by day</h4><p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-analytics-most-recent-31-r-c6e792" : undefined}>Most recent 31 recorded days. Episode counts use the start date; time and depth include carried debt.</p>
          <table className="break-history-table" aria-label="Debt by day" data-layout-id={layoutEditingBuild ? "break-analytics-debt-by-day-084dfc" : undefined}><thead data-layout-id={layoutEditingBuild ? "break-analytics-thead-08f2a2" : undefined}><tr data-layout-id={layoutEditingBuild ? "break-analytics-tr-0066be" : undefined}><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-day-5e0efc" : undefined}>Day</th><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-episodes-277a9a" : undefined}>Episodes</th><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-deepest-debt-840b43" : undefined}>Deepest debt</th><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-below-zero-0cc3bf" : undefined}>Below zero</th><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-utilization-efdc45" : undefined}>Utilization</th></tr></thead>
            <tbody data-layout-id={layoutEditingBuild ? "break-analytics-tbody-2e60b5" : undefined}>{data.days.slice(-31).map(row => <tr key={row.key} data-layout-id={layoutEditingBuild ? "break-analytics-tr-172733" : undefined}><td data-layout-id={layoutEditingBuild ? "break-analytics-td-75eba1" : undefined}>{row.key}</td><td data-layout-id={layoutEditingBuild ? "break-analytics-td-d39521" : undefined}>{row.debtComplete ? count(row.episodeCount) : "Not recorded"}</td><td data-layout-id={layoutEditingBuild ? "break-analytics-td-9c8bcf" : undefined}>{row.debtComplete ? debt(row.deepestDebtMinutes) : "Not recorded"}</td><td data-layout-id={layoutEditingBuild ? "break-analytics-td-a31265" : undefined}>{row.debtComplete ? debt(row.timeBelowZeroMinutes, true) : "Not recorded"}</td><td data-layout-id={layoutEditingBuild ? "break-analytics-td-5ab615" : undefined}>{!row.earnedComplete || !row.takenComplete ? "Not recorded" : row.earnedMinutes > 0 ? percent(row.takenMinutes / row.earnedMinutes) : "No earned break"}</td></tr>)}</tbody></table>
        </section>
        <section className="break-history-card" aria-label="Recorded ratio relationships" data-layout-id={layoutEditingBuild ? "break-analytics-recorded-ratio-r-cdd89b" : undefined}><h4 data-layout-id={layoutEditingBuild ? "break-analytics-recorded-ratio-r-777e08" : undefined}>Recorded ratio relationships</h4><p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-analytics-descriptive-hist-d9485d" : undefined}>Descriptive history only. Unrecorded ratio changes are not reconstructed.</p>
          <table className="break-history-table" aria-label="Recorded ratio relationships" data-layout-id={layoutEditingBuild ? "break-analytics-recorded-ratio-r-3faf88" : undefined}><thead data-layout-id={layoutEditingBuild ? "break-analytics-thead-6b3928" : undefined}><tr data-layout-id={layoutEditingBuild ? "break-analytics-tr-8f5408" : undefined}><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-ratio-d43cbf" : undefined}>Ratio</th><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-earned-acaea1" : undefined}>Earned</th><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-taken-f1de36" : undefined}>Taken</th><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-episodes-277a9a" : undefined}>Episodes</th><th scope="col" data-layout-id={layoutEditingBuild ? "break-analytics-average-deepest-3f970e" : undefined}>Average / deepest debt</th></tr></thead>
            <tbody data-layout-id={layoutEditingBuild ? "break-analytics-tbody-aee025" : undefined}>{data.ratios.map(row => <tr key={String(row.ratio)} data-layout-id={layoutEditingBuild ? "break-analytics-tr-bd3ff2" : undefined}><td data-layout-id={layoutEditingBuild ? "break-analytics-td-bee1aa" : undefined}>{row.ratio === null ? "Unknown" : `${Math.round(row.ratio * 100) / 100}:1`}</td><td data-layout-id={layoutEditingBuild ? "break-analytics-td-067269" : undefined}>{row.earnedComplete ? quantity(row.earnedMinutes) : "Not recorded"}</td><td data-layout-id={layoutEditingBuild ? "break-analytics-td-d67530" : undefined}>{row.takenComplete ? quantity(row.takenMinutes) : "Not recorded"}</td><td data-layout-id={layoutEditingBuild ? "break-analytics-td-d288f2" : undefined}>{row.debtComplete ? row.episodeCount : "Not recorded"}</td><td data-layout-id={layoutEditingBuild ? "break-analytics-9c111e" : undefined}>{row.debtComplete ? `${quantity(row.averageDebtDepthMinutes)} / ${quantity(row.deepestDebtMinutes)}` : "Not recorded"}</td></tr>)}</tbody></table>
        </section>
      </div>
    </AnalyticsDetails>
    <details className="break-patterns" data-layout-id={layoutEditingBuild ? "break-analytics-break-patterns-5c72e1" : undefined}><summary data-layout-id={layoutEditingBuild ? "break-analytics-about-these-metr-fbb911" : undefined}>About these metrics</summary>
      <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-analytics-imported-focus-d-835580" : undefined}>Imported Focus does not create Break or debt history.</p>
      <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-analytics-manual-quantitie-2b4359" : undefined}>Manual quantities use their activity date. Wallet movements use posting time; edited or deleted entries have no recorded earlier revisions, so affected debt intervals are unavailable until a supported reset.</p>
      <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-analytics-period-boundarie-cf66fc" : undefined}>Period boundaries clip recorded quantities, debt depth and elapsed time. Correction-origin debt is separate from behavioral metrics. An unsupported balance never creates an episode.</p>
    </details>
  </div>;
}
