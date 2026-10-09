import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { revealTutorialTarget, tutorialPlacement, tutorialWidth, TUTORIAL_STEPS } from "../utils/tutorial.ts";
import "./tutorial.css";

interface Props { targetOverride?: string; index: number; onBack: () => void; onNext: () => void; onExit: () => void }
export function SpotlightTutorial({ index, onBack, onNext, onExit, targetOverride }: Props) {
  const step = TUTORIAL_STEPS[index];
  const dialog = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState({ left: 0, top: 0, width: 0, height: 0, popLeft: 8, popTop: 8, popWidth: 320, side: "right" });
  useEffect(() => {
    const main = document.querySelector<HTMLElement>(".main-screen")!;
    const wasInert = main.inert;
    const previousFocus = document.activeElement as HTMLElement | null;
    main.inert = true;
    dialog.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    return () => { main.inert = wasInert; previousFocus?.focus(); };
  }, []);
  useLayoutEffect(() => {
    const target = document.querySelector<HTMLElement>(targetOverride ?? step.target) ?? document.querySelector<HTMLElement>(step.fallback ?? step.target);
    // TODO: human review of the internal tutorial diagnostic.
    if (target === null) throw new Error("Scopus institutionis deest: " + step.id);
    const restore = revealTutorialTarget(target);
    const measure = () => {
      const rect = target.getBoundingClientRect();
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      const popover = { width: tutorialWidth(rect, viewport), height: dialog.current?.getBoundingClientRect().height ?? 180 };
      const placement = tutorialPlacement(rect, popover, viewport);
      setGeometry({ left: Math.max(2, rect.left - 5), top: Math.max(2, rect.top - 5), width: Math.min(viewport.width - 4, rect.width + 10), height: Math.min(viewport.height - 4, rect.height + 10), popLeft: placement.left, popTop: placement.top, popWidth: popover.width, side: placement.side });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(dialog.current!);
    observer.observe(target);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); restore(); };
  }, [step, geometry.popWidth, targetOverride]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onExit(); return; }
      if (event.key !== "Tab") return;
      const buttons = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
      const first = buttons[0]; const last = buttons.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onExit]);
  return createPortal(<div className="tutorial-overlay">
    <svg className="tutorial-dim" width="100%" height="100%" aria-hidden="true"><defs><mask id="tutorial-hole"><rect width="100%" height="100%" fill="white"/><rect x={geometry.left} y={geometry.top} width={geometry.width} height={geometry.height} rx="7" fill="black"/></mask></defs><rect width="100%" height="100%" mask="url(#tutorial-hole)"/></svg>
    <div className="tutorial-spotlight" data-target={step.id} style={{ left: geometry.left, top: geometry.top, width: geometry.width, height: geometry.height }} aria-hidden="true" />
    <div ref={dialog} className="tutorial-popover" data-side={geometry.side} style={{ left: geometry.popLeft, top: geometry.popTop, width: geometry.popWidth }} role="dialog" aria-modal={true} aria-labelledby="tutorial-title" aria-describedby="tutorial-description">
      <div className="tutorial-progress" aria-live="polite">{index + 1} of {TUTORIAL_STEPS.length}</div>
      <h2 id="tutorial-title">{step.title}</h2><p id="tutorial-description">{step.text}</p>
      <div className="tutorial-navigation"><button type="button" onClick={onBack} disabled={index === 0}>Back</button><button type="button" onClick={onNext}>{index === TUTORIAL_STEPS.length - 1 ? "Exit" : "Next"}</button><button type="button" onClick={onExit}>Skip / Exit</button></div>
    </div>
  </div>, document.body);
}
