import { createPortal } from "react-dom";
import { WorkspaceOverlay } from "./WorkspaceOverlay.tsx";
import { devPresentation,useDevPresentation } from "../utils/dev-presentation.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import "./dev-wallet-test.css";
import { useEffect, useState, type ReactNode } from "react";
import type { TimerState } from "../../shared/types.ts";
import type { ProductivityStore } from "../utils/productivity.ts";
import { assertLocal } from "../utils/local-records.ts";
import { devWalletReady, getDevWalletAccess, type DevWalletAccess, type DevWalletChange } from "../utils/dev-wallet.ts";

export function DevWalletTest({ state, store, mock, onChange, features }: {
  features?: ReactNode; state: TimerState; store: ProductivityStore; mock: boolean; onChange: (change: DevWalletChange) => void;
}) {
  const presentation=useDevPresentation();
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
  return access && presentation.enabled && presentation.testing && createPortal(<WorkspaceOverlay devOnly title="Dev Break Wallet Test State" onClose={()=>devPresentation.tests(false)}><details open data-layout-id={layoutEditingBuild ? "dev-wallet-test-dev-wallet-test-d85f07" : undefined} className="dev-wallet-test" data-test-setup={active}>
    <summary data-layout-id={layoutEditingBuild ? "dev-wallet-test-dev-break-wallet-0b9450" : undefined}>Dev Break Wallet Test State {active && <strong data-layout-id={layoutEditingBuild ? "dev-wallet-test-test-setup-2fd6d0" : undefined}>· Test setup</strong>}</summary>
    <div data-layout-id={layoutEditingBuild ? "dev-wallet-test-dev-wallet-test-590067" : undefined} className="dev-wallet-test-body">
    <button data-layout-id={layoutEditingBuild ? "dev-wallet-test-close-a4742c" : undefined} type="button" className="dev-wallet-test-close" aria-label="Close" onClick={event => { event.currentTarget.closest("details")!.open = false; }}>&#x00d7;</button>
    {features}
    <div data-layout-id={layoutEditingBuild ? "dev-wallet-test-dev-wallet-test-f23e0e" : undefined} className="dev-wallet-test-actions">
      <button data-layout-id={layoutEditingBuild ? "dev-wallet-test-set-to-0-c8e19a" : undefined} type="button" disabled={!ready} onClick={() => set(0)}>Set to 0</button>
      <button data-layout-id={layoutEditingBuild ? "dev-wallet-test-set-to-30-sec-2abf09" : undefined} type="button" disabled={!ready} onClick={() => set(30)}>Set to 30 sec</button>
      <button data-layout-id={layoutEditingBuild ? "dev-wallet-test-set-to-30-sec-68739f" : undefined} type="button" disabled={!ready} onClick={() => set(-30)}>Set to -30 sec</button>
      <label data-layout-id={layoutEditingBuild ? "dev-wallet-test-custom-duration-89d8c5" : undefined}>Custom duration (sec)<input data-layout-id={layoutEditingBuild ? "dev-wallet-test-input-6685f2" : undefined} type="number" step="1" value={seconds} disabled={!ready} onChange={event => setSeconds(event.target.value)} /></label>
      <button data-layout-id={layoutEditingBuild ? "dev-wallet-test-set-43b832" : undefined} type="button" disabled={!ready || seconds === "" || !Number.isSafeInteger(Number(seconds))} onClick={() => set(Number(seconds))}>Set</button>
      <button data-layout-id={layoutEditingBuild ? "dev-wallet-test-restore-previous-c8f9f3" : undefined} type="button" disabled={!ready || !active} onClick={restore}>Restore previous Dev wallet</button>
    </div>
    </div>
  </details></WorkspaceOverlay>,document.body);
}
