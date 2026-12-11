import {assertEstimateTransition} from './task-estimates.ts';
import {mergeAchievements} from './achievements.ts';
import { accountingStorage } from "./accounting-storage.ts";
import { migrateTaskEffort } from "./task-effort.ts";
import type { TimerState } from "../../shared/types.ts";
import type { ProductivityStore } from "./productivity.ts";
import { assertLocal, mergeLocalRecords, readProductivityData, STORAGE_KEY } from "./local-records.ts";
import { validateProductivity, validateTimer } from "./accounting-validation.ts";

const JOURNAL = "jeqqi.accountingTransaction";
function apply(productivity: unknown, state: unknown): void {
  validateProductivity(productivity);
  validateTimer(state);
  accountingStorage().setItem(STORAGE_KEY, JSON.stringify(migrateTaskEffort(productivity as unknown as ProductivityStore)));
  accountingStorage().setItem("jeqqi.timerState", JSON.stringify(state));
  accountingStorage().removeItem(JOURNAL);
}
export function recoverAccounting(): void {
  const raw = accountingStorage().getItem(JOURNAL);
  if (raw === null) return;
  const entry = JSON.parse(raw);
  assertLocal(entry !== null && typeof entry === "object" && entry.version === 1);
  apply(entry.productivity, entry.state);
}
export function persistAccounting(store: ProductivityStore, state: TimerState): void {
  const prior = readProductivityData();
  const productivity = migrateTaskEffort({ ...prior, ...store, achievements:mergeAchievements(store.achievements,prior.achievements as ProductivityStore['achievements']), ...mergeLocalRecords(store as unknown as Record<string, unknown>, prior) });
  assertEstimateTransition({tasks:prior.tasks??[]} as ProductivityStore,productivity);
  validateProductivity(productivity);
  validateTimer(state);
  accountingStorage().setItem(JOURNAL, JSON.stringify({ version: 1, productivity, state }));
  apply(productivity, state);
}
