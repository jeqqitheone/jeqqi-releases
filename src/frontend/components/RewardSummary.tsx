import { layoutEditingBuild } from "../utils/layout-tags.ts";
import type { ReactNode } from "react";
import type { ProductivityStore } from "../utils/productivity.ts";
import { formatDuration } from "../utils/productivity.ts";
import { MIN_REWARD_WORK, rewardBasis, rewardEntitlement, type RewardGrant } from "../utils/rewards.ts";
import { InfoHelp } from "./WalletResetHelp.tsx";
import "../economy.css";

// TODO: human review of specification-provided reward labels and descriptions.
const descriptions: Record<string, string> = {
  "Expected Effort Bonus": "Demanding tasks may earn an extra completion bonus. Only the original effort rating counts.",
  "Completion Dividend": "Extra break credit earned when you finish an eligible task.",
  "Estimate Accuracy Bonus": "Extra break credit for finishing close to the estimate you committed to when work began.",
  "Task Continuity Bonus": "Rewards finishing a task without switching your active task to something else first. Breaks and pauses do not reset it.",
  "Streak amplification earned": "Your streak increases task-performance bonuses. It does not multiply normal Work credit.",
  "Special rewards lost to daily cap": "Ordinary completion bonuses are limited to five minutes per accounting day. Historical grants, rare streak milestones and debt-only recovery retain their separate rules. Normal Work credit is not capped.",
};
descriptions["Expected Effort Bonus earned"] = descriptions["Expected Effort Bonus"];
const continuityLabels = { eligible: "Continuity", unavailable: "Unavailable", forfeited: "Continuity Bonus = 0" };
export const compactRewardDuration = (minutes: number) => minutes === 0 ? "0s" : formatDuration(minutes).replace(/ min\b/g, "m").replace(/ sec\b/g, "s").replace(/ h\b/g, "h");
const percentage = (success: number, total: number) => total === 0 ? "—" : Math.round(success / total * 100) + "%";

export function rewardToastSummary(grant: RewardGrant): string {
  const labels = [[grant.completion, "Completion"], [grant.accuracyBonus, "Accuracy"], [grant.continuityBonus, "Continuity"], [grant.effortBonus ?? 0, "Expected Effort"], [grant.streakRate, grant.streak + "-day streak"]] as const;
  return grant.granted > 0 ? "+" + compactRewardDuration(grant.granted) + " bonus\n" + labels.filter(([amount]) => amount > 0).map(([, label]) => label).join(" · ") : "";
}

