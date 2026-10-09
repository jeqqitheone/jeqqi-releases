import { isTauri } from "@tauri-apps/api/core";
import { devWalletBuild } from "./accounting-storage.ts";
import { coldTurkeyDevControl } from "./cold-turkey-adapter.ts";
import { assertLocal } from "./local-records.ts";
export async function getDevFeatureAccess(): Promise<(() => void) | null> {
  if (!devWalletBuild() || !isTauri()) return null;
  const permission = await coldTurkeyDevControl();
  if (!permission.dev || !permission.canEnableReal) return null;
  return () => assertLocal(devWalletBuild() && permission.dev && permission.canEnableReal);
}
