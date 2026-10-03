import { expect, test, vi } from "vitest";
import { coldTurkeySettings, DEFAULT_COLD_TURKEY, deriveColdTurkeyPolicy, deriveColdTurkeyDecision, validBlockName, saveColdTurkeySettings } from "../src/frontend/utils/cold-turkey-policy.ts";
import { ColdTurkeySync, type ColdTurkeyAdapter } from "../src/frontend/utils/cold-turkey-sync.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { timer, productivity } from "./fixtures.ts";

const decision = (policy: "BLOCK" | "ALLOW" | "DISABLED") => ({ policy, reason: "Work" as const });
const configured = { ...DEFAULT_COLD_TURKEY, enabled: true, blockName: "Qual Dedicated Block" };
const weekday = new Date(2026, 9, 2, 12);
const policy = (mode = "working", balance = 0, prefs = configured, date = weekday) => deriveColdTurkeyPolicy({
  settings: prefs, mode: mode as ReturnType<typeof timer>["mode"], breakBalance: balance, localDate: date,
});

test.each([
  ["working", 0, "BLOCK"], ["paused", 0, "BLOCK"], ["tracking_paused", 8, "BLOCK"],
  ["breaking", 8, "ALLOW"], ["breaking", 0, "BLOCK"], ["breaking", -1, "BLOCK"],
  ["off_duty", -8, "ALLOW"], ["idle", 0, "ALLOW"],
])("%s with wallet %s derives %s", (mode, balance, expected) => expect(policy(mode, balance)).toBe(expected));

test("disabled stays disabled even on weekends", () => {
  expect(policy("working", 1, DEFAULT_COLD_TURKEY, new Date(2026, 9, 3))).toBe("DISABLED");
});
test.each(["allowPositiveBreak", "blockAway", "blockPause", "allowOffDuty", "unrestrictedWeekends"] as const)("%s has deterministic override semantics", key => {
  const modes = { allowPositiveBreak: "breaking", blockAway: "paused", blockPause: "tracking_paused", allowOffDuty: "off_duty", unrestrictedWeekends: "working" };
  const date = key === "unrestrictedWeekends" ? new Date(2026, 9, 3) : weekday;
  const before = policy(modes[key], 8, configured, date);
  expect(policy(modes[key], 8, { ...configured, [key]: !configured[key] }, date)).not.toBe(before);
});
test("local Friday/Saturday and Sunday/Monday boundaries change Work policy", () => {
  expect([new Date(2026, 9, 2, 23, 59), new Date(2026, 9, 3), new Date(2026, 9, 4, 23, 59), new Date(2026, 9, 5)].map(date => policy("working", 0, configured, date)))
    .toEqual(["BLOCK", "ALLOW", "ALLOW", "BLOCK"]);
});
test.each(["", " ", "-start", "x\n", "x\0", 'x"', "x\\", "x".repeat(121)])("invalid name %j is rejected", name => expect(validBlockName(name)).toBe(false));
test.each(["Qual Dedicated Block", "Block & calc.exe", "$(whoami)", "Distractio ē", "Task -lock 999"]) (
  "literal name %j is permitted as one non-shell argument", name => expect(validBlockName(name)).toBe(true),
);
test("prefs default OFF, persist only configuration, and preserve other preferences", async () => {
  localStorage.setItem("jeqqi.preferences", JSON.stringify({ other: "kept" }));
  expect(coldTurkeySettings({})).toEqual(DEFAULT_COLD_TURKEY);
  await saveColdTurkeySettings(configured);
  const stored = JSON.parse(localStorage.getItem("jeqqi.preferences")!);
  expect(stored.other).toBe("kept"); expect(coldTurkeySettings(stored)).toEqual(configured);
  expect(Object.keys(JSON.parse(stored.cold_turkey))).toEqual(Object.keys(DEFAULT_COLD_TURKEY));
});
test("malformed or content-bearing configuration fails validation", () => {
  for (const invalid of [{ ...configured, enabled: "true" }, { ...configured, blockName: "" }, { ...configured, websites: ["private.invalid"] }, { ...configured, realEnabled: true }, { ...configured, devOptIn: true }]) {
    expect(() => coldTurkeySettings({ cold_turkey: JSON.stringify(invalid) })).toThrow();
  }
});
test("backup round-trip includes only integration preferences; malformed restore is rejected before writes", async () => {
  localStorage.setItem("thirdtimer_productivity_v1", JSON.stringify(productivity()));
  await saveColdTurkeySettings(configured);
  const backup = createFullBackup(timer());
  localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  expect(coldTurkeySettings(JSON.parse(localStorage.getItem("jeqqi.preferences")!))).toEqual(configured);
  backup.localStorage["jeqqi.preferences"] = JSON.stringify({ cold_turkey: JSON.stringify({ ...configured, blockName: "-stop" }) });
  const before = localStorage.getItem("jeqqi.preferences");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(localStorage.getItem("jeqqi.preferences")).toBe(before);
});