function RewardMetric({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return <div className="metric reward-metric" data-reward-metric={label} data-layout-id={layoutEditingBuild ? "reward-metric-reward-metric-7d3d39" : undefined}><div className="reward-metric-value" data-layout-id={layoutEditingBuild ? "reward-metric-reward-metric-va-b3b363" : undefined}>{value}</div><div className="reward-metric-label" data-layout-id={layoutEditingBuild ? "reward-metric-reward-metric-la-7d39c7" : undefined}>{label}{descriptions[label] && <InfoHelp label={label} text={descriptions[label]}  layoutId={layoutEditingBuild ? "reward-metric-info-help-817af4" : undefined}/>}</div>{note && <small data-layout-id={layoutEditingBuild ? "reward-metric-small-3318ed" : undefined}>{note}</small>}</div>;
}

export function RewardAnalytics({ store, from, to }: { store: ProductivityStore; from: number | null; to: number }) {
  const grants = (store.economy?.grants ?? []).filter(grant => grant.at >= (from ?? -Infinity) && grant.at <= to);
  const rows = grants.map(grant => {
    const entitlement = rewardEntitlement(store, grant);
    const share = entitlement.calculated > 0 ? entitlement.netGranted / entitlement.calculated : 0;
    return { grant, entitlement, share };
  });
  const earned = (component: "completion" | "accuracyBonus" | "continuityBonus" | "effortBonus" | "amplification") => rows.reduce((sum, row) => sum + row.entitlement[component] * row.share, 0);
  const eligible = rows.filter(row => row.entitlement.work >= MIN_REWARD_WORK);
  const continuity = eligible.filter(row => row.grant.continuityReason !== "unavailable");
  const normal = rewardBasis(store, null, to).credit - rewardBasis(store, null, from ?? -Infinity).credit;
  const debtRepaid = rows.reduce((sum, row) => sum + row.grant.debtRepaid * (row.grant.granted > 0 ? row.entitlement.netGranted / row.grant.granted : 0), 0);
  return <section className="analytics-section reward-analytics" aria-label="Special rewards" data-layout-id={layoutEditingBuild ? "reward-analytic-special-rewards-e9caca" : undefined}><h3 data-layout-id={layoutEditingBuild ? "reward-analytic-special-rewards-3a2cfb" : undefined}>Special rewards</h3><div className="analytics-metrics" data-layout-id={layoutEditingBuild ? "reward-analytic-analytics-metric-c42a8c" : undefined}>
    <RewardMetric label="Normal Break credit earned" value={compactRewardDuration(normal)} note="Recorded since rewards were introduced" />
    <RewardMetric label="Completion Dividend" value={compactRewardDuration(earned("completion"))} />
    <RewardMetric label="Estimate Accuracy Bonus" value={compactRewardDuration(earned("accuracyBonus"))} />
    <RewardMetric label="Task Continuity Bonus" value={compactRewardDuration(earned("continuityBonus"))} />
    <RewardMetric label="Expected Effort Bonus earned" value={compactRewardDuration(earned("effortBonus"))} />
    <RewardMetric label="Streak amplification earned" value={compactRewardDuration(earned("amplification"))} />
    <RewardMetric label="Special rewards lost to daily cap" value={compactRewardDuration(grants.reduce((sum, grant) => sum + grant.capReduction, 0))} />
    <RewardMetric label="Debt repaid" value={compactRewardDuration(debtRepaid)} />
    <RewardMetric label="Estimate-accuracy rate" value={percentage(eligible.filter(row => row.entitlement.accuracy).length, eligible.length)} />
    <RewardMetric label="Continuity success rate" value={percentage(continuity.filter(row => row.grant.continuity).length, continuity.length)} />
    <RewardMetric label="Eligible tasks completed without switching" value={String(eligible.filter(row => row.grant.continuity).length)} />
    <RewardMetric label="Tasks that forfeited Continuity Bonus" value={String(eligible.filter(row => row.grant.continuityReason === "forfeited").length)} />
  </div></section>;
}

export function RewardHistory({ store }: { store: ProductivityStore }) {
  const grants = [...(store.economy?.grants ?? [])].reverse();
  return <section className="reward-history" aria-label="Reward history" data-layout-id={layoutEditingBuild ? "reward-history-reward-history-057260" : undefined}><h3 data-layout-id={layoutEditingBuild ? "reward-history-reward-history-1fa15e" : undefined}>Reward history</h3>{grants.length === 0 && <p data-layout-id={layoutEditingBuild ? "reward-history-not-enough-histo-6001c9" : undefined}>Not enough history yet</p>}{grants.map(grant => {
    const entitlement = rewardEntitlement(store, grant);
    const fields: Array<[string, ReactNode]> = [
      ["Original Expected Effort", grant.originalExpectedEffort ?? "Unavailable"], ["Expected Effort Bonus", compactRewardDuration(grant.effortBonus ?? 0)], ["Expected Effort Bonus percentage", Math.round((grant.effortRate ?? 0) * 1000) / 10 + "%"],
      ["Task ID", grant.taskId], ["Reward generation/completion ID", grant.id],
      ["Eligible Work basis", compactRewardDuration(grant.work)], ["Historical normal Break credit basis", compactRewardDuration(grant.credit)],
      ["Completion Dividend", compactRewardDuration(grant.completion)], ["Committed Estimate", grant.estimateMinutes === null ? "—" : compactRewardDuration(grant.estimateMinutes)],
      ["Actual eligible focused Work", compactRewardDuration(grant.work)], ["Accuracy eligibility", grant.accuracy ? "Accuracy" : "—"],
      ["Estimate Accuracy Bonus", compactRewardDuration(grant.accuracyBonus)], ["Continuity eligibility/forfeit", continuityLabels[grant.continuityReason]],
      ["Task Continuity Bonus", compactRewardDuration(grant.continuityBonus)], ["Streak length", grant.streak + " days · +" + Math.round(grant.streakRate * 100) + "%"],
      ["Streak multiplier", (1 + grant.streakRate) + "×"], ["Streak amplification earned", compactRewardDuration(grant.amplification)],
      ["Uncapped special reward", compactRewardDuration(grant.calculated)], ["Daily-cap reduction", compactRewardDuration(grant.capReduction)],
      ["Actual granted reward", compactRewardDuration(grant.granted)], ["Debt repaid", compactRewardDuration(grant.debtRepaid)],
      ["Positive wallet added", compactRewardDuration(grant.positiveAdded)], ["Wallet", compactRewardDuration(grant.walletBefore) + " → " + compactRewardDuration(grant.walletAfter)],
    ];
    return <details className="reward-audit" key={grant.id} data-layout-id={layoutEditingBuild ? "reward-history-reward-audit-4fac3e" : undefined}><summary data-layout-id={layoutEditingBuild ? "reward-history-summary-c917f5" : undefined}><span data-layout-id={layoutEditingBuild ? "reward-history-span-52c903" : undefined}>{grant.title}</span><span data-layout-id={layoutEditingBuild ? "reward-history-bonus-e068f3" : undefined}>+{compactRewardDuration(entitlement.netGranted)} bonus</span><time dateTime={new Date(grant.at).toISOString()} data-layout-id={layoutEditingBuild ? "reward-history-time-327740" : undefined}>{new Date(grant.at).toLocaleString("en-US", { hour12: true })}</time></summary>
      <dl className="reward-audit-fields" data-layout-id={layoutEditingBuild ? "reward-history-reward-audit-fie-cd7daa" : undefined}>{fields.map(([label, value]) => <div key={label} data-layout-context={layoutEditingBuild ? label : undefined} data-layout-id={layoutEditingBuild ? "reward-history-div-dccf0e" : undefined}><dt data-layout-id={layoutEditingBuild ? "reward-history-dt-16d9ce" : undefined}>{label}</dt><dd data-layout-id={layoutEditingBuild ? "reward-history-dd-05cb53" : undefined}>{value}</dd></div>)}</dl>
      {(store.economy?.reversals ?? []).filter(reversal => reversal.grantId === grant.id).map(reversal => <div className="reward-reversal" key={reversal.id} data-layout-id={layoutEditingBuild ? "reward-history-reward-reversal-a967df" : undefined}><strong data-layout-id={layoutEditingBuild ? "reward-history-later-correction-799f7b" : undefined}>Later correction/reversal</strong><time dateTime={new Date(reversal.at).toISOString()} data-layout-id={layoutEditingBuild ? "reward-history-time-c5812a" : undefined}>{new Date(reversal.at).toLocaleString("en-US", { hour12: true })}</time><span data-layout-id={layoutEditingBuild ? "reward-history-bonus-c34ff0" : undefined}>{compactRewardDuration(reversal.delta)} bonus</span><dl className="reward-audit-fields" data-layout-id={layoutEditingBuild ? "reward-history-reward-audit-fie-e70a14" : undefined}><div data-layout-id={layoutEditingBuild ? "reward-history-div-9cde37" : undefined}><dt data-layout-id={layoutEditingBuild ? "reward-history-eligible-work-ba-354bb1" : undefined}>Eligible Work basis</dt><dd data-layout-id={layoutEditingBuild ? "reward-history-dd-733f25" : undefined}>{compactRewardDuration(reversal.work)}</dd></div><div data-layout-id={layoutEditingBuild ? "reward-history-div-b35a50" : undefined}><dt data-layout-id={layoutEditingBuild ? "reward-history-historical-norma-597b69" : undefined}>Historical normal Break credit basis</dt><dd data-layout-id={layoutEditingBuild ? "reward-history-dd-c80213" : undefined}>{compactRewardDuration(reversal.credit)}</dd></div><div data-layout-id={layoutEditingBuild ? "reward-history-div-86c086" : undefined}><dt data-layout-id={layoutEditingBuild ? "reward-history-actual-granted-r-6ee2f3" : undefined}>Actual granted reward</dt><dd data-layout-id={layoutEditingBuild ? "reward-history-dd-8ee6c6" : undefined}>{compactRewardDuration(reversal.entitlement)}</dd></div></dl></div>)}
    </details>;
  })}</section>;
}
