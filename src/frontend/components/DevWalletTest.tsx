import "./dev-wallet-test.css";
import { useEffect, useState, type ReactNode } from "react";
import type { TimerState } from "../../shared/types.ts";
import type { ProductivityStore } from "../utils/productivity.ts";
import { assertLocal } from "../utils/local-records.ts";
import { devWalletReady, getDevWalletAccess, type DevWalletAccess, type DevWalletChange } from "../utils/dev-wallet.ts";

export function DevWalletTest({ state, store, mock, onChange, features }: {
  features?: ReactNode; state: TimerState; store: ProductivityStore; mock: boolean; onChange: (change: DevWalletChange) => void;
}) {
  const [access, setAccess] = useState<DevWalletAccess | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [seconds, setSeconds] = useState("0");
  const [active, setActive] = useState(false);
  useEffect(() => {
    let mounted = true;
    void getDevWalletAccess().then(value => { mounted && setAccess(value); }, failure => { mounted && setError(failure); });
    return () => { mounted = false; };
  }, []);
  if (error) throw error;
  const ready = devWalletReady(state) && mock;
  const set = (value: number) => {
    assertLocal(access !== null && ready);
    onChange(access.set(value, state, store));
    setActive(access.active);
  };
  const restore = () => {
    assertLocal(access !== null && ready);
    onChange(access.restore(state));
    setActive(access.active);
  };
  // TODO: human review of the Dev-only labels supplied in the specification.
  return access && <details className="dev-wallet-test" data-test-setup={active}>
    <summary>Dev Break Wallet Test State {active && <strong>· Test setup</strong>}</summary>
    <div className="dev-wallet-test-body">
    <button type="button" className="dev-wallet-test-close" aria-label="Close" onClick={event => { event.currentTarget.closest("details")!.open = false; }}>&#x00d7;</button>
    {features}
    <div className="dev-wallet-test-actions">
      <button type="button" disabled={!ready} onClick={() => set(0)}>Set to 0</button>
      <button type="button" disabled={!ready} onClick={() => set(30)}>Set to 30 sec</button>
      <button type="button" disabled={!ready} onClick={() => set(-30)}>Set to -30 sec</button>
      <label>Custom duration (sec)<input type="number" step="1" value={seconds} disabled={!ready} onChange={event => setSeconds(event.target.value)} /></label>
      <button type="button" disabled={!ready || seconds === "" || !Number.isSafeInteger(Number(seconds))} onClick={() => set(Number(seconds))}>Set</button>
      <button type="button" disabled={!ready || !active} onClick={restore}>Restore previous Dev wallet</button>
    </div>
    </div>
  </details>;
}
