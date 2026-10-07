import { beforeEach, expect, test, vi } from "vitest";
import { applyManualCommand, clearManualWallet, manualTotals, manualWalletBalance, type ManualData } from "../src/frontend/utils/manual-accounting.ts";
import { actualFocusMinutes, loadProductivity, saveProductivity, type ProductivityStore } from "../src/frontend/utils/productivity.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { T0 as WEEKDAY_T0, TASK_ID, productivity, timer } from "./fixtures.ts";
// Reset accounting scenarios use an actual Saturday, without bypassing the calendar policy.
const T0 = WEEKDAY_T0 + 2 * 86400000;
beforeEach(() => vi.setSystemTime(T0));

const work = (minutes = 90): ManualData => ({ kind: "work", minutes, ratio: 3, taskId: TASK_ID, taskTitle: "Opus", date: "2026-10-01", note: "original note" });
const rest = (minutes = 45): ManualData => ({ kind: "break", minutes, date: "2026-10-01", note: "original break" });
const add = (store: ProductivityStore, data: ManualData, entryId = "entry") => applyManualCommand(store, { action: "add", id: `add:${entryId}`, entryId, data }, T0);
const reset = (store: ProductivityStore, native = 0, entryId = "reset") => add(store, { kind: "wallet_reset", date: "2026-10-01", note: "reset", balanceBefore: manualWalletBalance(store, native) }, entryId);
const edit = (store: ProductivityStore, data: ManualData, entryId = "entry") => applyManualCommand(store, { action: "edit", id: `edit:${entryId}`, entryId, revision: 0, data }, T0);
const remove = (store: ProductivityStore, entryId = "entry", revision = 0) => applyManualCommand(store, { action: "delete", id: `delete:${entryId}`, entryId, revision }, T0);

test("A/B: pre-reset Work edit/delete corrects Focus/task history without changing current wallet", () => {
  const original = add(productivity(), work()); const cleared = reset(original);
  expect(cleared.manualEntries?.[0]).toEqual(original.manualEntries?.[0]);
  const edited = edit(cleared, work(60));
  expect(manualTotals(edited).focusMinutes).toBe(60);
  expect(actualFocusMinutes(edited, TASK_ID)).toBe(67);
  expect(manualWalletBalance(edited, 0)).toBe(0);
  expect(edited.manualEntries?.[0]).toMatchObject({ minutes: 60, note: "original note" });
  const deleted = remove(cleared);
  expect(manualTotals(deleted).focusMinutes).toBe(0);
  expect(actualFocusMinutes(deleted, TASK_ID)).toBe(7);
  expect(manualWalletBalance(deleted, 0)).toBe(0);
  expect(manualWalletBalance(remove(edited, "entry", 1), 10)).toBe(10);
});

test("C/D: pre-reset Break edit/delete corrects historical Break without resurrecting wallet effects", () => {
  const cleared = reset(add(productivity(), rest()));
  const edited = edit(cleared, rest(30)); const deleted = remove(cleared);
  expect(manualTotals(edited).breakMinutes).toBe(30);
  expect(manualTotals(deleted).breakMinutes).toBe(0);
  expect(manualWalletBalance(edited, 0)).toBe(0);
  expect(manualWalletBalance(deleted, 0)).toBe(0);
});

test("E/F: post-reset Work edit/delete adjusts wallet normally, including backdated entries", () => {
  const cleared = reset(add(productivity(), work(), "old"));
  const later = add(cleared, { ...work(), date: "2026-09-01" });
  expect(manualWalletBalance(later, 0)).toBe(30);
  expect(manualWalletBalance(edit(later, work(60)), 0)).toBe(20);
  expect(manualWalletBalance(remove(later), 0)).toBe(0);
});

test("G: post-reset Break edit/delete applies net corrections normally", () => {
  const later = add(reset(add(productivity(), rest(), "old")), rest());
  expect(manualWalletBalance(later, 0)).toBe(-45);
  const edited = edit(later, rest(30));
  expect(manualWalletBalance(edited, 0)).toBe(-30);
  expect(manualWalletBalance(remove(edited, "entry", 1), 0)).toBe(0);
});

test("H: latest reset excludes every earlier entry; deleting an older reset cannot revive them", () => {
  let store = reset(add(productivity(), work()), 10);
  store = add(store, work(), "middle"); store = reset(store, 20, "latest");
  expect(manualWalletBalance(store, 20)).toBe(0);
  store = edit(store, work(60));
  expect(manualWalletBalance(store, 25)).toBe(5);
  store = remove(store, "middle");
  expect(manualWalletBalance(store, 25)).toBe(5);
  store = remove(store, "reset");
  expect(manualWalletBalance(store, 25)).toBe(5);
  expect(manualWalletBalance(add(store, work(), "new"), 25)).toBe(35);
});

