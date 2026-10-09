import { isTauri } from "@tauri-apps/api/core";
import type { TimerState } from "../../shared/types.ts";
import { coldTurkeyDevControl } from "./cold-turkey-adapter.ts";
import { beginWalletSandbox, devWalletBuild, endWalletSandbox } from "./accounting-storage.ts";
import { assertLocal } from "./local-records.ts";
import { initialTimerState } from "./local-startup.ts";
import { manualWalletBalance } from "./manual-accounting.ts";
import { loadProductivity, type ProductivityStore } from "./productivity.ts";

export interface DevWalletChange { state: TimerState; store: ProductivityStore }
export interface DevWalletAccess {
  readonly active: boolean;
  set: (seconds: number, state: TimerState, store: ProductivityStore) => DevWalletChange;
  restore: (state: TimerState) => DevWalletChange;
}
export const devWalletReady = (state: TimerState) => ["idle", "off_duty"].includes(state.mode);

export async function getDevWalletAccess(): Promise<DevWalletAccess | null> {
  if (!devWalletBuild() || !isTauri()) return null;
  const permission = await coldTurkeyDevControl();
  if (!permission.dev || !permission.canEnableReal) return null;
  let previous: TimerState | null = null;
  const requireReady = (state: TimerState) => assertLocal(devWalletBuild() && permission.canEnableReal && devWalletReady(state));
  return {
    get active() { return previous !== null; },
    set(seconds, state, store) {
      requireReady(state);
      assertLocal(Number.isSafeInteger(seconds));
      previous ??= structuredClone(state);
      beginWalletSandbox();
      return { state: { ...initialTimerState(), breakFraction: state.breakFraction,
        ...(state.breakDebtGraceSeconds === undefined ? {} : { breakDebtGraceSeconds: state.breakDebtGraceSeconds }),
        savedBreakMinutes: seconds / 60 - manualWalletBalance(store, 0) }, store: loadProductivity() };
    },
    restore(state) {
      requireReady(state);
      assertLocal(previous !== null);
      endWalletSandbox();
      const restored = { state: previous, store: loadProductivity() };
      previous = null;
      return restored;
    },
  };
}
