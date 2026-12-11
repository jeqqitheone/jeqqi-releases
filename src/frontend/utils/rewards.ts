import {milestoneBalance,validateAchievements,assertAchievementRestore} from './achievements.ts';
import {lockTaskEstimate,migrateEstimates} from './task-estimates.ts';
import type { ProductivityStore } from "./productivity.ts";
import type { TimerState } from "../../shared/types.ts";
import { assertLocal } from "./local-records.ts";
import { correctedSegments } from "./session-corrections.ts";
import { behaviorDate } from "./behavior-days.ts";
import { manualStreakLength } from "./productivity.ts";
import { walletSandboxActive } from "./accounting-storage.ts";
import {openRecovery,claimRecovery,renewRecovery,recoveryLedgerBalance,recoveryWalletOffset,recoveryDailyUsage,reconcileRecovery,validateRecovery} from "./debt-recovery.ts";

// Earning provenance freezes the ratio and task assignment when native Work begins.
export interface Earning {
  recovery?: import("./debt-recovery.ts").RecoveryBasis;
  version: 1; source: "tracked"; sessionId: string; taskId: string | null; start: number; fraction: number;
}
export interface RewardPlan {
  taskId: string; startedAt: number; estimateMinutes: number | null; continuity: boolean; forfeitedAt: number | null; continuityReason: "eligible" | "unavailable" | "forfeited";
}
export interface RewardGrant {
  policy?:2;
  recoveryOffsetBefore?:number;
  id: string; taskId: string; title: string; at: number; date: string; work: number; credit: number;
  estimateMinutes: number | null; accuracy: boolean; continuity: boolean; forfeitedAt: number | null; continuityReason: "eligible" | "unavailable" | "forfeited";
  originalExpectedEffort?: number | null; effortRate?: number; effortBonus?: number;
  completion: number; accuracyBonus: number; continuityBonus: number; streak: number; streakRate: number;
  amplification: number; calculated: number; capReduction: number; granted: number;
  walletBefore: number; walletAfter: number; debtRepaid: number; positiveAdded: number;
}
export interface RewardReversal {
  id: string; grantId: string; at: number; date: string; delta: number; work: number; credit: number; entitlement: number;
}
export interface Economy {
  recovery?: import("./debt-recovery.ts").RecoveryData;
  version: 1; migratedAt: number; retiredTaskIds: string[]; plans: RewardPlan[];
  open: Earning | null; grants: RewardGrant[]; reversals: RewardReversal[];
}
type RewardStore = Pick<ProductivityStore, "economy"|'achievements'>;
export const SPECIAL_DAILY_CAP = 30;
export const COMPLETION_DAILY_CAP = 5;
export const MIN_REWARD_WORK = 10;
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

export function activateRewards(store: ProductivityStore, at: number): ProductivityStore {
  if (store.economy !== undefined) return store;
  assertLocal(finite(at));
  return { ...store, economy: { version: 1, migratedAt: at,
    retiredTaskIds: store.tasks.filter(task => task.status === "completed").map(task => task.id),
    plans: [], open: null, grants: [], reversals: [] } };
}

export function beginRewardWork(store: ProductivityStore, at: number, state?: Pick<TimerState, "mode" | "sessionId" | "sessionStartedAt" | "breakFraction"> & Partial<Pick<TimerState,"savedBreakMinutes"|"workStartTime">>): ProductivityStore {
  const activated=activateRewards(store,at);
  const next=state?.mode==='working'&&activated.activeTaskId!==null?lockTaskEstimate(activated,activated.activeTaskId,at):activated;
  const economy = next.economy!;
  if (!state || state.mode !== "working" || walletSandboxActive()) return { ...next, economy: { ...economy, open: null } };
  const start = Math.max(at, economy.migratedAt);
  const task = next.tasks.find(task => task.id === next.activeTaskId && task.status === "open");
  const existing = economy.plans.some(plan => plan.taskId === task?.id);
  const historical = task !== undefined && (task.actualFocusMinutes > 0 || next.segments.some(segment => segment.taskId === task.id));
  const plans = task && !existing ? [...economy.plans, { taskId: task.id, startedAt: start,
    estimateMinutes: task.estimateMinutes, continuity: !historical, forfeitedAt: historical ? start : null, continuityReason: historical ? "unavailable" as const : "eligible" as const }] : economy.plans;
  const open: Earning = { version: 1, source: "tracked", taskId: task?.id ?? null, start,
    sessionId: state.sessionId ?? `session:${state.sessionStartedAt ?? at}`, fraction: state.breakFraction };
  assertLocal(finite(open.fraction) && open.fraction > 0);
  return openRecovery({ ...next, economy: { ...economy, plans, open } },at,state);
}

