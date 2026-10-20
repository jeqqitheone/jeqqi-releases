import type { TimerState, VersionedTimerState } from "../../shared/types.ts";
import { accountingStorage } from "./accounting-storage.ts";

export interface SaveResult {
  success: boolean;
  version?: number;
  conflict?: boolean;
  currentState?: VersionedTimerState;
}

const STATE_KEY = "jeqqi.timerState";
const VERSION_KEY = "jeqqi.timerStateVersion";

/**
 * Load timer state from local storage.
 *
 * This replaces the old Val Town /api/state and /api/me/state backend calls.
 */
export async function loadState(): Promise<
  VersionedTimerState | TimerState | null
> {
  try {
    const stored = accountingStorage().getItem(STATE_KEY);

    if (!stored) {
      return null;
    }

    return JSON.parse(stored) as TimerState;
  } catch (error) {
    console.warn("Failed to load local timer state:", error);
    return null;
  }
}

/**
 * Save timer state locally.
 *
 * Version numbers are retained so existing code that expects SaveResult.version
 * can continue working, but there is no remote concurrency conflict in the
 * local desktop version.
 */
export async function saveState(
  state: TimerState,
  _options?: { expectedVersion?: number; forceVersion?: boolean },
): Promise<SaveResult> {
  try {
    const currentVersion = Number(
      accountingStorage().getItem(VERSION_KEY) ?? "0",
    );

    const nextVersion = currentVersion + 1;

    accountingStorage().setItem(
      STATE_KEY,
      JSON.stringify(state),
    );

    accountingStorage().setItem(
      VERSION_KEY,
      String(nextVersion),
    );

    return {
      success: true,
      version: nextVersion,
    };
  } catch (error) {
    console.warn("Failed to save local timer state:", error);

    return {
      success: false,
    };
  }
}

/**
 * Debounced save function to avoid unnecessary writes.
 */
let saveTimeout: number | null = null;

export function cancelPendingStateSave(): void {
  saveTimeout !== null && clearTimeout(saveTimeout);
  saveTimeout = null;
}

export function debouncedSaveState(
  state: TimerState,
  delay: number = 500,
): void {
  if (saveTimeout !== null) {
    clearTimeout(saveTimeout);
  }

  saveTimeout = window.setTimeout(() => {
    saveState(state);
    saveTimeout = null;
  }, delay);
}
