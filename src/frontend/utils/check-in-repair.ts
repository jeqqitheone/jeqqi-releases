import { assertLocal } from "./local-records.ts";
import { localDateKey } from "./calendar.ts";
import { logCheckIn, manualStreakLength, type ProductivityStore } from "./productivity.ts";

export interface CheckInRepair { version: 1; date: string; appliedAt: number; source: "owner-local-backup-repair" }

export function validateCheckInRepair(store: Pick<ProductivityStore,"checkInRepair"|"checkInDates">): void {
  const repair = store.checkInRepair;
  assertLocal(repair === undefined || repair !== null && typeof repair === "object" && repair.version === 1 &&
    typeof repair.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(repair.date) && localDateKey(new Date(`${repair.date}T12:00:00`)) === repair.date &&
    Number.isFinite(repair.appliedAt) && repair.source === "owner-local-backup-repair" &&
    Array.isArray(store.checkInDates) && store.checkInDates.includes(repair.date));
}

// Explicit recovery only: no application startup or public UI invokes this operation.
export function repairCheckIn(store: ProductivityStore, date: string, at: number): ProductivityStore {
  validateCheckInRepair(store);
  const missing = new Date(`${date}T12:00:00`), prior = new Date(missing);
  prior.setDate(prior.getDate()-1);
  assertLocal(localDateKey(missing) === date && Number.isFinite(at));
  assertLocal(store.checkInRepair === undefined || store.checkInRepair.date === date);
  assertLocal(store.checkInRepair !== undefined || !store.checkInDates.includes(date) && manualStreakLength(store,prior) === 13);
  return store.checkInRepair ? store : {
    ...logCheckIn(store,missing,"migration-repair",at),
    checkInRepair: { version:1,date,appliedAt:at,source:"owner-local-backup-repair" },
  };
}
