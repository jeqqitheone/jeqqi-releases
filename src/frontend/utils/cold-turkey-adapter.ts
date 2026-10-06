import { invoke, isTauri } from "@tauri-apps/api/core";
import { validBlockName } from "./cold-turkey-policy.ts";
import type { ColdTurkeyAdapter } from "./cold-turkey-sync.ts";

export interface ColdTurkeyInfo { executable: string | null; uiRunning: boolean; dev: boolean; error: string | null }
export interface ColdTurkeyDevControl { dev: boolean; realEnabled: boolean; canEnableReal: boolean; runtimeId: string }
export const MOCK_DEV_CONTROL: ColdTurkeyDevControl = { dev: true, realEnabled: false, canEnableReal: false, runtimeId: `preview:${crypto.randomUUID()}` };
export const coldTurkeyDevControl = (enabled: boolean | null = null): Promise<ColdTurkeyDevControl> => isTauri()
  ? invoke("cold_turkey_dev_control", { enabled }) : Promise.resolve(MOCK_DEV_CONTROL);
export const coldTurkeyInfo = (): Promise<ColdTurkeyInfo> => isTauri() ? invoke("cold_turkey_info")
  : Promise.resolve({ executable: null, uiRunning: false, dev: true, error: null });

// Native also enforces the Dev gate; browser preview can only simulate command receipts.
export const coldTurkeyAdapter = (): ColdTurkeyAdapter => async (blockName, action) => {
  const dispatch = { blockName, action, args: null };
  if (!validBlockName(blockName)) return { success: false, exitCode: null, error: "invalid_name", mock: !isTauri(), dispatch };
  return isTauri() ? invoke("cold_turkey_request", { blockName, action })
    : { success: true, exitCode: null, error: null, mock: true, dispatch };
};