export function forfeitContinuity(store: ProductivityStore, nextTaskId: string | null, at: number): ProductivityStore {
  const economy = store.economy;
  if (!economy) return store;
  const switched = store.activeTaskId !== nextTaskId && store.tasks.some(task => task.id === store.activeTaskId && task.status === "open");
  return { ...store, economy: { ...economy, plans: economy.plans.map(plan => switched && plan.taskId === store.activeTaskId && plan.continuity
    ? { ...plan, continuity: false, forfeitedAt: at, continuityReason: "forfeited" as const } : plan) } };
}

export function rewardBasis(store: ProductivityStore, taskId: string | null, at = Infinity): { work: number; credit: number } {
  const migratedAt = store.economy?.migratedAt ?? Infinity;
  const elapsed = correctedSegments(store, store.segments).filter(segment => segment.earning?.source === "tracked" &&
    (taskId === null || segment.earning.taskId === taskId)).reduce((sum, segment) => {
    const earning = segment.earning!;
    const start = Math.max(Date.parse(segment.startedAt), earning.start, migratedAt);
    const duration = Math.max(0, Math.min(at, Date.parse(segment.endedAt)) - start);
    return { work: sum.work + duration, credit: sum.credit + duration * earning.fraction };
  }, { work: 0, credit: 0 });
  return { work: elapsed.work / 60000, credit: elapsed.credit / 60000 };
}

export function streakRate(days: number): number {
  assertLocal(Number.isFinite(days)&&days>=0);
  return .5 * -Math.expm1(-Math.pow(days/500,2));
}
export function rewardBalance(store: RewardStore): number {
  return (store.economy?.grants ?? []).reduce((sum, grant) => sum + grant.granted, 0) +
    (store.economy?.reversals ?? []).reduce((sum, reversal) => sum + reversal.delta, 0)+recoveryLedgerBalance(store)+milestoneBalance(store);
}
export const completionDailyUsage=(store:RewardStore,date:string)=>(store.economy?.grants??[]).filter(g=>g.date===date).reduce((sum,g)=>sum+g.granted,0)+(store.economy?.reversals??[]).filter(r=>r.date===date).reduce((sum,r)=>sum+r.delta,0);
export function dailySpecialUsage(store: RewardStore, date: string): number {
  return (store.economy?.grants ?? []).filter(grant => grant.date === date).reduce((sum, grant) => sum + grant.granted, 0) +
    (store.economy?.reversals ?? []).filter(reversal => reversal.date === date).reduce((sum, reversal) => sum + reversal.delta, 0)+recoveryDailyUsage(store,date);
}
export function effortRate(original: number | null): number {
  assertLocal(original === null || Number.isInteger(original) && original >= 1 && original <= 10);
  return original === null ? 0 : [0,0,0,.025,.025,.05,.05,.075,.075,.1][original - 1];
}
function pool(work: number, credit: number, estimate: number | null, continuity: boolean, rate: number, allowAccuracy = true, original: number | null = null, completionEligible = true, policy=1) {
  const eligible = completionEligible && work * 60000 >= MIN_REWARD_WORK * 60000;
  const accuracy = eligible && allowAccuracy && estimate !== null && estimate > 0 && work * 100 >= estimate * 85 && work * 100 <= estimate * 115;
  const completion = eligible ? credit * (policy===2?.03:.2) : 0;
  const accuracyBonus = accuracy ? credit * (policy===2?.01:.1) : 0;
  const continuityBonus = eligible && continuity ? credit * (policy===2?.01:.1) : 0;
  const effortBonus = eligible && policy!==2 ? credit * effortRate(original) : 0;
  const base = completion + accuracyBonus + continuityBonus + effortBonus;
  return { accuracy, completion, accuracyBonus, continuityBonus, effortBonus, amplification: base * rate, calculated: base * (1 + rate) };
}

