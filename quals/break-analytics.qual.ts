import { beforeEach, expect, test, vi } from "vitest";
import type { ProductivityEvent } from "../src/shared/types.ts";
import { prepareBreakHistory, summarizeBreakHistory } from "../src/frontend/utils/break-analytics.ts";
import { buildAnalyticsSummary } from "../src/frontend/utils/analytics-engine.ts";
import { applyManualCommand, clearManualWallet, manualWalletBalance, type ManualData } from "../src/frontend/utils/manual-accounting.ts";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { legacyHistory } from "./legacy-history.fixture.ts";
import { MINUTE, T0 as WEEKDAY_T0, productivity, timer } from "./fixtures.ts";
// Reset accounting scenarios use an actual Saturday, without bypassing the calendar policy.
const T0 = WEEKDAY_T0 + 2 * 86400000;
beforeEach(() => vi.setSystemTime(T0));

const event = (type: ProductivityEvent["type"], minute: number, balance: number, fraction = 1 / 3, extra = {}): ProductivityEvent => ({
  id: `${type}:${minute}`, type, timestamp: new Date(T0 + minute * MINUTE).toISOString(),
  metadata: { ...(["focus_started", "focus_stopped"].includes(type) ? { balanceMinutes: balance, breakFraction: fraction, behaviorVersion: 1 }
    : type === "break_started" ? { balanceAtStart: balance, ratio: 1 / fraction } : { balanceAtEnd: balance }), ...extra },
});
const cycle = [event("focus_started", 0, 0), event("focus_stopped", 30, 10), event("break_started", 30, 10),
  event("break_ended", 50, -10), event("focus_started", 50, -10), event("focus_stopped", 80, 0), event("off_duty_started", 80, 0)];
const store = (events = cycle) => productivity({ timelineEvents: structuredClone(events) });
const summary = (data = store(), from: number | null = null, end = 100) => summarizeBreakHistory(prepareBreakHistory(data),
  from === null ? null : T0 + from * MINUTE, T0 + end * MINUTE);
const add = (data: ReturnType<typeof store>, value: ManualData, at: number, id = "manual") => applyManualCommand(data,
  { action: "add", id: `add:${id}`, entryId: id, data: value }, T0 + at * MINUTE);
const manualWork: ManualData = { kind: "work", date: "2026-10-03", minutes: 30, ratio: 3, note: "", taskId: null, taskTitle: null };
const manualBreak: ManualData = { kind: "break", date: "2026-10-03", minutes: 12, note: "" };

test("one continuous episode has historical totals and Work repayment, independent of live balance", () => {
  const result = summary();
  expect(result.breakEarnedMinutes).toBeCloseTo(20);
  expect(result.breakTakenMinutes).toBeCloseTo(20);
  expect(result.netActivityMinutes).toBeCloseTo(0);
  expect(result.utilization).toBeCloseTo(1);
  expect(result.episodeCount).toBe(1);
  expect(result.deepestDebtMinutes).toBeCloseTo(10);
  expect(result.timeBelowZeroMinutes).toBeCloseTo(40);
  expect(result.averageDebtDepthMinutes).toBeCloseTo(5);
  expect(result.medianEpisodeDepthMinutes).toBeCloseTo(10);
  expect(result.breakOverrunMinutes).toBeCloseTo(10);
  expect(result.debtRepaidMinutes).toBeCloseTo(10);
  expect(result.repaidEpisodeCount).toBe(1);
  expect(result.unresolvedEpisodeCount).toBe(0);
  expect(result.averageRepaymentMinutes).toBeCloseTo(40);
  expect(result.longestRepaymentMinutes).toBeCloseTo(40);
});

test("existing timed Break and Away summaries retain their boundaries and period clipping", () => {
  const data = store([event("break_started", 0, 10), event("break_ended", 3, 7), event("away_started", 3, 7),
    event("resume_started", 10, 7), event("break_started", 15, 7), event("off_duty_started", 20, 2)]);
  const result = buildAnalyticsSummary(data, T0 + 2 * MINUTE, T0 + 18 * MINUTE);
  expect(result.tracked.breakMinutes).toBe(4); expect(result.away.totalMinutes).toBe(7); expect(result.away.count).toBe(1);
});

test("no debt is zero rather than a synthetic episode", () => {
  const result = summary(store([event("focus_started", 0, 0), event("focus_stopped", 30, 10), event("off_duty_started", 30, 10)]));
  expect(result.episodeCount).toBe(0); expect(result.deepestDebtMinutes).toBe(0);
  expect(result.breakTakenMinutes).toBe(0); expect(result.utilization).toBe(0);
  expect(result.averageRepaymentMinutes).toBeNull();
});

