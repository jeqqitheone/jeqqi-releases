import { useEffect, useRef, useState } from "react";
import { applyWalletReset } from "../utils/wallet-reset.ts";
import type { TimerState } from "../../shared/types.ts";
import { updateBehaviorDays } from "../utils/behavior-days.ts";
import type { ProductivityStore } from "../utils/productivity.ts";
import { applySystemIdle, getSystemIdle, loadIdleSettings } from "../utils/system-idle.ts";

interface Runtime { state: TimerState; store: ProductivityStore; loading: boolean }
const POLL_MILLIS = 1000;

export function useBehaviorDay(read: () => Runtime | Promise<Runtime>,
  commit: (state: TimerState, store: ProductivityStore, idleCutoff?: number) => void | Promise<void>): string | null {
  const current = useRef({ read, commit });
  current.current = { read, commit };
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let busy = false;
    let observedSince: number | undefined;
    const poll = async () => {
      if (busy || cancelled) return;
      busy = true;
      try {
        const captured = await current.current.read();
        if (captured.loading) return;
        const settings = await loadIdleSettings();
        const requestedAt = Date.now();
        const idle = settings.enabled && captured.state.mode === "working" ? await getSystemIdle() : null;
        const latestSettings = await loadIdleSettings();
        const latest = await current.current.read();
        if (cancelled || latest.loading || JSON.stringify(latest.state) !== JSON.stringify(captured.state) ||
          JSON.stringify(latestSettings) !== JSON.stringify(settings) || idle !== null &&
          (idle.observedAt < requestedAt || idle.observedAt > Date.now() || Date.now() - idle.observedAt > POLL_MILLIS)) return;
        const result = idle ? applySystemIdle(latest.store, captured.state, idle, settings) : { state: captured.state, store: latest.store, cutoff: undefined };
        const reset = applyWalletReset(result.store, result.state, Date.now(), observedSince);
        const updated = updateBehaviorDays(reset.store, reset.state, Date.now());
        if (reset.state !== captured.state || updated !== latest.store) await current.current.commit(reset.state, updated, result.cutoff);
        observedSince = Date.now();
        setError(null);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : String(failure));
      } finally { busy = false; }
    };
    void poll();
    const interval = setInterval(() => { void poll(); }, POLL_MILLIS);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);
  return error;
}