test("I: Reset Session clear ignores pre-clear Work/Break corrections and keeps historical records", () => {
  const original = add(add(productivity(), work()), rest(), "break");
  const cleared = clearManualWallet(original);
  expect(cleared.manualEntries).toEqual(original.manualEntries);
  let changed = edit(cleared, work(60)); changed = edit(changed, rest(30), "break");
  expect(manualTotals(changed)).toMatchObject({ focusMinutes: 60, breakMinutes: 30 });
  expect(manualWalletBalance(changed, 0)).toBe(0);
  changed = remove(changed, "entry", 1); changed = remove(changed, "break", 1);
  expect(manualWalletBalance(changed, 10)).toBe(10);
  const later = add(changed, work(), "later");
  expect(manualWalletBalance(edit(later, work(60), "later"), 10)).toBe(30);
  expect(manualWalletBalance(remove(later, "later"), 10)).toBe(10);
});

test.each(["wallet reset", "Reset Session"])("J/K: %s boundary survives reload and backup/restore before pre-boundary edits", boundary => {
  const initial = add(add(productivity(), work()), rest(), "break");
  const cleared = boundary === "wallet reset" ? reset(initial, 12) : clearManualWallet(initial);
  const native = boundary === "wallet reset" ? 12 : 0;
  saveProductivity(cleared);
  expect(manualWalletBalance(edit(loadProductivity(), work(60)), native)).toBe(0);
  const backup = createFullBackup(timer({ savedBreakMinutes: native }));
  localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  const restored = loadProductivity();
  expect(restored.manualEntries).toEqual(cleared.manualEntries);
  expect(restored.manualWalletCleared).toEqual(cleared.manualWalletCleared);
  expect(manualWalletBalance(remove(restored), native)).toBe(0);
  expect(manualWalletBalance(edit(restored, rest(30), "break"), native)).toBe(0);
});

test("L: older backups without reset anchors load and freeze their inferred boundary before corrections", () => {
  const store = reset(add(productivity(), work()), 12);
  saveProductivity(store); const backup = createFullBackup(timer({ savedBreakMinutes: 12 }));
  (backup.productivity.manualEntries as Record<string, unknown>[]).forEach(entry => { delete entry.walletBoundary; });
  localStorage.clear(); restoreFullBackup(JSON.stringify(backup));
  const legacy = loadProductivity();
  expect(manualWalletBalance(legacy, 12)).toBe(0);
  const edited = edit(legacy, work(60));
  expect(manualWalletBalance(edited, 12)).toBe(0);
  saveProductivity(edited);
  expect(manualWalletBalance(remove(loadProductivity(), "entry", 1), 12)).toBe(0);
});

test("malformed persisted reset anchor is rejected before restore writes", () => {
  saveProductivity(reset(add(productivity(), work()))); const backup = createFullBackup(timer());
  Object.assign((backup.productivity.manualEntries as object[])[1], { walletBoundary: { nativeBalance: "0" } });
  const writes = vi.spyOn(localStorage, "setItem");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(writes).not.toHaveBeenCalled();
});

test("repeated Reset Sessions and later manual resets honor the latest boundary in ledger order", () => {
  let store = reset(add(productivity(), work()), 12);
  store = clearManualWallet(store); store = add(store, rest(), "middle");
  store = clearManualWallet(store); store = add(store, work(), "later");
  store = reset(store, 7, "latest");
  store = remove(store, "reset"); store = edit(store, rest(30), "middle"); store = remove(store, "later");
  expect(manualWalletBalance(store, 7)).toBe(0);
  expect(manualWalletBalance(store, 10)).toBe(3);
  store = add(store, rest(), "new");
  expect(manualWalletBalance(edit(store, rest(30), "new"), 10)).toBe(-27);
  expect(manualWalletBalance(remove(store, "new"), 10)).toBe(3);
});

test("deleting the latest reset reverses that boundary while preserving an earlier reset", () => {
  let store = reset(add(productivity(), work()), 10);
  store = add(store, work(), "middle"); store = reset(store, 20, "latest");
  expect(manualWalletBalance(remove(store, "latest"), 25)).toBe(45);
  const session = clearManualWallet(store);
  expect(manualWalletBalance(remove(session, "latest"), 0)).toBe(0);
});

test("legacy manual ledger without any boundary metadata retains normal editable wallet contributions", () => {
  saveProductivity(add(productivity(), work())); const backup = createFullBackup(timer());
  delete backup.productivity.manualWalletCleared;
  restoreFullBackup(JSON.stringify(backup));
  const legacy = loadProductivity();
  expect(manualWalletBalance(legacy, 0)).toBe(30);
  expect(manualWalletBalance(edit(legacy, work(60)), 0)).toBe(20);
  expect(manualWalletBalance(remove(legacy), 0)).toBe(0);
});

test.each([null, {}, { nativeBalance: "0" }, { nativeBalance: 0, extra: true }])("invalid reset anchor %j rejects before backup writes", walletBoundary => {
  saveProductivity(reset(add(productivity(), work()))); const backup = createFullBackup(timer());
  Object.assign((backup.productivity.manualEntries as object[])[1], { walletBoundary });
  const writes = vi.spyOn(localStorage, "setItem");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(writes).not.toHaveBeenCalled();
});

test("reset-only anchor metadata cannot be attached to a Work record", () => {
  saveProductivity(add(productivity(), work())); const backup = createFullBackup(timer());
  Object.assign((backup.productivity.manualEntries as object[])[0], { walletBoundary: { nativeBalance: 0 } });
  const writes = vi.spyOn(localStorage, "setItem");
  expect(() => restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(writes).not.toHaveBeenCalled();
});
