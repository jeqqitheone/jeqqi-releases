import { InfoHelp } from "./WalletResetHelp.tsx";
import { AnalyticsDetails } from "./AnalyticsDetails.tsx";
import type { BreakAnalytics } from "../utils/break-analytics.ts";
import { formatMinutes } from "../../shared/utils.ts";

// TODO: human review of the English historical analytics labels and explanations.
const quantity = (value: number | null) => value === null ? "Unavailable" : `${Math.round(value * 10) / 10}m`;
const elapsed = (value: number | null) => value === null ? "Unavailable" : formatMinutes(value);
const percent = (value: number | null) => value === null ? "Unavailable" : `${Math.round(value * 100)}%`;
function HistoricalMetric({ label, value, help = "" }: { label: string; value: string; help?: string }) {
  return <div className="metric" data-metric={label} tabIndex={0} aria-label={`${label}: ${value}${help ? `. ${help}` : ""}`}>
    <strong>{value}{value === "Unavailable" && <InfoHelp label="Unavailable" text="Some older records don't contain enough detail to calculate this accurately." />}</strong><span className="metric-label"><span>{label}</span>{help && <InfoHelp label={label} text={help} />}</span>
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
  const detailRows = (rows: typeof details[number][]) => rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>);
  const accounting = (value: number, complete = true) => data.hasActivityData && complete ? quantity(value)
    : data.hasActivityData && value !== 0 ? `${quantity(value)} recorded` : "Unavailable";
  const debt = (value: number, duration = false) => data.debtCoverage === "none" ? "Unavailable" : duration ? elapsed(value) : quantity(value);
  const count = (value: number) => data.debtCoverage === "none" ? "Unavailable" : String(value);
  const coverage = { none: "Insufficient accounting data", partial: "Partial debt history", complete: "Recorded debt history" };
  return <div className="break-analytics">
    <p className="text-xs text-gray-500" role="status">{data.hasActivityData ? coverage[data.debtCoverage]
      : data.debtCoverage === "none" ? "Insufficient accounting data" : "No accounting activity in this period"}</p>
    <div className="break-analytics-grid">
      <section role="region" aria-label="Break Overview">
        <h4>Break Overview</h4>
        <div className="analytics-metrics">
          <HistoricalMetric label="Break earned" value={accounting(data.breakEarnedMinutes, data.earnedComplete)} help="Recorded native Work earnings plus manual Work at its recorded ratio. Imported Focus is excluded." />
          <HistoricalMetric label="Carryover retained" value={quantity(data.carriedCreditMinutes)} />
          <HistoricalMetric label="Break credit expired" value={quantity(data.expiredCreditMinutes)} />
          <HistoricalMetric label="Break taken" value={accounting(data.breakTakenMinutes, data.takenComplete)} help="Timed discretionary Break plus manual Break. Away and wallet corrections are excluded." />
          <HistoricalMetric label="Break utilization" value={data.utilization === null ? data.hasActivityData && data.earnedComplete && data.breakEarnedMinutes === 0 ? "No earned break" : "Unavailable" : percent(data.utilization)} help="How much of the break time you earned was actually used." />
          <HistoricalMetric label="Break overrun" value={debt(data.breakOverrunMinutes)} help="Break time used beyond what was available." />
          <HistoricalMetric label="Net Break balance change" value={data.earnedComplete && data.takenComplete ? accounting(data.netActivityMinutes) : "Unavailable"} help="Earned minus taken; excludes administrative wallet movements." />
          <HistoricalMetric label="Manual correction" value={quantity(data.correctionMinutes)} help="Direct wallet adjustments posted in this period. Resets are classified separately." />
        </div>
        <p className="text-xs text-gray-500">Manual Work earned: {quantity(data.manualEarnedMinutes)} · Manual Break taken: {quantity(data.manualTakenMinutes)}</p>
        {!(data.earnedComplete && data.takenComplete) && <p className="text-xs text-gray-500">Activity totals are incomplete; utilization is unavailable.</p>}
      </section>
      <section role="region" aria-label="Debt">
        <AnalyticsDetails id="debt" label="Debt">
        <div className="analytics-metrics">
          <HistoricalMetric label="Debt episodes" value={count(data.episodeCount)} help="A period when your Break Wallet stayed below zero." />
          <HistoricalMetric label="Deepest debt" value={debt(data.deepestDebtMinutes)} help="The lowest Break Wallet balance reached during this period." />
          <HistoricalMetric label="Total time below zero" value={debt(data.timeBelowZeroMinutes, true)} />
          <HistoricalMetric label="Average debt depth" value={quantity(data.averageDebtDepthMinutes)} help="How far below zero your wallet was on average during debt periods." />
          <HistoricalMetric label="Median episode depth" value={quantity(data.medianEpisodeDepthMinutes)} help="Median of episode maximum depths within the selected period; instant manual movements retain their recorded quantities." />
          <HistoricalMetric label="Total debt repaid" value={debt(data.debtRepaidMinutes)} help="Earned Break applied while recorded debt was negative; includes Work against correction-origin debt, excludes adjustment and reset amounts." />
          <HistoricalMetric label="Average repayment duration" value={elapsed(data.averageRepaymentMinutes)} help="How long it took to return from negative Break Wallet to zero." />
          <HistoricalMetric label="Longest repayment duration" value={elapsed(data.longestRepaymentMinutes)} />
          <HistoricalMetric label="Debt episodes fully repaid" value={count(data.repaidEpisodeCount)} />
          <HistoricalMetric label="Unresolved episodes" value={count(data.unresolvedEpisodeCount)} help="Recorded episodes with no supported recovery by this period's cutoff. Open tails may be unobserved; see coverage status." />
        </div>
        <details className="debt-details">
          <summary>Debt details</summary>
          <dl className="debt-detail-values">{detailRows(details.filter(([, value]) => value !== 0))}</dl>
          <details className="debt-zero-details" hidden={details.every(([, value]) => value !== 0)}>
            <summary>More details</summary>
            <dl>{detailRows(details.filter(([, value]) => value === 0))}</dl>
          </details>
        </details></AnalyticsDetails>
      </section>
    </div>
    <AnalyticsDetails id="break-patterns" label="Patterns">
      <p className="text-xs text-gray-500">Active days with debt: {data.activeDaysWithDebtPercent === null ? "Unavailable" : `${Math.round(data.activeDaysWithDebtPercent)}%`} · Average daily Break earned: {quantity(data.averageDailyEarnedMinutes)} · taken: {quantity(data.averageDailyTakenMinutes)}</p>
      <div className="break-history-grid">
        <section className="break-history-card" aria-label="Debt by day"><h4>Debt by day</h4><p className="text-xs text-gray-500">Most recent 31 recorded days. Episode counts use the start date; time and depth include carried debt.</p>
          <table className="break-history-table" aria-label="Debt by day"><thead><tr><th scope="col">Day</th><th scope="col">Episodes</th><th scope="col">Deepest debt</th><th scope="col">Below zero</th><th scope="col">Utilization</th></tr></thead>
            <tbody>{data.days.slice(-31).map(row => <tr key={row.key}><td>{row.key}</td><td>{count(row.episodeCount)}</td><td>{debt(row.deepestDebtMinutes)}</td><td>{debt(row.timeBelowZeroMinutes, true)}</td><td>{!data.earnedComplete || !data.takenComplete ? "Unavailable" : row.earnedMinutes > 0 ? percent(row.takenMinutes / row.earnedMinutes) : "No earned break"}</td></tr>)}</tbody></table>
        </section>
        <section className="break-history-card" aria-label="Recorded ratio relationships"><h4>Recorded ratio relationships</h4><p className="text-xs text-gray-500">Descriptive history only. Unrecorded ratio changes are not reconstructed.</p>
          <table className="break-history-table" aria-label="Recorded ratio relationships"><thead><tr><th scope="col">Ratio</th><th scope="col">Earned</th><th scope="col">Taken</th><th scope="col">Episodes</th><th scope="col">Average / deepest debt</th></tr></thead>
            <tbody>{data.ratios.map(row => <tr key={String(row.ratio)}><td>{row.ratio === null ? "Unknown" : `${Math.round(row.ratio * 100) / 100}:1`}</td><td>{quantity(row.earnedMinutes)}</td><td>{quantity(row.takenMinutes)}</td><td>{row.episodeCount}</td><td>{quantity(row.averageDebtDepthMinutes)} / {quantity(row.deepestDebtMinutes)}</td></tr>)}</tbody></table>
        </section>
      </div>
    </AnalyticsDetails>
    <details className="break-patterns"><summary>About these metrics</summary>
      <p className="text-xs text-gray-500">Imported Focus does not create Break or debt history.</p>
      <p className="text-xs text-gray-500">Manual quantities use their activity date. Wallet movements use posting time; edited or deleted entries have no recorded earlier revisions, so affected debt intervals are unavailable until a supported reset.</p>
      <p className="text-xs text-gray-500">Period boundaries clip recorded quantities, debt depth and elapsed time. Correction-origin debt is separate from behavioral metrics. An unsupported balance never creates an episode.</p>
    </details>
  </div>;
}
