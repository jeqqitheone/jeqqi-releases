import assert from "node:assert/strict";
import type { ProductivityStore } from "../src/frontend/utils/productivity.ts";
import type { TimerState } from "../src/shared/types.ts";
import { applyWalletReset, validateWalletReset } from "../src/frontend/utils/wallet-reset.ts";
import { manualWalletBalance } from "../src/frontend/utils/manual-accounting.ts";
import { breakBalanceAt } from "../src/frontend/utils/behavior-session.ts";
import { projectRecovery } from "../src/frontend/utils/debt-recovery.ts";

// This is a read-only installation gate, not a replacement reset policy or scheduler.
export function installationWallet(store: ProductivityStore, state: TimerState, at: number, reserveMilliseconds = 15 * 60000) {
  validateWalletReset(store);
  assert(Number.isFinite(at) && Number.isFinite(reserveMilliseconds) && reserveMilliseconds > 0);
  const walletMinutes = manualWalletBalance(projectRecovery(store, state, at), breakBalanceAt(state, at));
  const boundary = store.walletReset?.nextReset ?? null;
  const boundaryAt = boundary === null ? null : +new Date(boundary);
  const projected = boundaryAt === null ? null : applyWalletReset(store, state, Math.max(at, boundaryAt));
  return {
    checkedAt: at, reserveMilliseconds, mode: state.mode, walletMinutes,
    debtMinutes: Math.max(0, -walletMinutes), nextBoundary: boundary,
    lastBoundary: store.walletReset?.lastBoundary ?? null,
    expirationCount: store.walletReset?.events.length ?? 0,
    safe: boundaryAt === null || boundaryAt > at + reserveMilliseconds,
    projectedExpiration: projected?.store.walletReset?.events.slice(store.walletReset?.events.length ?? 0) ?? [],
    projectionAssumesNoFurtherActivity: true,
  };
}

export function assertInstallationWallet(store: ProductivityStore, state: TimerState, at: number, reserveMilliseconds?: number) {
  const result = installationWallet(store, state, at, reserveMilliseconds);
  assert(result.safe, `Installation deferred: scheduled wallet reset is due or within the reserved installation window. ${JSON.stringify(result)}`);
  assert.deepEqual(applyWalletReset(store, state, at), { store, state }, "Installation must not discover an unprocessed wallet reset");
  return result;
}

export function assertWalletPreserved(before: ProductivityStore, after: ProductivityStore) {
  assert.deepEqual(after.walletReset, before.walletReset, "Reset policy, cursor and immutable expiration records changed during installation");
  for (const key of ["manualEntries", "manualWalletCleared", "sessionCorrections", "economy", "segments", "sessionHistory", "timerEvents"] as const) {
    assert.deepEqual(after[key], before[key], `Protected accounting field changed during installation: ${key}`);
  }
}