test("deepening debt remains one episode and partial recovery stays unresolved", () => {
  const result = summary(store([...cycle.slice(0, 5), event("focus_stopped", 65, -5), event("off_duty_started", 65, -5)]), null, 70);
  expect(result.episodeCount).toBe(1); expect(result.unresolvedEpisodeCount).toBe(1);
  expect(result.debtRepaidMinutes).toBeCloseTo(5); expect(result.deepestDebtMinutes).toBeCloseTo(10);
  expect(result.breakOverrunMinutes).toBeCloseTo(10);
});

test("a second crossing is a second episode, not every negative observation", () => {
  const result = summary(store([...cycle, event("break_started", 90, 0), event("break_ended", 95, -5),
    event("focus_started", 95, -5), event("focus_stopped", 110, 0), event("off_duty_started", 110, 0)]), null, 120);
  expect(result.episodeCount).toBe(2); expect(result.repaidEpisodeCount).toBe(2);
  expect(result.medianEpisodeDepthMinutes).toBeCloseTo(7.5);
});

test("period boundaries clip quantities, depth, duration, and carried episodes", () => {
  const result = summary(store(), 55, 70);
  expect(result.episodeCount).toBe(1); expect(result.carriedEpisodeCount).toBe(1);
  expect(result.startedEpisodeCount).toBe(0); expect(result.unresolvedEpisodeCount).toBe(1);
  expect(result.deepestDebtMinutes).toBeCloseTo(25 / 3);
  expect(result.timeBelowZeroMinutes).toBeCloseTo(15);
  expect(result.debtRepaidMinutes).toBeCloseTo(5);
  expect(result.breakTakenMinutes).toBe(0); expect(result.breakOverrunMinutes).toBe(0);
});

test("midnight slices debt without starting a second episode", () => {
  const midnight = new Date("2026-10-02T00:00:00").getTime();
  const shifted = cycle.map(item => ({ ...item, timestamp: new Date(midnight + (Date.parse(item.timestamp) - T0 - 60 * MINUTE)).toISOString() }));
  const result = summarizeBreakHistory(prepareBreakHistory(store(shifted)), null, midnight + 40 * MINUTE);
  expect(result.episodeCount).toBe(1); expect(result.days.filter(day => day.timeBelowZeroMinutes > 0)).toHaveLength(2);
  expect(result.days.reduce((sum, day) => sum + day.timeBelowZeroMinutes, 0)).toBeCloseTo(40);
});

test.each(["wallet_adjustment", "wallet_reset"] as const)("%s resolves debt administratively without Work repayment", kind => {
  const base = store([...cycle.slice(0, 4), event("off_duty_started", 50, -10)]);
  const data = kind === "wallet_adjustment" ? { kind, delta: 10, date: "2026-10-03", note: "" }
    : { kind, balanceBefore: -10, date: "2026-10-03", note: "" };
  const result = summary(add(base, data, 60));
  expect(result.adjustedEpisodeCount).toBe(kind === "wallet_adjustment" ? 1 : 0);
  expect(result.resetEpisodeCount).toBe(kind === "wallet_reset" ? 1 : 0); expect(result.repaidEpisodeCount).toBe(0);
  expect(result.debtRepaidMinutes).toBe(0); expect(result.averageRepaymentMinutes).toBeNull();
  expect(result.breakEarnedMinutes).toBeCloseTo(10); expect(result.breakTakenMinutes).toBeCloseTo(20);
});

test("Reset Session ends debt with a distinct reset resolution", () => {
  const data = clearManualWallet(store([...cycle.slice(0, 4), event("focus_stopped", 60, -10, 1 / 3, { terminal: "session_complete", sourceMode: "off_duty" })]));
  data.timerEvents = [{ eventType: "session_reset", timestamp: T0 + 60 * MINUTE }];
  const result = summary(data);
  expect(result.resetEpisodeCount).toBe(1); expect(result.repaidEpisodeCount).toBe(0);
  expect(result.debtRepaidMinutes).toBe(0);
});

test("manual Work repays known effective debt at posting time using its own recorded ratio", () => {
  const base = store([event("focus_started", 0, 0), event("focus_stopped", 0, 0), event("off_duty_started", 0, 0)]);
  const result = summary(add(add(base, manualBreak, 10, "break"), { ...manualWork, minutes: 36 }, 20));
  expect(result.episodeCount).toBe(1); expect(result.breakOverrunMinutes).toBe(12);
  expect(result.debtRepaidMinutes).toBe(12); expect(result.repaidEpisodeCount).toBe(1);
  expect(result.manualEarnedMinutes).toBe(12); expect(result.manualTakenMinutes).toBe(12);
});

