import { assertLocal } from "./local-records.ts";
import { getPreferences, setPreferences } from "./settings-api.ts";
import { DEFAULT_BREAK_GRACE_SECONDS } from "./timer-policy.ts";

export function graceSeconds(preferences: Record<string, string>): number {
  const raw = preferences.break_debt_grace_seconds ?? String(DEFAULT_BREAK_GRACE_SECONDS);
  assertLocal(/^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)));
  return Number(raw);
}
export const loadGraceSeconds = async () => graceSeconds(await getPreferences());
export async function saveGraceSeconds(seconds: number): Promise<void> {
  const value = { break_debt_grace_seconds: String(seconds) };
  graceSeconds(value);
  await setPreferences({ ...await getPreferences(), ...value });
}