export function rewardEntitlement(store: ProductivityStore, grant: RewardGrant) {
  const basis = rewardBasis(store, grant.taskId, grant.at);
  const components = pool(basis.work, basis.credit, grant.estimateMinutes, grant.continuity, grant.streakRate, grant.accuracy, grant.originalExpectedEffort ?? null,true,grant.policy??1);
  return { ...basis, ...components, granted: Math.min(grant.granted, components.calculated),
    netGranted: grant.granted + (store.economy?.reversals ?? []).filter(item => item.grantId === grant.id).reduce((sum, item) => sum + item.delta, 0) };
}

export function grantReward(store: ProductivityStore, taskId: string, at: number, walletBefore: number): ProductivityStore {
  const activated = migrateEstimates(activateRewards(store, at),at);
  if (walletSandboxActive() || activated.economy!.grants.some(grant => grant.taskId === taskId) || activated.economy!.retiredTaskIds.includes(taskId)) return activated;
  const next=claimRecovery(activated,at),economy=next.economy!;
  walletBefore+=recoveryLedgerBalance(next)-recoveryLedgerBalance(activated);
  const task = next.tasks.find(task => task.id === taskId);
  assertLocal(task?.status === "completed" && finite(walletBefore));
  const plan = economy.plans.find(plan => plan.taskId === taskId);
  const basis = rewardBasis(next, taskId, at);
  const streak = manualStreakLength(next, new Date(at));
  const rate = streakRate(streak);
  const components = pool(basis.work, basis.credit, plan?.estimateMinutes ?? null, plan?.continuity ?? false, rate, task.estimation?.origin==='pre-work'&&task.estimation.corrections.length===0, task.originalExpectedEffort ?? null,true,2);
  const date = behaviorDate(at);
  const granted = Math.min(components.calculated, Math.max(0, Math.min(COMPLETION_DAILY_CAP-completionDailyUsage(next,date),SPECIAL_DAILY_CAP-dailySpecialUsage(next,date))));
  const debtRepaid = Math.min(granted, Math.max(0, -walletBefore));
  const grant: RewardGrant = { policy:2, id: `reward:${taskId}`, taskId, title: task.title, at, date, ...basis,
    ...(next.economy?.recovery===undefined?{}:{recoveryOffsetBefore:recoveryWalletOffset(next)}),
    estimateMinutes: plan?.estimateMinutes ?? null, continuity: plan?.continuity ?? false, forfeitedAt: plan?.forfeitedAt ?? null, continuityReason: plan?.continuityReason ?? "unavailable",
    originalExpectedEffort: task.originalExpectedEffort ?? null, effortRate: 0,
    ...components, streak, streakRate: rate, capReduction: components.calculated - granted, granted,
    walletBefore, walletAfter: walletBefore + granted, debtRepaid, positiveAdded: granted - debtRepaid };
  return renewRecovery({ ...next, economy: { ...economy, grants: [...economy.grants, grant] } },at);
}