test("manual Break and negative corrections keep their origins distinct", () => {
  const base = store([event("off_duty_started", 0, 0)]);
  const result = summary(add(add(base, { kind: "wallet_adjustment", delta: -4, date: "2026-10-03", note: "" }, 5, "correction"), manualBreak, 10));
  expect(result.episodeCount).toBe(0); expect(result.correctionEpisodeCount).toBe(1);
  expect(result.breakEarnedMinutes).toBe(0); expect(result.breakTakenMinutes).toBe(12);
  expect(result.correctionMinutes).toBe(-4); expect(result.utilization).toBeNull();
  expect(result.breakOverrunMinutes).toBe(12);
});

test("partial administrative relief followed by Work recovery is a mixed resolution", () => {
  const data = add(store(), { kind: "wallet_adjustment", delta: 3, date: "2026-10-03", note: "" }, 55);
  const result = summary(data);
  expect(result.repaidEpisodeCount).toBe(0); expect(result.mixedEpisodeCount).toBe(1);
  expect(result.debtRepaidMinutes).toBeCloseTo(7); expect(result.averageRepaymentMinutes).toBeNull();
});

test("known direct corrections remain visible even without a native wallet baseline", () => {
  const result = summary(add(store([]), { kind: "wallet_adjustment", delta: 15, date: "2026-10-03", note: "" }, 10));
  expect(result.correctionMinutes).toBe(15); expect(result.breakEarnedMinutes).toBe(0);
});

test("unknown within-Work ratio timing cannot fabricate clipped period earnings", () => {
  const result = summary(store([event("focus_started", 0, -10), event("focus_stopped", 30, 5, 1 / 2), event("off_duty_started", 30, 5)]), 10, 20);
  expect(result.breakEarnedMinutes).toBe(0); expect(result.earnedComplete).toBe(false); expect(result.utilization).toBeNull();
});

test("period end excludes future repayments and administrative movements", () => {
  const data = add(store(), { kind: "wallet_adjustment", delta: 3, date: "2026-10-03", note: "" }, 55);
  const result = summary(data, 40, 52);
  expect(result.repaidEpisodeCount).toBe(0); expect(result.correctionAffectedEpisodeCount).toBe(0);
  expect(result.episodes[0]).toMatchObject({ endedAt: null, resolution: "open", correctedAt: null });
  expect(result.episodes[0].repaidMinutes).toBeCloseTo(2 / 3);
});

test("debt metrics reject corrupt present metadata but tolerate absent legacy metadata", () => {
  const data = store(); data.timelineEvents[0] = { ...data.timelineEvents[0], metadata: { balanceMinutes: "-3" } };
  expect(() => summary(data)).toThrow();
});

test("native crossing observations support unresolved debt without projecting the live wallet", () => {
  const data = store([event("break_started", 0, 1), { id: "crossing", type: "debt_began", timestamp: new Date(T0 + 2 * MINUTE).toISOString(), metadata: { balanceMinutes: -1, ratio: 3 } }]);
  const result = summary(data, null, 10);
  expect(result.episodeCount).toBe(1); expect(result.unresolvedEpisodeCount).toBe(1);
  expect(result.timeBelowZeroMinutes).toBeCloseTo(1); expect(result.deepestDebtMinutes).toBe(1);
});

test("standalone native debt markers do not invent the missing effective crossing", () => {
  const data = store([{ id: "old", type: "debt_began", timestamp: new Date(T0).toISOString(), metadata: { balanceMinutes: -5, ratio: 3 } }]);
  expect(summary(data).episodeCount).toBe(0);
});

test("legacy native recovery anchors resolve administratively and never earn Break", () => {
  const data = store([...cycle.slice(0, 4), event("off_duty_started", 50, -10),
    { id: "anchor", type: "break_balance_changed", timestamp: new Date(T0 + 60 * MINUTE).toISOString(), metadata: { balanceMinutes: 0 } }]);
  const result = summary(data);
  expect(result.adjustedEpisodeCount).toBe(1); expect(result.repaidEpisodeCount).toBe(0);
  expect(result.breakEarnedMinutes).toBe(10); expect(result.correctionMinutes).toBe(10);
});

test("a recorded reset after frozen Off Duty debt retains reset classification", () => {
  const data = store([...cycle.slice(0, 4), event("off_duty_started", 50, -10)]);
  data.timerEvents = [{ eventType: "session_reset", timestamp: T0 + 60 * MINUTE }];
  expect(summary(data).resetEpisodeCount).toBe(1);
});

