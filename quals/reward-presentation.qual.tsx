import React from "react";
import { readFileSync } from "node:fs";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test } from "vitest";
import { RewardAnalytics, RewardHistory, rewardToastSummary } from "../src/frontend/components/RewardSummary.tsx";
import { DEFAULT_STORE } from "../src/frontend/utils/productivity.ts";
import type { RewardGrant } from "../src/frontend/utils/rewards.ts";

const at = new Date("2026-10-08T12:00:00").getTime(), start = at - 120 * 60000;
const grant: RewardGrant = { id: "reward:task", taskId: "task", title: "Finished project", at, date: "2026-10-08", work: 120, credit: 40, estimateMinutes: 120, accuracy: true, continuity: true, continuityReason: "eligible", forfeitedAt: null, completion: 8, accuracyBonus: 4, continuityBonus: 4, streak: 21, streakRate: .2, amplification: 3.2, calculated: 19.2, capReduction: 9.6, granted: 9.6, walletBefore: -7, walletAfter: 2.6, debtRepaid: 7, positiveAdded: 2.6 };
const store = () => ({ ...DEFAULT_STORE, segments: [{ taskId: "task", startedAt: new Date(start).toISOString(), endedAt: new Date(at).toISOString(), earning: { version: 1 as const, source: "tracked" as const, sessionId: "session", taskId: "task", start, fraction: 1 / 3 } }], economy: { version: 1 as const, migratedAt: start, retiredTaskIds: [], plans: [], open: null, grants: [{ ...grant }], reversals: [] } });
let r: ReactTestRenderer;
afterEach(() => act(() => r?.unmount()));
const text = () => JSON.stringify(r.toJSON());
function mount(element: React.ReactElement) { act(() => { r = create(element); }); }
const metric = (label: string) => r.root.findByProps({ "data-reward-metric": label }).findByProps({ className: "reward-metric-value" }).children.join("");

test("reward completion copy is concise, uses actual amounts, and lists only qualified components", () => {
  expect(rewardToastSummary(grant)).toBe("+9m 36s bonus\nCompletion · Accuracy · Continuity · 21-day streak");
  expect(rewardToastSummary({ ...grant, accuracyBonus: 0, continuityBonus: 0, streakRate: 0 })).toBe("+9m 36s bonus\nCompletion");
  expect(rewardToastSummary({ ...grant, granted: 0 })).toBe("");
});

test("Analytics displays actually earned component shares after the daily cap and qualifies normal-credit provenance", () => {
  mount(<RewardAnalytics store={store()} from={start} to={at} />);
  expect(metric("Completion Dividend")).toContain("4m");
  expect(metric("Estimate Accuracy Bonus")).toContain("2m");
  expect(metric("Task Continuity Bonus")).toContain("2m");
  expect(metric("Streak amplification earned")).toContain("1m 36s");
  expect(text()).toContain("Special rewards lost to daily cap"); expect(text()).toContain("9m 36s");
  expect(text()).toContain("post-feature eligible reward basis"); expect(text()).toContain("40m");
  expect(text()).not.toMatch(/productivity score|Behavior Score/);
});

test("Analytics honors selected completion/earning range and renders unavailable rates without false successes", () => {
  mount(<RewardAnalytics store={store()} from={at + 1} to={at + 1000} />);
  expect(metric("Completion Dividend")).toContain("0s");
  expect(metric("Estimate-accuracy rate")).toContain("—");
  expect(metric("Continuity success rate")).toContain("—");
});

test("corrections reduce earned components and accuracy while original completion snapshots remain auditable", () => {
  const current = store(); current.segments[0].endedAt = new Date(start + 60 * 60000).toISOString();
  current.economy.reversals = [{ id: "reversal", grantId: grant.id, at: at + 1, date: grant.date, delta: -2.4, work: 60, credit: 20, entitlement: 7.2 }];
  mount(<RewardAnalytics store={current} from={start} to={at} />);
  expect(metric("Estimate Accuracy Bonus")).toContain("0s");
  expect(metric("Estimate-accuracy rate")).toContain("0%");
  expect(metric("Completion Dividend")).toContain("4m");
  act(() => r.update(<RewardHistory store={current} />));
  expect(text()).toContain("Committed Estimate"); expect(text()).toContain("2h");
  expect(text()).toContain("Actual eligible focused Work"); expect(text()).toContain("2h");
  expect(text()).toContain("Later correction/reversal"); expect(text()).toContain("-2m 24s");
  expect(text()).toContain(grant.id); expect(text()).toContain(grant.taskId);
});

test("continuity rates exclude unavailable legacy continuity and distinguish actual switching forfeits", () => {
  const current = store(); current.economy.grants[0] = { ...grant, continuity: false, continuityReason: "unavailable", continuityBonus: 0 };
  mount(<RewardAnalytics store={current} from={start} to={at} />);
  expect(metric("Continuity success rate")).toContain("—");
  expect(metric("Tasks that forfeited Continuity Bonus")).toBe("0");
  current.economy.grants[0] = { ...grant, continuity: false, continuityReason: "forfeited", continuityBonus: 0, forfeitedAt: start + 60000 };
  act(() => r.update(<RewardAnalytics store={current} from={start} to={at} />));
  expect(metric("Continuity success rate")).toContain("0%");
  expect(metric("Tasks that forfeited Continuity Bonus")).toBe("1");
});

test("viewing reward audit preserves all wallet, history, and eligibility state", () => {
  const current = store(), before = JSON.stringify(current);
  mount(<RewardHistory store={current} />);
  for (const label of ["Eligible Work basis", "Historical normal Break credit basis", "Completion Dividend", "Committed Estimate", "Accuracy eligibility", "Continuity eligibility/forfeit", "Streak length/tier", "Streak multiplier", "Uncapped special reward", "Daily-cap reduction", "Actual granted reward", "Debt repaid", "Positive wallet added"]) expect(text()).toContain(label);
  expect(JSON.stringify(current)).toBe(before);
  expect(r.root.findAllByType("button")).toHaveLength(0);
  expect(r.root.findAllByType("details")).toHaveLength(1);
});

test("reward presentation stays compact, uses existing metric grids, and has no toast scrollbar rules", () => {
  const css = readFileSync("src/frontend/economy.css", "utf8");
  expect(css).not.toMatch(/overflow(?:-[xy])?:\s*(auto|scroll)|#[\da-f]{3,8}/);
  expect(css).toContain("min-width: 0"); expect(css).toContain("repeat(auto-fit");
  expect(css).toContain('var(--jeqqi-panel');
});
