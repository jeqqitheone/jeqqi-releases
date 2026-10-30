import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { assertLocal } from "../utils/local-records.ts";

// TODO: human review of the English overlay Close label.
export function WorkspaceOverlay({ title, onClose, children, closeDisabled = false, layoutId, devOnly = false, headerContent }: { title: string; onClose: () => void; children: ReactNode; closeDisabled?: boolean; layoutId?: string; devOnly?: boolean; headerContent?: ReactNode }) {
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

  return <div className={devOnly ? "workspace-overlay dev-layout" : "workspace-overlay"} role="dialog" aria-modal={true} aria-labelledby={titleId} onKeyDown={keyDown} data-layout-id={layoutEditingBuild ? layoutId ?? "workspace-overl-workspace-overla-6da6b7" : undefined}>
    <div className="overlay-panel" data-layout-id={layoutEditingBuild ? "workspace-overl-overlay-panel-f2a7c5" : undefined}>
      <div className="overlay-header" data-layout-id={layoutEditingBuild ? "workspace-overl-overlay-header-f034f3" : undefined}><h2 id={titleId} data-layout-id={layoutEditingBuild ? "workspace-overl-h2-da0541" : undefined}>{title}</h2><button type="button" className="quick-adjust" autoFocus disabled={closeDisabled} onClick={onClose} data-layout-id={layoutEditingBuild ? "workspace-overl-quick-adjust-c2d2dd" : undefined}>Close</button></div>
      {headerContent}
      <div className="overlay-content" tabIndex={headerContent ? 0 : undefined} data-layout-id={layoutEditingBuild ? "workspace-overl-overlay-content-e15ac4" : undefined}>{children}</div>
    </div>
  </div>;
}
