import { canResetWallet } from "./timer-policy.ts";
import type { ProductivityStore } from "./productivity.ts";
import { assertLocal } from "./local-records.ts";
import { behaviorDate } from "./behavior-days.ts";
import { rewardBalance } from "./rewards.ts";
import {recoveryLedgerBalance} from "./debt-recovery.ts";
import { correctedBreak,refundedBreak,validateWorkCorrection,type WorkCorrection } from "./work-correction-data.ts";
import { validateTimer } from "./accounting-validation.ts";

// Manual quantities live only in this ledger; they never become timed segments or Behavior events.
export type ManualData = { date: string; note: string } & (
  | { kind: "work"; minutes: number; ratio: number; taskId: string | null; taskTitle: string | null; correction?:WorkCorrection }
  | { kind: "break"; minutes: number }
  | { kind: "wallet_adjustment"; delta: number;correctionFor?:string;breakRun?:number }
  | { kind: "wallet_reset"; balanceBefore: number }
);
export type ManualEntry = ManualData & {
  id: string;
  source: "manual";
  version: 1;
  createdAt: string;
  updatedAt: string;
  revision: number;
  operationIds: string[];
  deleted: boolean;
  walletBoundary?: { nativeBalance: number; rewardBalance?: number; expiredCredit?: number;recoveryBalance?:number };
};
// Reset Session clears a ledger prefix without deleting the historical quantities in it.
export interface ManualWalletClear { through: number; balance: number; rewardBalance?: number; expiredCredit?: number;recoveryBalance?:number }
export type ManualCommand = { id: string; entryId: string } & (
  | { action: "add"; data: ManualData }
  | { action: "edit"; revision: number; data: ManualData }
  | { action: "delete"; revision: number }
);

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export const expiredWalletCredit = (store: Pick<ProductivityStore,"walletReset">) => (store.walletReset?.events ?? []).reduce((sum,event)=>sum+event.expired,0);
const positive = (value: unknown): value is number => finite(value) && value > 0;
const text = (value: unknown): value is string => typeof value === "string";
const identity = (value: unknown): value is string => text(value) && value.length > 0;
const stamp = (value: unknown): value is string => text(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const fields = {
  work: ["minutes", "ratio", "taskId", "taskTitle", "correction"], break: ["minutes"],
  wallet_adjustment: ["delta","correctionFor","breakRun"], wallet_reset: ["balanceBefore"],
} as const;
const metadata = ["id", "source", "version", "createdAt", "updatedAt", "revision", "operationIds", "deleted", "walletBoundary"];

export function validateManualData(value: unknown, entry = false): asserts value is ManualData {
  assertLocal(value !== null && typeof value === "object" && !Array.isArray(value));
  const data = value as ManualData;
  assertLocal(Object.hasOwn(fields, data.kind));
  const allowed = ["kind", "date", "note", ...fields[data.kind], ...(entry ? metadata : [])];
  assertLocal(Object.keys(data).every(key => allowed.includes(key)));
  assertLocal(text(data.date) && /^\d{4}-\d{2}-\d{2}$/.test(data.date));
  const calendar = new Date(`${data.date}T12:00:00`).getTime();
  assertLocal(Number.isFinite(calendar) && behaviorDate(calendar) === data.date && text(data.note));
  const checks: Record<ManualData["kind"], () => boolean> = {
    work: () => {
      const work = data as Extract<ManualData, { kind: "work" }>;
      return positive(work.minutes) && positive(work.ratio) && finite(work.minutes / work.ratio) &&
        (work.taskId === null && work.taskTitle === null || identity(work.taskId) && text(work.taskTitle));
    },
    break: () => positive((data as Extract<ManualData, { kind: "break" }>).minutes),
    wallet_adjustment: () => {const adjustment=data as Extract<ManualData,{kind:"wallet_adjustment"}>;return finite(adjustment.delta)&&(adjustment.correctionFor===undefined&&adjustment.breakRun===undefined||identity(adjustment.correctionFor)&&finite(adjustment.breakRun));},
    wallet_reset: () => finite((data as Extract<ManualData, { kind: "wallet_reset" }>).balanceBefore),
  };
  assertLocal(checks[data.kind]());
  data.kind==="work"&&data.correction!==undefined&&validateWorkCorrection(data.correction,data.minutes);
  data.kind==="work"&&data.correction?.breakBefore!==undefined&&(validateTimer(data.correction.breakBefore),assertLocal(data.correction.breakBefore.mode==="breaking"));
}

export function validateManualEntries(value: unknown): asserts value is ManualEntry[] {
  assertLocal(Array.isArray(value));
  value.forEach(item => {
    validateManualData(item, true);
    const entry = item as ManualEntry;
    assertLocal(identity(entry.id) && entry.source === "manual" && entry.version === 1);
    assertLocal(stamp(entry.createdAt) && stamp(entry.updatedAt) && entry.updatedAt >= entry.createdAt);
    assertLocal(entry.kind!=="work"||entry.correction===undefined||entry.correction.slices.every(slice=>slice.end<=Date.parse(entry.createdAt)));
    assertLocal(Number.isSafeInteger(entry.revision) && entry.revision >= 0 && typeof entry.deleted === "boolean");
    assertLocal(!entry.deleted || entry.revision > 0);
    assertLocal(Array.isArray(entry.operationIds) && entry.operationIds.every(identity) && entry.operationIds.length === entry.revision + 1);
    const boundary = entry.walletBoundary;
    assertLocal(boundary === undefined || entry.kind === "wallet_reset" && boundary !== null && typeof boundary === "object" &&
      !Array.isArray(boundary) && Object.keys(boundary).every(key => ["nativeBalance", "rewardBalance", "expiredCredit","recoveryBalance"].includes(key)) && finite(boundary.nativeBalance) && (boundary.recoveryBalance===undefined||finite(boundary.recoveryBalance)) && (boundary.rewardBalance === undefined || finite(boundary.rewardBalance)) && (boundary.expiredCredit === undefined || finite(boundary.expiredCredit) && boundary.expiredCredit >= 0));
  });
  assertLocal(new Set(value.map(entry => entry.id)).size === value.length);
  const ranges=value.filter(entry=>!entry.deleted&&entry.kind==="work").flatMap(entry=>entry.kind==="work"?entry.correction?.slices??[]:[]).sort((a,b)=>a.start-b.start);
  assertLocal(ranges.every((slice,i)=>i===0||slice.start>=ranges[i-1].end));
  const operations = value.flatMap(entry => entry.operationIds);
  assertLocal(new Set(operations).size === operations.length);
  assertLocal(Object.values(manualTotals({ manualEntries: value })).every(finite));
  assertLocal(finite(value.filter(entry => !entry.deleted).reduce((sum, entry) => sum + manualWalletDelta(entry), 0)));
}

export function validateManualStore(store: Pick<ProductivityStore, "manualEntries" | "manualWalletCleared" | "economy" | "walletReset">): void {
  validateManualEntries(store.manualEntries === undefined ? [] : store.manualEntries);
  const clear = store.manualWalletCleared;
  assertLocal(clear === undefined || clear !== null && typeof clear === "object" && !Array.isArray(clear) &&
    Object.keys(clear).every(key => ["through", "balance", "rewardBalance", "expiredCredit","recoveryBalance"].includes(key)) && finite(clear.balance) && (clear.recoveryBalance===undefined||finite(clear.recoveryBalance)) && (clear.rewardBalance === undefined || finite(clear.rewardBalance)) && (clear.expiredCredit === undefined || finite(clear.expiredCredit) && clear.expiredCredit >= 0) &&
    Number.isSafeInteger(clear.through) && clear.through >= 0 && clear.through <= (store.manualEntries ?? []).length);
  assertLocal(finite(manualWalletOffset(store)));
}

export function manualWalletDelta(data: ManualData): number {
  const deltas: Record<ManualData["kind"], () => number> = {
    work: () => { const work = data as Extract<ManualData, { kind: "work" }>; return work.minutes / work.ratio+refundedBreak(work.correction); },
    break: () => -(data as Extract<ManualData, { kind: "break" }>).minutes,
    wallet_adjustment: () => (data as Extract<ManualData, { kind: "wallet_adjustment" }>).delta,
    wallet_reset: () => -(data as Extract<ManualData, { kind: "wallet_reset" }>).balanceBefore,
  };
  return deltas[data.kind]();
}

export function manualWalletOffset(store: Pick<ProductivityStore, "manualEntries" | "manualWalletCleared" | "economy" | "walletReset">): number {
  return manualWalletBalance(store, 0);
}

// Legacy resets have only the total cleared balance. Infer their native anchor from
// the unedited ledger, then freeze it before any correction changes those inputs.
function anchoredEntries(store: Pick<ProductivityStore, "manualEntries" | "manualWalletCleared" | "economy" | "walletReset">): ManualEntry[] {
  const through = store.manualWalletCleared?.through ?? 0;
  return (store.manualEntries ?? []).reduce<{ entries: ManualEntry[]; offset: number }>((state, entry, index) => {
    const before = index === through ? 0 : state.offset;
    const reset = entry.kind === "wallet_reset" && !entry.deleted;
    const anchored = reset ? { ...entry, walletBoundary: entry.walletBoundary ?? { nativeBalance: entry.balanceBefore - before } } : entry;
    const offset = reset ? -anchored.walletBoundary!.nativeBalance : before + (entry.deleted ? 0 : manualWalletDelta(entry));
    state.entries.push(anchored);
    return { entries: state.entries, offset };
  }, { entries: [], offset: 0 }).entries;
}

export function walletLedgerBoundary(store: Pick<ProductivityStore, "manualEntries" | "manualWalletCleared" | "economy" | "walletReset">) {
  const entries = anchoredEntries(store);
  const through = store.manualWalletCleared?.through ?? 0;
  const boundary = entries.reduce((latest, entry, index) => index >= through && !entry.deleted && entry.kind === "wallet_reset"
    ? { through: index + 1, nativeBalance: entry.walletBoundary!.nativeBalance, rewardBalance: entry.walletBoundary!.rewardBalance ?? 0, expiredCredit: entry.walletBoundary!.expiredCredit ?? 0,recoveryBalance:entry.walletBoundary!.recoveryBalance??0 } : latest, { through, nativeBalance: 0, rewardBalance: store.manualWalletCleared?.rewardBalance ?? 0, expiredCredit: store.manualWalletCleared?.expiredCredit ?? 0,recoveryBalance:store.manualWalletCleared?.recoveryBalance??0 });
  return {...boundary,entries};
}
export function manualWalletBalance(store: Pick<ProductivityStore, "manualEntries" | "manualWalletCleared" | "economy" | "walletReset">, nativeBalance: number): number {
  const boundary=walletLedgerBoundary(store),entries=boundary.entries;
  const sum = (balance: number, entry: ManualEntry) => balance + (entry.deleted ? 0 : manualWalletDelta(entry));
  return entries.slice(boundary.through).reduce(sum, nativeBalance - boundary.nativeBalance) + rewardBalance(store) - boundary.rewardBalance - expiredWalletCredit(store) + boundary.expiredCredit;
}

export function clearManualWallet(store: ProductivityStore): ProductivityStore {
  const entries = store.manualEntries ?? [];
  const balance = entries.reduce((sum, entry) => sum + (entry.deleted ? 0 : manualWalletDelta(entry)), 0);
  return { ...store, manualWalletCleared: { through: entries.length, balance, rewardBalance: rewardBalance(store), ...(store.walletReset === undefined ? {} : { expiredCredit: expiredWalletCredit(store) }),...(store.economy?.recovery===undefined?{}:{recoveryBalance:recoveryLedgerBalance(store)}) } };
}

export function manualWork(store: Pick<ProductivityStore, "manualEntries">, from: string | null = null, to: string | null = null) {
  return (store.manualEntries ?? []).filter((entry): entry is ManualEntry & Extract<ManualData, { kind: "work" }> =>
    !entry.deleted && entry.kind === "work" && (from === null || entry.date >= from) && (to === null || entry.date <= to));
}

export function manualTotals(store: Pick<ProductivityStore, "manualEntries">, from: string | null = null, to: string | null = null) {
  const entries = (store.manualEntries ?? []).filter(entry => !entry.deleted && (from === null || entry.date >= from) && (to === null || entry.date <= to));
  const work = manualWork(store, from, to);
  return {
    focusMinutes: work.reduce((sum, entry) => sum + entry.minutes, 0),
    earnedBreakMinutes: work.reduce((sum, entry) => sum + entry.minutes / entry.ratio, 0),
    breakMinutes: entries.filter((entry): entry is ManualEntry & Extract<ManualData, { kind: "break" }> => entry.kind === "break").reduce((sum, entry) => sum + entry.minutes, 0)-work.reduce((sum,entry)=>sum+correctedBreak(entry.correction),0),
  };
}

export const workCorrectionEntries=(store:Pick<ProductivityStore,"manualEntries">)=>manualWork(store).filter(entry=>entry.correction!==undefined);
export const reclassifiedSlices=(store:Pick<ProductivityStore,"manualEntries">)=>workCorrectionEntries(store).filter(entry=>entry.correction!.treatment==="reclassify").flatMap(entry=>entry.correction!.slices);
export function manualSessionTotals(store:Pick<ProductivityStore,"manualEntries">,startedAt:number|null) {
 const entries=workCorrectionEntries(store).filter(entry=>startedAt!==null&&entry.correction!.sessionStartedAt===startedAt);
 return {work:entries.reduce((sum,entry)=>sum+entry.minutes,0),rest:-entries.reduce((sum,entry)=>sum+correctedBreak(entry.correction),0)};
}

export function applyManualCommand(store: ProductivityStore, command: ManualCommand, at = Date.now(), nativeBalance?: number): ProductivityStore {
  assertLocal(identity(command.id) && identity(command.entryId) && finite(at));
  validateManualStore(store);
  assertLocal(nativeBalance === undefined || finite(nativeBalance));
  if (command.action !== "delete" && command.data.kind === "wallet_reset" && !canResetWallet(at)) return store;
  const existing = store.manualEntries?.find(entry => entry.id === command.entryId);
  if (existing?.operationIds.includes(command.id)) return store;
  if (command.action === "delete" && existing?.deleted) return store;
  const entries = anchoredEntries(store);
  const timestamp = new Date(at).toISOString();
  const updates: Record<ManualCommand["action"], () => ManualEntry> = {
    add: () => {
      assertLocal(existing === undefined && command.action === "add");
      validateManualData(command.data);
      return { ...command.data, id: command.entryId, source: "manual", version: 1, createdAt: timestamp, updatedAt: timestamp, revision: 0, operationIds: [command.id], deleted: false };
    },
    edit: () => {
      assertLocal(command.action === "edit" && existing && !existing.deleted && existing.revision === command.revision && existing.kind === command.data.kind);
      validateManualData(command.data);
      return { ...command.data, id: existing.id, source: existing.source, version: existing.version, createdAt: existing.createdAt,
        updatedAt: timestamp, revision: existing.revision + 1, operationIds: [...existing.operationIds, command.id], deleted: false };
    },
    delete: () => {
      assertLocal(command.action === "delete" && existing && existing.revision === command.revision);
      return { ...existing, updatedAt: timestamp, revision: existing.revision + 1, operationIds: [...existing.operationIds, command.id], deleted: true };
    },
  };
  assertLocal(Object.hasOwn(updates, command.action));
  const updated = updates[command.action]();
  const next = updated.kind === "wallet_reset" && command.action !== "delete"
    ? { ...updated, walletBoundary: { nativeBalance: nativeBalance ?? updated.balanceBefore - manualWalletOffset(store), rewardBalance: rewardBalance(store), ...(store.walletReset === undefined ? {} : { expiredCredit: expiredWalletCredit(store) }),...(store.economy?.recovery===undefined?{}:{recoveryBalance:recoveryLedgerBalance(store)}) } } : updated;
  assertLocal(next.kind !== "work" || next.taskId === null || next.taskId === (existing?.kind === "work" ? existing.taskId : null) || store.tasks.some(task => task.id === next.taskId));
  const result = { ...store, manualEntries: existing ? entries.map(entry => entry.id === next.id ? next : entry) : [...entries, next] };
  validateManualStore(result);
  return result;
}