test("manual-only data has valid quantities but no invented native wallet baseline", () => {
  const result = summary(add(add(store([]), manualWork, 10), manualBreak, 20, "break"));
  expect(result.breakEarnedMinutes).toBe(10); expect(result.breakTakenMinutes).toBe(12);
  expect(result.episodeCount).toBe(0); expect(result.debtCoverage).toBe("none");
});

test("imported segment-only Focus contributes no Break, ratio, debt or repayment", () => {
  const result = summary(productivity({ segments: [{ taskId: null, startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + 60 * MINUTE).toISOString() }] }));
  expect(result.breakEarnedMinutes).toBe(0); expect(result.breakTakenMinutes).toBe(0);
  expect(result.debtCoverage).toBe("none"); expect(result.ratios).toEqual([]); expect(result.episodeCount).toBe(0);
});

test("legacy snapshots may be missing, including the old focus_stopped crash fixture", () => {
  const { store: legacy } = legacyHistory();
  expect(() => summary(legacy)).not.toThrow();
  expect(summary(legacy).debtCoverage).not.toBe("complete");
  const result = summary(store(cycle.map(item => ({ ...item, metadata: undefined }))));
  expect(result.episodeCount).toBe(0); expect(result.debtCoverage).toBe("none");
  expect(result.breakTakenMinutes).toBe(20); expect(result.earnedComplete).toBe(false);
});

test("ratios change between supported intervals without splitting a continuous debt episode", () => {
  const result = summary(store([...cycle.slice(0, 5), event("focus_stopped", 65, -5), event("focus_started", 65, -5, 1 / 4),
    event("focus_stopped", 85, 0, 1 / 4), event("off_duty_started", 85, 0)]));
  expect(result.episodeCount).toBe(1);
  expect(result.ratios.find(row => row.ratio === 3)?.earnedMinutes).toBeCloseTo(15);
  expect(result.ratios.find(row => row.ratio === 4)?.earnedMinutes).toBeCloseTo(5);
});

test("an unrecorded within-Work ratio change preserves endpoint earnings but not fabricated debt timing", () => {
  const result = summary(store([event("focus_started", 0, -10), event("focus_stopped", 30, 5, 1 / 2), event("off_duty_started", 30, 5)]));
  expect(result.breakEarnedMinutes).toBe(15); expect(result.debtCoverage).toBe("partial");
  expect(result.episodeCount).toBe(0); expect(result.ratios[0].ratio).toBeNull();
});

test.each(["edit", "delete"] as const)("manual %s updates historical quantities but does not invent earlier wallet revisions", action => {
  const original = add(store([event("off_duty_started", 0, 0)]), manualBreak, 10);
  const changed = applyManualCommand(original, action === "edit"
    ? { action, id: "change", entryId: "manual", revision: 0, data: { ...manualBreak, minutes: 6 } }
    : { action, id: "change", entryId: "manual", revision: 0 }, T0 + 20 * MINUTE);
  const result = summary(changed);
  expect(result.breakTakenMinutes).toBe(action === "edit" ? 6 : 0);
  expect(result.episodeCount).toBe(0); expect(result.debtCoverage).toBe("partial");
});

test("pre-reset edits preserve current wallet; post-reset edits change it and corrected historical quantities", () => {
  let data = add(store([]), manualWork, 0, "before"); data = clearManualWallet(data);
  data = add(data, manualWork, 10, "after");
  data = applyManualCommand(data, { action: "edit", id: "edit:before", entryId: "before", revision: 0, data: { ...manualWork, minutes: 60 } }, T0 + 20 * MINUTE);
  expect(manualWalletBalance(data, 0)).toBe(10); expect(summary(data).breakEarnedMinutes).toBe(30);
  data = applyManualCommand(data, { action: "edit", id: "edit:after", entryId: "after", revision: 0, data: { ...manualWork, minutes: 60 } }, T0 + 30 * MINUTE);
  expect(manualWalletBalance(data, 0)).toBe(20); expect(summary(data).breakEarnedMinutes).toBe(40);
});

test("reload and full backup restore are idempotent and analytics do not write data", () => {
  const original = add(store(), manualWork, 90); saveProductivity(original);
  const expected = summary(loadProductivity()); const backup = createFullBackup(timer());
  localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  const restored = loadProductivity(); expect(summary(restored)).toEqual(expected);
  expect(summary(restored)).toEqual(expected); expect(createFullBackup().productivity).toEqual(backup.productivity);
});
