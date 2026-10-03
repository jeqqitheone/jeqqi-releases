/** @jsxImportSource react */
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { assertLocal } from "../utils/local-records.ts";

// TODO: human review of the English overlay Close label.
export function WorkspaceOverlay({ title, onClose, children, closeDisabled = false }: { title: string; onClose: () => void; children: ReactNode; closeDisabled?: boolean }) {
  const titleId = useId();
  const previousFocus = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => () => previousFocus.current?.focus(), []);

  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") { event.preventDefault(); onClose(); }
    if (event.key === "Tab") {
      const nodes = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
        'button, input, select, textarea, summary, a[href], [tabindex="0"]',
      )).filter(node => !node.hasAttribute("disabled") && node.getClientRects().length > 0);
      assertLocal(nodes.length > 0);
      const i = nodes.indexOf(document.activeElement as HTMLElement);
      const next = i < 0 ? (event.shiftKey ? nodes.length - 1 : 0)
        : (i + (event.shiftKey ? -1 : 1) + nodes.length) % nodes.length;
      event.preventDefault(); nodes[next].focus();
    }
  };

  return <div className="workspace-overlay" role="dialog" aria-modal={true} aria-labelledby={titleId} onKeyDown={keyDown}>
    <div className="overlay-panel">
      <div className="overlay-header"><h2 id={titleId}>{title}</h2><button type="button" className="quick-adjust" autoFocus disabled={closeDisabled} onClick={onClose}>Close</button></div>
      <div className="overlay-content">{children}</div>
    </div>
  </div>;
}