function fixture() {
  const request = vi.fn<ColdTurkeyAdapter>(async () => ({ success: true, exitCode: 0, error: null, mock: true }));
  const sync = new ColdTurkeySync(request);
  return { request, sync };
}
test("first request runs once and identical desired state does not spam, including failure", async () => {
  const { request, sync } = fixture();
  request.mockRejectedValueOnce(new Error("Unavailable"));
  await sync.reconcile(configured, decision("BLOCK"));
  for (let i = 0; i < 60; i++) await sync.reconcile(configured, decision("BLOCK"));
  expect(request).toHaveBeenCalledTimes(1); expect(sync.status.result?.success).toBe(false);
  await sync.reconcile(configured, decision("BLOCK"), true);
  expect(request).toHaveBeenCalledTimes(2); expect(sync.status.result?.success).toBe(true);
  expect(sync.status).not.toHaveProperty("confirmed");
});
test("positive Break to zero issues exactly one start; Work/Break and Off Duty/Work target only selected name", async () => {
  const { request, sync } = fixture();
  for (const [mode, balance] of [["breaking", 8], ["breaking", 0], ["breaking", -1], ["working", 0], ["off_duty", 0], ["working", 0]] as const) {
    await sync.reconcile(configured, deriveColdTurkeyDecision({ settings: configured, mode, breakBalance: balance, localDate: weekday }));
  }
  expect(request.mock.calls).toEqual([
    [configured.blockName, "stop"], [configured.blockName, "start"], [configured.blockName, "stop"], [configured.blockName, "start"],
  ]);
});
test("startup and explicit resume reconcile despite identical policy; prefs changes reconcile once", async () => {
  const { request, sync } = fixture();
  await sync.reconcile(configured, decision("BLOCK")); await sync.reconcile(configured, decision("BLOCK"), true);
  await sync.reconcile({ ...configured, blockAway: false }, decision("BLOCK"));
  expect(request).toHaveBeenCalledTimes(3);
  const fresh = new ColdTurkeySync(request); await fresh.reconcile(configured, decision("BLOCK"));
  expect(request).toHaveBeenCalledTimes(4);
});
test("disabling stops a previously requested block once then sends no future commands", async () => {
  const { request, sync } = fixture();
  await sync.reconcile(configured, decision("BLOCK")); await sync.reconcile(DEFAULT_COLD_TURKEY, decision("DISABLED"));
  await sync.reconcile(DEFAULT_COLD_TURKEY, decision("DISABLED"), true);
  expect(request.mock.calls).toEqual([[configured.blockName, "start"], [configured.blockName, "stop"]]);
});
test("commands serialize across a slow request and newest desired state remains visible", async () => {
  const { request, sync } = fixture(); let release!: () => void;
  request.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ success: true, exitCode: 0, error: null, mock: true }); }));
  const first = sync.reconcile(configured, decision("BLOCK")); await Promise.resolve();
  const next = sync.reconcile(configured, decision("ALLOW")); expect(sync.status.desired).toBe("ALLOW");
  release(); await first; await next;
  expect(request.mock.calls).toEqual([[configured.blockName, "start"], [configured.blockName, "stop"]]);
  expect(sync.status.desired).toBe("ALLOW"); expect(sync.status.lastCommand).toBe("stop");
});

test("backup cannot restore a Dev permission embedded in Cold Turkey preferences", async () => {
  await saveColdTurkeySettings(configured);
  const backup = createFullBackup(timer());
  backup.localStorage["jeqqi.preferences"] = JSON.stringify({ cold_turkey: JSON.stringify({ ...configured, realEnabled: true }) });
  const before = localStorage.getItem("jeqqi.preferences");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(localStorage.getItem("jeqqi.preferences")).toBe(before);
});
