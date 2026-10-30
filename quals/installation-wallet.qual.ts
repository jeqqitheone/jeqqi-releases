import { expect, test } from "vitest";
import { installationWallet, assertInstallationWallet, assertWalletPreserved } from "../scripts/installation-wallet.mts";
import { applyWalletReset, configureWalletReset, carryoverPolicy, makeResetSchedule } from "../src/frontend/utils/wallet-reset.ts";
import { persistAccounting, recoverAccounting } from "../src/frontend/utils/accounting-persistence.ts";
import { loadProductivity } from "../src/frontend/utils/productivity.ts";
import { productivity, timer } from "./fixtures.ts";

const boundary = +new Date(2026, 10, 2, 14);
const setup = (balance = 100) => ({
  store: configureWalletReset(productivity(), makeResetSchedule("weekly", boundary - 86400000, { weekday: 1, time: "14:00" }), boundary - 86400000, carryoverPolicy("balanced")),
  state: timer({ mode: "off_duty", savedBreakMinutes: balance }),
});
const reload = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

test.each([-1000, 0, 1000, 4 * 86400000])("serialized restart at boundary offset %s processes at most one expiration", offset => {
  let { store, state } = setup();
  const before = reload(store);
  for (let i = 0; i < 5; i++) ({ store, state } = applyWalletReset(reload(store), reload(state), boundary + offset));
  expect(store.walletReset!.events).toHaveLength(offset < 0 ? 0 : 1);
  expect(store.manualEntries).toEqual(before.manualEntries);
  expect(store.economy).toEqual(before.economy);
  expect(store.sessionHistory).toEqual(before.sessionHistory);
  expect(store.walletReset!.events[0]?.carried).toBe(offset < 0 ? undefined : offset === 0 ? 10 : 0);
});

test.each([0, -30])("downtime with wallet %s advances the boundary without forgiving debt or inventing expiration", balance => {
  const { store, state } = setup(balance);
  const result = applyWalletReset(store, state, boundary + 60000);
  expect(result.state).toEqual(state);
  expect(result.store.walletReset).toMatchObject({ lastBoundary: "2026-11-02T14:00", nextReset: "2026-11-09T14:00", events: [] });
  expect(applyWalletReset(reload(result.store), reload(result.state), boundary + 120000)).toEqual(result);
});

test("active Work is settled once at the observed boundary and continues earning afterward", () => {
  const { store } = setup();
  const start = boundary - 60000;
  const state = timer({ mode: "working", workStartTime: start, runStartedAt: start, sessionStartedAt: start, savedBreakMinutes: 100 });
  const result = applyWalletReset(store, state, boundary + 500, boundary - 500);
  expect(result.state.mode).toBe("working");
  expect(result.state.totalWorkTime).toBe(1);
  expect(result.store.walletReset!.events[0]).toMatchObject({ at: boundary, recovery: "observed_boundary" });
  expect(applyWalletReset(reload(result.store), reload(result.state), boundary + 60000)).toEqual(result);
});

test("an interrupted reset transaction replays both cursor and timer without another expiration", () => {
  const { store, state } = setup();
  persistAccounting(store, state);
  const result = applyWalletReset(store, state, boundary);
  localStorage.setItem("jeqqi.accountingTransaction", JSON.stringify({ version: 1, productivity: result.store, state: result.state }));
  localStorage.setItem("thirdtimer_productivity_v1", JSON.stringify(result.store));
  recoverAccounting();
  recoverAccounting();
  const restored = loadProductivity();
  expect(restored.walletReset).toEqual(result.store.walletReset);
  expect(JSON.parse(localStorage.getItem("jeqqi.timerState")!)).toEqual(result.state);
  expect(localStorage.getItem("jeqqi.accountingTransaction")).toBeNull();
  expect(applyWalletReset(restored, result.state, boundary + 60000).store.walletReset!.events).toHaveLength(1);
});

test.each([-900000, -1, 0, 1, 60000])("installation defers near or after reset boundary offset %s without writing data", offset => {
  const { store, state } = setup();
  const original = reload({ store, state });
  expect(() => assertInstallationWallet(store, state, boundary + offset)).toThrow("Installation deferred");
  expect({ store, state }).toEqual(original);
  expect(localStorage.length).toBe(0);
});

test("installation before the reserved interval is read-only and strict accounting comparison rejects even one changed expiration", () => {
  const { store, state } = setup();
  expect(assertInstallationWallet(store, state, boundary - 900001).safe).toBe(true);
  expect(installationWallet(store, state, boundary - 900001).projectedExpiration[0].expired).toBe(90);
  assertWalletPreserved(store, reload(store));
  const changed = reload(store);
  changed.walletReset!.lastBoundary = "2026-10-26T14:00";
  expect(() => assertWalletPreserved(store, changed)).toThrow();
});
