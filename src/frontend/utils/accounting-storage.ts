import { assertLocal } from "./local-records.ts";

declare const __JEQQI_DEV_WALLET__: boolean;
export const devWalletBuild = () => typeof __JEQQI_DEV_WALLET__ !== "undefined" && __JEQQI_DEV_WALLET__;
type AccountingStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
let sandbox: AccountingStorage | null = null;

// The qualification copy is memory-only; normal timer/productivity keys are never overwritten.
export const accountingStorage = (): AccountingStorage => devWalletBuild() ? sandbox ?? localStorage : localStorage;
export const walletSandboxActive = () => devWalletBuild() && sandbox !== null;

export function beginWalletSandbox(): void {
  assertLocal(devWalletBuild());
  const entries = new Map(["jeqqi.timerState", "jeqqi.timerStateVersion", "jeqqi.accountingTransaction", "thirdtimer_productivity_v1"]
    .flatMap(key => localStorage.getItem(key) === null ? [] : [[key, localStorage.getItem(key)!] as const]));
  sandbox ??= {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => { entries.set(key, value); },
    removeItem: key => { entries.delete(key); },
  };
}

export function endWalletSandbox(): void {
  assertLocal(devWalletBuild() && sandbox !== null);
  sandbox = null;
}
