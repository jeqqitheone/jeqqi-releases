import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_COLD_TURKEY, deriveColdTurkeyDecision } from "../src/frontend/utils/cold-turkey-policy.ts";

const settings = { ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Block", unrestrictedWeekends: false };
test.each([
  ["working", 0, "BLOCK", "Work"], ["breaking", 8, "ALLOW", "Positive Break Wallet"],
  ["breaking", 0, "BLOCK", "Break Wallet depleted"], ["breaking", -8, "BLOCK", "Break Wallet depleted"],
  ["paused", 8, "BLOCK", "Away"], ["tracking_paused", 8, "BLOCK", "Paused"],
  ["off_duty", -8, "ALLOW", "Off Duty"], ["idle", 0, "ALLOW", "Off Duty"],
] as const)("%s wallet %s derives %s and reason %s together", (mode, breakBalance, policy, reason) => {
  expect(deriveColdTurkeyDecision({ settings, mode, breakBalance, localDate: new Date(2026, 9, 5) })).toEqual({ policy, reason });
});
test("Saturday Work reason explains weekend precedence without changing semantics", () => {
  const input = { settings: { ...settings, unrestrictedWeekends: true }, mode: "working" as const, breakBalance: 0, localDate: new Date(2026, 9, 3) };
  expect(deriveColdTurkeyDecision(input)).toEqual({ policy: "ALLOW", reason: "Weekend unrestricted" });
  expect(deriveColdTurkeyDecision({ ...input, settings })).toEqual({ policy: "BLOCK", reason: "Work" });
  expect(deriveColdTurkeyDecision({ ...input, settings: DEFAULT_COLD_TURKEY })).toEqual({ policy: "DISABLED", reason: "Integration disabled" });
});
test("preference overrides retain honest reasons", () => {
  expect(deriveColdTurkeyDecision({ settings: { ...settings, allowPositiveBreak: false }, mode: "breaking", breakBalance: 8, localDate: new Date(2026, 9, 5) }))
    .toEqual({ policy: "BLOCK", reason: "Break allowance disabled" });
  for (const [mode, flag, reason] of [["paused", "blockAway", "Away"], ["tracking_paused", "blockPause", "Paused"]] as const) {
    expect(deriveColdTurkeyDecision({ settings: { ...settings, [flag]: false }, mode, breakBalance: 0, localDate: new Date(2026, 9, 5) })).toEqual({ policy: "ALLOW", reason });
  }
});
test("active integration UI rejects known Latin and uses exact requested English mode labels", () => {
  const ui = readFileSync(new URL("../src/frontend/components/LegacyColdTurkeySection.tsx", import.meta.url), "utf8");
  for (const latin of ["mandata vera", "Modus fictus", "Porro", "Retro", "Simulatum", "processus feliciter", "Nomen clausurae", "Responsum mandati", "Exitus processus", "Clausuram continuam", "Nomen exactum"]) expect(ui).not.toContain(latin);
  for (const english of ["Allow real Cold Turkey control for this Dev session", "Dev mode: Cold Turkey commands are simulated.", "Dev mode: REAL Cold Turkey control is enabled for this session.", "Continue", "Simulated", "Stop succeeded", "Allowed", "Reason:"]) expect(ui).toContain(english);
});
