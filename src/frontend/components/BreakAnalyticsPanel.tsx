import type { BreakAnalytics } from "../utils/break-analytics.ts";
import { formatMinutes } from "../../shared/utils.ts";

// TODO: human review of the English historical analytics labels and explanations.
const quantity = (value: number | null) => value === null ? "Unavailable" : `${Math.round(value * 10) / 10}m`;
const elapsed = (value: number | null) => value === null ? "Unavailable" : formatMinutes(value);
const percent = (value: number | null) => value === null ? "Unavailable" : `${Math.round(value * 100)}%`;
function HistoricalMetric({ label, value, help = "" }: { label: string; value: string; help?: string }) {
  return <div className="metric" data-metric={label} title={help} tabIndex={0} aria-label={`${label}: ${value}${help ? `. ${help}` : ""}`}>
    <strong>{value}</strong><span>{label}</span>
  </div>;
}

export function BreakAnalyticsPanel({ data }: { data: BreakAnalytics }) {
  const accounting = (value: number, complete = true) => data.hasActivityData && complete ? quantity(value)
    : data.hasActivityData && value !== 0 ? `${quantity(value)} recorded` : "Unavailable";
  const debt = (value: number, duration = false) => data.debtCoverage === "none" ? "Unavailable" : duration ? elapsed(value) : quantity(value);
  const count = (value: number) => data.debtCoverage === "none" ? "Unavailable" : String(value);
  const coverage = { none: "Insufficient accounting data", partial: "Partial debt history: unsupported intervals are excluded.", complete: "Recorded debt history" };
  return <div className="break-analytics">
    <p className="text-xs text-gray-500" role="status">{data.hasActivityData ? coverage[data.debtCoverage]
      : data.debtCoverage === "none" ? "Insufficient accounting data" : "No accounting activity in this period"}</p>
    <div className="break-analytics-grid">
      <section role="region" aria-label="Break Overview">
        <h4>Break Overview</h4>
        <div className="analytics-metrics">
          <HistoricalMetric label="Break earned" value={accounting(data.breakEarnedMinutes, data.earnedComplete)} help="Recorded native Work earnings plus manual Work at its recorded ratio. Imported Focus is excluded." />
          <HistoricalMetric label="Break taken" value={accounting(data.breakTakenMinutes, data.takenComplete)} help="Timed discretionary Break plus manual Break. Away and wallet corrections are excluded." />
          <HistoricalMetric label="Break utilization" value={data.utilization === null ? data.hasActivityData && data.earnedComplete && data.breakEarnedMinutes === 0 ? "No earned break" : "Unavailable" : percent(data.utilization)} help="Break taken divided by Break earned during the selected period." />
          <HistoricalMetric label="Break overrun" value={debt(data.breakOverrunMinutes)} help="Recorded Break consumption below zero. Direct corrections do not count as overrun." />
          <HistoricalMetric label="Net Break balance change" value={data.earnedComplete && data.takenComplete ? accounting(data.netActivityMinutes) : "Unavailable"} help="Earned minus taken; excludes administrative wallet movements." />
          <HistoricalMetric label="Manual correction" value={quantity(data.correctionMinutes)} help="Direct wallet adjustments posted in this period. Resets are classified separately." />
        </div>
        <p className="text-xs text-gray-500">Manual Work earned: {quantity(data.manualEarnedMinutes)} · Manual Break taken: {quantity(data.manualTakenMinutes)}</p>
        <p className="text-xs text-gray-500">{data.earnedComplete && data.takenComplete ? "Activity totals use recorded accounting only." : "Activity totals are incomplete; utilization is unavailable."}</p>
      </section>
      <section role="region" aria-label="Debt">
        <h4>Debt</h4>
        <div className="analytics-metrics">
          <HistoricalMetric label="Debt episodes" value={count(data.episodeCount)} help="A continuous period where your Break Wallet remained below zero. Counts activity-origin episodes overlapping this period; correction-origin episodes are separate." />
          <HistoricalMetric label="Deepest debt" value={debt(data.deepestDebtMinutes)} help="Observed effective debt in activity-origin episodes. Correction-affected episodes are identified separately." />
          <HistoricalMetric label="Total time below zero" value={debt(data.timeBelowZeroMinutes, true)} />
          <HistoricalMetric label="Average debt depth" value={quantity(data.averageDebtDepthMinutes)} help="Time-weighted depth over supported activity-origin negative intervals." />
          <HistoricalMetric label="Median episode depth" value={quantity(data.medianEpisodeDepthMinutes)} help="Median of episode maximum depths within the selected period; instant manual movements retain their recorded quantities." />
          <HistoricalMetric label="Total debt repaid" value={debt(data.debtRepaidMinutes)} help="Earned Break applied while recorded debt was negative; includes Work against correction-origin debt, excludes adjustment and reset amounts." />
          <HistoricalMetric label="Average repayment duration" value={elapsed(data.averageRepaymentMinutes)} help="Elapsed portion inside this period for episodes recovered through Work. Manual movement times are posting times, not activity durations." />
          <HistoricalMetric label="Longest repayment duration" value={elapsed(data.longestRepaymentMinutes)} />
          <HistoricalMetric label="Debt episodes fully repaid" value={count(data.repaidEpisodeCount)} />
          <HistoricalMetric label="Unresolved episodes" value={count(data.unresolvedEpisodeCount)} help="Recorded episodes with no supported recovery by this period's cutoff. Open tails may be unobserved; see coverage status." />
        </div>
        <p className="text-xs text-gray-500">Resolved by adjustment: {data.adjustedEpisodeCount} · Resolved by adjustment/reset: {data.resetEpisodeCount}</p>
        <p className="text-xs text-gray-500">Correction-origin episodes: {data.correctionEpisodeCount} · Incomplete episodes: {data.incompleteEpisodeCount} · Carried into period: {data.carriedEpisodeCount}</p>
        <p className="text-xs text-gray-500">Resolved with correction and Work: {data.mixedEpisodeCount} · Correction-affected episodes: {data.correctionAffectedEpisodeCount}</p>
      </section>
    </div>
    <details className="break-patterns">
      <summary>Patterns</summary>
      <p className="text-xs text-gray-500">Active days with debt: {data.activeDaysWithDebtPercent === null ? "Unavailable" : `${Math.round(data.activeDaysWithDebtPercent)}%`} · Average daily Break earned: {quantity(data.averageDailyEarnedMinutes)} · taken: {quantity(data.averageDailyTakenMinutes)}</p>
      <div className="break-analytics-grid">
        <div><h4>Debt by day</h4><p className="text-xs text-gray-500">Most recent 31 recorded days. Episode counts use the start date; time and depth include carried debt.</p>
          <table><thead><tr><th>Day</th><th>Episodes</th><th>Deepest debt</th><th>Below zero</th><th>Utilization</th></tr></thead>
            <tbody>{data.days.slice(-31).map(row => <tr key={row.key}><td>{row.key}</td><td>{count(row.episodeCount)}</td><td>{debt(row.deepestDebtMinutes)}</td><td>{debt(row.timeBelowZeroMinutes, true)}</td><td>{!data.earnedComplete || !data.takenComplete ? "Unavailable" : row.earnedMinutes > 0 ? percent(row.takenMinutes / row.earnedMinutes) : "No earned break"}</td></tr>)}</tbody></table>
        </div>
        <div><h4>Recorded ratio relationships</h4><p className="text-xs text-gray-500">Descriptive history only. Unrecorded ratio changes are not reconstructed.</p>
          <table><thead><tr><th>Ratio</th><th>Earned</th><th>Taken</th><th>Episodes</th><th>Average / deepest debt</th></tr></thead>
            <tbody>{data.ratios.map(row => <tr key={String(row.ratio)}><td>{row.ratio === null ? "Unknown" : `${Math.round(row.ratio * 100) / 100}:1`}</td><td>{quantity(row.earnedMinutes)}</td><td>{quantity(row.takenMinutes)}</td><td>{row.episodeCount}</td><td>{quantity(row.averageDebtDepthMinutes)} / {quantity(row.deepestDebtMinutes)}</td></tr>)}</tbody></table>
        </div>
      </div>
    </details>
    <details className="break-patterns"><summary>About these metrics</summary>
      <p className="text-xs text-gray-500">Imported Focus does not create Break or debt history.</p>
      <p className="text-xs text-gray-500">Manual quantities use their activity date. Wallet movements use posting time; edited or deleted entries have no recorded earlier revisions, so affected debt intervals are unavailable until a supported reset.</p>
      <p className="text-xs text-gray-500">Period boundaries clip recorded quantities, debt depth and elapsed time. Correction-origin debt is separate from behavioral metrics. An unsupported balance never creates an episode.</p>
    </details>
  </div>;
}
