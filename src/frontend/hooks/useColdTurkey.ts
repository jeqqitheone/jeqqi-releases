import { useEffect, useRef, useState } from "react";
import type { TimerState } from "../../shared/types.ts";
import { coldTurkeyAdapter, coldTurkeyDevControl, MOCK_DEV_CONTROL } from "../utils/cold-turkey-adapter.ts";
import { DEFAULT_COLD_TURKEY, deriveColdTurkeyDecision, loadColdTurkeySettings, type ColdTurkeySettings } from "../utils/cold-turkey-policy.ts";
import { ColdTurkeySync, type ColdTurkeyCommand, type ColdTurkeyStatus } from "../utils/cold-turkey-sync.ts";
import { loadLocalTimerState } from "../utils/local-startup.ts";
import { loadProductivity } from "../utils/productivity.ts";
import { breakBalanceAt } from "../utils/behavior-session.ts";
import { manualWalletBalance } from "../utils/manual-accounting.ts";

export interface ColdTurkeyRuntime { state: TimerState; breakBalance: number; loading: boolean }
export async function readColdTurkeyRuntime(): Promise<ColdTurkeyRuntime> {
  const state = await loadLocalTimerState();
  return { state, breakBalance: manualWalletBalance(loadProductivity(), breakBalanceAt(state, Date.now())), loading: false };
}

export function useColdTurkey(read: () => ColdTurkeyRuntime | Promise<ColdTurkeyRuntime>) {
  const current = useRef(read); current.current = read;
  const [settings, setSettings] = useState(DEFAULT_COLD_TURKEY);
  const [status, setStatus] = useState<ColdTurkeyStatus>({ desired: "DISABLED", reason: "Integration disabled", blockName: null, lastCommand: null, result: null, syncedAt: null, busy: false });
  const [devControl, setDevControl] = useState(MOCK_DEV_CONTROL);
  const [observedAt, setObservedAt] = useState<number | null>(null);
  const permission = useRef<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(false);
  const suspended = useRef(false);
  const revision = useRef(0);
  const force = useRef(true);
  const sync = useRef<ColdTurkeySync | null>(null);
  sync.current ??= new ColdTurkeySync(coldTurkeyAdapter(), value => { if (mounted.current) setStatus(value); });
  const pollRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    mounted.current = true;
    let busy = false;
    let lastPoll = Date.now();
    const poll = async () => {
      if (busy || !mounted.current) return;
      busy = true;
      try {
        const now = Date.now(); force.current ||= now - lastPoll > 5000; lastPoll = now;
        const version = revision.current;
        const config = await loadColdTurkeySettings();
        const control = await coldTurkeyDevControl();
        if (!mounted.current || version !== revision.current) return;
        force.current ||= permission.current !== control.realEnabled;
        permission.current = control.realEnabled;
        setDevControl(previous => JSON.stringify(previous) === JSON.stringify(control) ? previous : control);
        setSettings(previous => JSON.stringify(previous) === JSON.stringify(config) ? previous : config);
        setObservedAt(now);
        if (suspended.current) return;
        const runtime = await current.current();
        if (!mounted.current || version !== revision.current || suspended.current || runtime.loading) return;
        const desired = deriveColdTurkeyDecision({ settings: config, mode: runtime.state.mode, breakBalance: runtime.breakBalance, localDate: new Date(now) });
        const reconcile = force.current; force.current = false;
        await sync.current!.reconcile(config, desired, reconcile);
        if (mounted.current) setError(null);
      } catch {
        if (mounted.current) setError("configuration_invalid");
      } finally { busy = false; }
    };
    pollRef.current = poll;
    const resume = () => { force.current = true; };
    void poll();
    const interval = setInterval(() => { void poll(); }, 1000);
    globalThis.addEventListener("focus", resume);
    globalThis.addEventListener("pageshow", resume);
    globalThis.addEventListener("visibilitychange", resume);
    return () => {
      mounted.current = false; clearInterval(interval);
      globalThis.removeEventListener("focus", resume); globalThis.removeEventListener("pageshow", resume);
      globalThis.removeEventListener("visibilitychange", resume);
    };
  }, []);
  useEffect(() => { void pollRef.current(); });
  return {
    settings, status, error, devControl, observedAt,
    getStatus: () => sync.current!.status,
    suspend: (value: boolean) => { revision.current++; suspended.current = value; force.current = true; },
    retry: async () => { force.current = true; await pollRef.current(); },
    devOptIn: async (value: boolean) => {
      revision.current++;
      const control = await coldTurkeyDevControl(value);
      if (mounted.current) setDevControl(control);
      force.current = true;
      await pollRef.current();
    },
    command: (blockName: string, command: ColdTurkeyCommand) => sync.current!.request(blockName, command),
    update: (value: ColdTurkeySettings) => { revision.current++; setSettings(value); },
  };
}