export function reconcileRewards(store: ProductivityStore, at: number): ProductivityStore {
  store=reconcileRecovery(store,at);
  const economy = store.economy;
  if (!economy) return store;
  const reversals = economy.grants.flatMap(grant => {
    const basis = rewardBasis(store, grant.taskId, grant.at);
    const entitlement = Math.min(grant.granted, pool(basis.work, basis.credit, grant.estimateMinutes, grant.continuity, grant.streakRate, grant.accuracy, grant.originalExpectedEffort ?? null,true,grant.policy??1).calculated);
    const previous = grant.granted + economy.reversals.filter(item => item.grantId === grant.id).reduce((sum, item) => sum + item.delta, 0);
    const delta = Math.min(0, entitlement - previous);
    return delta < -1e-10 ? [{ id: `${grant.id}:reversal:${economy.reversals.length}`, grantId: grant.id, at, date: grant.date,
      delta, ...basis, entitlement }] : [];
  });
  return { ...store, economy: { ...economy, reversals: [...economy.reversals, ...reversals] } };
}

export function validateEconomy(store: RewardStore & Partial<Pick<ProductivityStore, "segments">>): void {
  validateRecovery(store);
  validateAchievements(store);
  const economy = store.economy;
  if (economy === undefined) return;
  assertLocal(economy !== null && economy.version === 1 && finite(economy.migratedAt));
  assertLocal(Array.isArray(economy.plans) && Array.isArray(economy.retiredTaskIds) && Array.isArray(economy.grants) && Array.isArray(economy.reversals));
  assertLocal(economy.retiredTaskIds.every(id => typeof id === "string") && new Set(economy.retiredTaskIds).size === economy.retiredTaskIds.length);
  economy.plans.forEach(plan => assertLocal(typeof plan.taskId === "string" && finite(plan.startedAt) && plan.startedAt >= economy.migratedAt &&
    (plan.estimateMinutes === null || finite(plan.estimateMinutes) && plan.estimateMinutes >= 0) && typeof plan.continuity === "boolean" &&
    (plan.forfeitedAt === null || finite(plan.forfeitedAt)) && (plan.continuity ? plan.forfeitedAt === null : plan.forfeitedAt !== null) && ["eligible", "unavailable", "forfeited"].includes(plan.continuityReason)));
  assertLocal(new Set(economy.plans.map(plan => plan.taskId)).size === economy.plans.length);
  const earnings = [economy.open, ...(store.segments ?? []).map(segment => segment.earning)].filter(item => item != null) as Earning[];
  earnings.forEach(earning => assertLocal(earning.version === 1 && earning.source === "tracked" && typeof earning.sessionId === "string" &&
    (earning.taskId === null || typeof earning.taskId === "string") && finite(earning.start) && earning.start >= economy.migratedAt && finite(earning.fraction) && earning.fraction > 0));
  economy.grants.forEach(grant => {
    assertLocal(grant.recoveryOffsetBefore===undefined||finite(grant.recoveryOffsetBefore));
    assertLocal(typeof grant.id === "string" && typeof grant.taskId === "string" && typeof grant.title === "string" && finite(grant.at) && grant.date === behaviorDate(grant.at));
    assertLocal([grant.work, grant.credit, grant.completion, grant.accuracyBonus, grant.continuityBonus, grant.streak, grant.streakRate, grant.amplification,
      grant.calculated, grant.capReduction, grant.granted, grant.debtRepaid, grant.positiveAdded].every(value => finite(value) && value >= 0));
    assertLocal(grant.granted <= (grant.policy===2?COMPLETION_DAILY_CAP:SPECIAL_DAILY_CAP) && (grant.policy===undefined||grant.policy===2) && typeof grant.accuracy === "boolean" && typeof grant.continuity === "boolean" &&
      finite(grant.walletBefore) && finite(grant.walletAfter) && Math.abs(grant.walletAfter - grant.walletBefore - grant.granted) < 1e-8);
    assertLocal(grant.originalExpectedEffort === undefined || grant.originalExpectedEffort === null || Number.isInteger(grant.originalExpectedEffort) && grant.originalExpectedEffort >= 1 && grant.originalExpectedEffort <= 10);
    assertLocal(grant.effortRate === undefined || grant.effortRate === (grant.policy===2?0:effortRate(grant.originalExpectedEffort ?? null)));
    assertLocal(grant.effortBonus === undefined || finite(grant.effortBonus) && grant.effortBonus >= 0);
    assertLocal(grant.estimateMinutes === null || finite(grant.estimateMinutes) && grant.estimateMinutes >= 0);
    assertLocal((grant.forfeitedAt === null || finite(grant.forfeitedAt)) && ["eligible", "unavailable", "forfeited"].includes(grant.continuityReason));
  });
  assertLocal(new Set(economy.grants.map(grant => grant.taskId)).size === economy.grants.length);
  economy.reversals.forEach(item => assertLocal(typeof item.id === "string" && economy.grants.some(grant => grant.id === item.grantId && grant.date === item.date) &&
    finite(item.at) && finite(item.delta) && item.delta < 0 && [item.work, item.credit, item.entitlement].every(value => finite(value) && value >= 0)));
  assertLocal(new Set(economy.reversals.map(item => item.id)).size === economy.reversals.length);
  economy.grants.forEach(grant => assertLocal(grant.granted + economy.reversals.filter(item => item.grantId === grant.id).reduce((sum, item) => sum + item.delta, 0) >= -1e-8));
  [...new Set(economy.grants.map(grant => grant.date))].forEach(date => assertLocal(dailySpecialUsage(store, date) <= SPECIAL_DAILY_CAP + 1e-8));
}

export function assertRewardRestore(current: ProductivityStore, incoming: ProductivityStore): void {
  assertAchievementRestore(current,incoming);
  const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
  const contains = <T extends { id: string }>(before: T[], after: T[]) => before.every(row => after.some(item => item.id === row.id && same(item, row)));
  const preserved = current.economy === undefined ||
    contains(current.economy.grants, incoming.economy?.grants ?? []) &&
    contains(current.economy.reversals, incoming.economy?.reversals ?? []) &&
    current.economy.retiredTaskIds.every(id => incoming.economy?.retiredTaskIds.includes(id)) &&
    current.economy.plans.every(plan => incoming.economy?.plans.some(item => item.taskId === plan.taskId && same(item, plan))) &&
    contains(current.manualEntries ?? [], incoming.manualEntries ?? []) &&
    contains(current.sessionCorrections ?? [], incoming.sessionCorrections ?? []) &&
    current.segments.every(segment => incoming.segments.some(item => same(item, segment))) &&
    contains((current.sessionHistory ?? []).map(row => ({ ...row, id: String(row.id) })), (incoming.sessionHistory ?? []).map(row => ({ ...row, id: String(row.id) })));
  assertLocal(current.tasks.every(task => task.originalExpectedEffort === undefined || incoming.tasks.every(item => item.id !== task.id || item.originalExpectedEffort === task.originalExpectedEffort)));
  const recovery=current.economy?.recovery,restored=incoming.economy?.recovery;
  assertLocal(recovery===undefined||restored!==undefined&&contains(recovery.claims,restored.claims)&&contains(recovery.reversals,restored.reversals)&&restored.observedAt>=recovery.observedAt&&
    (restored.observedAt!==recovery.observedAt||same(restored.checkpoint,recovery.checkpoint)));
  assertLocal(preserved);
}

export interface RewardPreview { work: number; credit: number; originalExpectedEffort: number; currentExpectedEffort: number; completionEligible: boolean; accuracy: boolean; continuity: boolean; streak: number; used: number; policy?:1|2 }
export function previewReward(input: RewardPreview) {
  assertLocal([input.work,input.credit,input.streak,input.used].every(value => finite(value) && value >= 0));
  assertLocal(Number.isInteger(input.streak)); effortRate(input.originalExpectedEffort); effortRate(input.currentExpectedEffort);
  const parts = pool(input.work,input.credit,input.accuracy ? input.work : null,input.continuity,streakRate(input.streak),input.accuracy,input.originalExpectedEffort,input.completionEligible,input.policy??2);
  const granted = Math.min(parts.calculated,Math.max(0,(input.policy===1?SPECIAL_DAILY_CAP:COMPLETION_DAILY_CAP)-input.used));
  return { credit: input.credit, ...parts, granted, capReduction: parts.calculated-granted };
}
