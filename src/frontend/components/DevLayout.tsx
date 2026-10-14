import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { getDevFeatureAccess } from "../utils/dev-features.ts";
import { bounded, constrained, breakpoint, emptyLayout, editorSessionStorage, regionKey, resetScreen, SCREEN_NAMES, exportLayout, guided, initialHistory, layoutStorage, redo, remember, undo, type Guide, type Layout, type Override, type Rect, type Screen } from "../utils/dev-layout.ts";
import "./dev-layout.css";

const catalog = [
  ["timer-session", "Timer / Session", ".timer-card", 260, 120],
  ["break-wallet", "Break Wallet", ".break-wallet", 168, 208],
  ["active-task", "Active Task", ".active-task-panel", 240, 120],
  ["work-break-ratio", "Work:Break ratio", ".ratio-card", 240, 48],
  ["session-stats", "Session Stats", ".stats-pair > :first-child", 180, 100],
  ["lifetime-stats", "Lifetime Stats", ".stats-pair > :last-child", 180, 100],
  ["task-workspace", "Task workspace", ".task-browser", 260, 180],
  ["school-youtube", "School YouTube panel", ".school-youtube-access", 240, 32],
  ["focus-status", "Focus Mode", ".focus-mode-status", 240, 70],
  ["analytics-analysis", "Analyze My Data", ".data-analysis-panel", 240, 80],
  ["dashboard", "Dashboard", "[aria-label='Dashboard overview']", 240, 120],
  ["analytics-glance", "At-a-glance", ".analytics-section[aria-label='At-a-glance']", 240, 100],
  ["analytics-work", "Work patterns", ".analytics-section[aria-label='Work patterns']", 240, 100],
  ["analytics-break", "Break & Wallet", ".analytics-section[aria-label='Break & Wallet']", 240, 100],
  ["analytics-tasks", "Task performance", ".analytics-section[aria-label='Task performance']", 240, 100],
  ["settings-timer", "Timer & Session", ".settings-timer", 240, 120],
  ["settings-notifications", "Notifications", "#notifications", 240, 120],
  ["settings-personalization", "Personalization", ".settings-personalization", 240, 120],
  ["settings-updates", "Updates", "#updates", 240, 120],
  ["settings-data", "Data Management", "#data-management", 240, 120],
  ["settings-profile", "Local Profile", "#local-profile", 240, 100],
  ["settings-advanced", "Advanced", ".settings-advanced", 240, 48],
  ["settings-cold-turkey", "Cold Turkey Integration", "#cold-turkey", 240, 120],
] as const;
const shared = new Set(["timer-session", "break-wallet", "active-task", "work-break-ratio", "session-stats", "lifetime-stats", "school-youtube"]);
interface Region { id: string; key: string; name: string; element: HTMLElement; minWidth: number; minHeight: number }
interface Box { region: Region; rect: Rect }
const rectangle = (e: HTMLElement): Rect => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
const viewport = () => ({ width: innerWidth, height: innerHeight });
const arrows: Record<string, number[]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function movementBounds(element: HTMLElement): Rect {
  const page = element.closest<HTMLElement>(".settings-screen");
  const parents: HTMLElement[] = [];
  for (let e = element.parentElement; e; e = e.parentElement) parents.push(e);
  return parents.reduce((area, e) => {
    const style = getComputedStyle(e), r = e.getBoundingClientRect();
    const x = e.matches(".working-column") || /auto|scroll|hidden|clip/.test(style.overflowX), y = e.matches(".working-column") || /auto|scroll|hidden|clip/.test(style.overflowY);
    const left = x ? Math.max(area.x, r.x + e.clientLeft) : area.x, top = y ? Math.max(area.y, r.y + e.clientTop) : area.y;
    const right = x ? Math.min(area.x + area.width, r.x + e.clientLeft + e.clientWidth) : area.x + area.width;
    const bottom = y ? Math.min(area.y + area.height, r.y + e.clientTop + e.clientHeight) : area.y + area.height;
    return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }, page ? rectangle(page) : { x: 0, y: 0, ...viewport() });
}
function clipRegion(region: Region, r: Rect): string {
  const area = movementBounds(region.element);
  return `inset(${Math.max(0, area.y - r.y)}px ${Math.max(0, r.x + r.width - area.x - area.width)}px ${Math.max(0, r.y + r.height - area.y - area.height)}px ${Math.max(0, area.x - r.x)}px)`;
}
function visibleScreen(): Screen {
  const view = document.querySelector<HTMLElement>(".workspace-content")?.dataset.view ?? "tasks";
  return document.querySelector(".settings-screen") ? "settings" : document.querySelector('.main-layout[data-focus-mode="true"]') ? "focus" : document.querySelector(".analytics-workspace") ? "main/analytics" : ({ tasks: "main/tasks", dashboard: "main/dashboard", history: "main/history", taskHistory: "main/task-history", timeline: "main/timeline" } as Record<string, Screen>)[view];
}
const intrinsicContent = (e: HTMLElement) => e.matches(".active-task-panel, .settings-workspace > *, .settings-integrations #cold-turkey");
const fixedContent = (e: HTMLElement) => intrinsicContent(e) || e.matches(".timer-card, .break-wallet, .ratio-card, .headline-stats-card");
function contentHeight(e: HTMLElement, width: number): number {
  const clone = e.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[data-transient-ui]").forEach(node => node.remove());
  for (const [key, value] of Object.entries({ position: "fixed", left: "-32768px", top: "0", visibility: "hidden", width: `${width}px`, height: "max-content", "min-height": "0", "max-height": "none", translate: "none", "box-sizing": "border-box" })) clone.style.setProperty(key, value, "important");
  e.parentElement!.appendChild(clone); const height = clone.getBoundingClientRect().height; clone.remove(); return height;
}
function fitRegion(region: Region, rect: Rect): Rect {
  const area = movementBounds(region.element), pane = region.element.closest<HTMLElement>(".working-column");
  const r = constrained(rect, area);
  const minimum = fixedContent(region.element) ? Math.max(region.minHeight, contentHeight(region.element, Math.max(region.minWidth, r.width))) : region.minHeight;
  const flow = pane ? [...pane.children].map(e => rectangle(e as HTMLElement)) : [];
  const slack = pane ? pane.clientHeight - (Math.max(...flow.map(r => r.y + r.height)) - Math.min(...flow.map(r => r.y))) : 0;
  const capacity = pane && fixedContent(region.element) ? Math.min(area.height, rectangle(region.element).height + slack) : area.height;
  return minimum <= capacity && region.minWidth <= area.width ? constrained({ ...r, width: Math.max(region.minWidth, r.width), height: Math.max(minimum, Math.min(r.height, capacity)) }, area) : rectangle(region.element);
}
const zero: Override = { dx: 0, dy: 0, width: null, height: null };
const properties = ["position", "left", "top", "width", "height", "max-width", "max-height", "min-width", "min-height", "overflow", "box-sizing", "flex-shrink", "flex-grow", "flex-basis"];

export function DevLayout() {
  const [access, setAccess] = useState<(() => void) | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let mounted = true;
    void getDevFeatureAccess().then(value => { mounted && setAccess(() => value); }, failure => { mounted && setError(failure); });
    return () => { mounted = false; };
  }, []);
  if (error) throw error;
  return access && <LayoutEditor requireAccess={access} />;
}

function LayoutEditor({ requireAccess }: { requireAccess: () => void }) {
  const storage = layoutStorage(requireAccess, localStorage);
  const [history, setHistory] = useState(() => initialHistory(storage.load()));
  const [preview, setPreview] = useState<Layout | null>(null);
  const sessionStore = editorSessionStorage(requireAccess, sessionStorage);
  const [session, setSession] = useState(() => sessionStore.load());
  const editing = session.editing;
  const updateSession = (next: typeof session) => { sessionStore.save(next); setSession(next); };
  const [navigating, setNavigating] = useState(false);
  const [screen, setScreen] = useState<Screen>(visibleScreen);
  const [confirmReset, setConfirmReset] = useState(false);
  const toolbar = useRef<HTMLElement | null>(null);
  const toolbarDrag = useRef<{ x: number; y: number; rect: Rect } | null>(null);
  const [snap, setSnap] = useState(true);
  const [selected, setSelected] = useState("");
  const [surface, setSurface] = useState<HTMLElement | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [view, setView] = useState(viewport);
  const [current, setCurrent] = useState(() => breakpoint(innerWidth));
  const [guides, setGuides] = useState<Guide[]>([]);
  const [spec, setSpec] = useState("");
  const [copyError, setCopyError] = useState(false);
  const effective = preview ?? history.present;
  const latest = useRef(effective); latest.current = effective;
  const original = useRef(new Map<HTMLElement, [string, string, string][]>());
  const drag = useRef<{ region: Region; rect: Rect; override: Override; startX: number; startY: number; resize: boolean; pointerId: number; layout: Layout } | null>(null);
  const measure = () => setBoxes(regions.filter(r => r.element.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })).map(region => ({ region, rect: rectangle(region.element) })));

  useEffect(() => {
    const scan = () => {
      const context = visibleScreen(); setScreen(context);
      setSurface(document.querySelector<HTMLElement>(".main-focus-control, .settings-header"));
      const found = catalog.flatMap(([id, name, selector, minWidth, minHeight]) => Array.from(document.querySelectorAll<HTMLElement>(selector)).slice(0, 1).map(element => ({ id, key: regionKey(context, id, shared.has(id)), name, element, minWidth, minHeight })));
      setRegions(old => old.length === found.length && old.every((r, i) => r.element === found[i].element && r.key === found[i].key) ? old : found);
    };
    scan(); const observer = new MutationObserver(scan); observer.observe(document.getElementById("root")!, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    requireAccess();
    for (const r of regions) {
      const e = r.element;
      if (!original.current.has(e)) original.current.set(e, properties.map(p => [p, e.style.getPropertyValue(p), e.style.getPropertyPriority(p)]));
      for (const [p, value, priority] of original.current.get(e)!) e.style.setProperty(p, value, priority);
    }
    for (const r of regions) {
      const e = r.element;
      const change = effective[current][r.key];
      if (!change || !e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })) continue;
      const base = rectangle(e), applied = fitRegion(r, { x: base.x + change.dx, y: base.y + change.dy, width: change.width ?? base.width, height: change.height ?? base.height });
      e.style.setProperty("position", "relative"); e.style.setProperty("left", `${applied.x - base.x}px`); e.style.setProperty("top", `${applied.y - base.y}px`);
      if (change.width !== null) { e.style.setProperty("width", `${applied.width}px`, "important"); e.style.setProperty("max-width", "none", "important"); e.style.setProperty("min-width", "0", "important"); }
      if (change.height !== null) { const intrinsic = intrinsicContent(e); e.style.setProperty("height", intrinsic ? "auto" : `${applied.height}px`, "important"); e.style.setProperty("max-height", "none", "important"); e.style.setProperty("min-height", intrinsic ? `${applied.height}px` : "0", "important"); e.style.setProperty("overflow", fixedContent(e) ? "visible" : "auto"); e.style.setProperty("flex-shrink", "0"); e.style.setProperty("flex-grow", "0"); e.style.setProperty("flex-basis", "auto"); }
      e.style.setProperty("box-sizing", "border-box");
    }
    measure();
  }, [effective, current, regions, view]);

  useEffect(() => {
    const update = () => { setCurrent(breakpoint(innerWidth)); measure(); };
    const resized = () => { drag.current = null; setPreview(null); setGuides([]); setView(viewport()); update(); };
    window.addEventListener("resize", resized); document.addEventListener("scroll", update, true);
    const observer = new ResizeObserver(update); regions.forEach(r => observer.observe(r.element));
    return () => { window.removeEventListener("resize", resized); document.removeEventListener("scroll", update, true); observer.disconnect(); };
  }, [regions]);
  useEffect(() => () => { for (const [e, values] of original.current) for (const [p, value, priority] of values) e.style.setProperty(p, value, priority); }, []);
  useEffect(() => {
    if (!editing || navigating) return;
    const elements = Array.from(document.querySelectorAll<HTMLElement>(".main-layout :is(button, input, select, textarea, summary, a, [tabindex]), .settings-workspace :is(button, input, select, textarea, summary, a, [tabindex]), .header-extras, .header-controls :is(button, input)"))
      .filter(e => !e.matches(".workspace-content") && !e.closest(".productivity-nav, .dashboard-sections"));
    const previous = elements.map(e => e.inert); elements.forEach(e => { e.inert = true; });
    return () => elements.forEach((e, i) => { e.inert = previous[i]; });
  }, [editing, navigating, regions]);
  useEffect(() => { cancel(); setSpec(""); setSelected(""); }, [screen]);


  const commit = (layout: Layout) => { requireAccess(); setHistory(h => remember(h, layout)); setPreview(null); setGuides([]); };
  const change = (id: string, value: Override) => ({ ...latest.current, [current]: { ...latest.current[current], [id]: value } });
  const start = (event: ReactPointerEvent<HTMLButtonElement>, region: Region, resize: boolean) => {
    requireAccess(); event.preventDefault(); event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); setSelected(region.id);
    drag.current = { region, rect: rectangle(region.element), override: effective[current][region.key] ?? zero, startX: event.clientX, startY: event.clientY, resize, pointerId: event.pointerId, layout: history.present };
  };
  const move = (event: PointerEvent) => {
    if (!drag.current || event.pointerId !== drag.current.pointerId) return;
    requireAccess(); event.preventDefault(); event.stopPropagation(); const d = drag.current;
    const dx = event.clientX - d.startX, dy = event.clientY - d.startY;
    const neighbors = regions.filter(r => r.id !== d.region.id && !r.element.contains(d.region.element) && !d.region.element.contains(r.element) && r.element.checkVisibility()).map(r => rectangle(r.element));
    const candidate = fitRegion(d.region, d.resize ? bounded({ ...d.rect, width: Math.max(d.region.minWidth, snap ? Math.round((d.rect.width + dx) / 8) * 8 : d.rect.width + dx), height: Math.max(d.region.minHeight, snap ? Math.round((d.rect.height + dy) / 8) * 8 : d.rect.height + dy) }, viewport()) : guided({ ...d.rect, x: d.rect.x + dx, y: d.rect.y + dy }, neighbors, viewport(), snap).rect);
    setGuides(d.resize ? [] : guided({ ...d.rect, x: d.rect.x + dx, y: d.rect.y + dy }, neighbors, viewport(), snap).guides);
    const value = { dx: d.override.dx + candidate.x - d.rect.x, dy: d.override.dy + candidate.y - d.rect.y, width: d.resize || candidate.width !== d.rect.width ? candidate.width : d.override.width, height: d.resize || candidate.height !== d.rect.height ? candidate.height : d.override.height };
    const next = { ...d.layout, [current]: { ...d.layout[current], [d.region.key]: value } }; latest.current = next; setPreview(next);
  };
  const finish = (event: PointerEvent) => { if (!drag.current || event.pointerId !== drag.current.pointerId) return; event.preventDefault(); event.stopPropagation(); drag.current = null; commit(latest.current); };
  const cancel = () => { drag.current = null; setPreview(null); setGuides([]); };
  useEffect(() => {
    if (!editing || navigating) return;
    window.addEventListener("pointermove", move, true); window.addEventListener("pointerup", finish, true);
    window.addEventListener("pointercancel", cancel); window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("pointermove", move, true); window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", cancel); window.removeEventListener("blur", cancel);
    };
  }, [editing, navigating, current, regions, snap]);
  const keyboard = (event: KeyboardEvent, region: Region, resize = false) => {
    const delta = arrows[event.key];
    if (!delta) return;
    requireAccess(); event.preventDefault(); event.stopPropagation(); setSelected(region.id); const step = event.shiftKey ? 10 : 1, old = effective[current][region.key] ?? zero, r = rectangle(region.element);
    const next = fitRegion(region, { ...r, x: resize ? r.x : r.x + delta[0] * step, y: resize ? r.y : r.y + delta[1] * step, width: resize ? Math.max(region.minWidth, r.width + delta[0] * step) : r.width, height: resize ? Math.max(region.minHeight, r.height + delta[1] * step) : r.height });
    commit(change(region.key, { dx: old.dx + next.x - r.x, dy: old.dy + next.y - r.y, width: resize ? next.width : old.width, height: resize ? next.height : old.height }));
  };
  const selectedRegion = regions.find(r => r.id === selected);
  const resetSelected = () => { const next = { ...effective[current] }; delete next[selectedRegion!.key]; commit({ ...effective, [current]: next }); };
  const exportSpec = () => { requireAccess(); setCopyError(false); setSpec(exportLayout(effective, current, viewport(), boxes.map(({ region, rect }) => { const e = region.element, s = getComputedStyle(e), parent = e.parentElement!; return { ...rect, id: region.id, name: region.name, parent: parent.className, display: getComputedStyle(parent).display, gap: getComputedStyle(parent).gap, alignment: s.alignSelf }; }), screen)); };
  const toggle = () => { requireAccess(); cancel(); setNavigating(false); updateSession({ ...session, editing: !editing }); };
  const toolbarMove = (event: ReactPointerEvent) => {
    if (!toolbarDrag.current) return;
    const d = toolbarDrag.current, next = bounded({ ...d.rect, x: d.rect.x + event.clientX - d.x, y: d.rect.y + event.clientY - d.y }, viewport());
    setSession(old => ({ ...old, position: { x: next.x, y: next.y } }));
  };
  const toolbarKeyboard = (event: KeyboardEvent) => {
    const delta = arrows[event.key];
    if (!delta) return;
    requireAccess(); event.preventDefault();
    const r = rectangle(toolbar.current!), step = event.shiftKey ? 10 : 1;
    const next = bounded({ ...r, x: r.x + delta[0] * step, y: r.y + delta[1] * step }, viewport());
    updateSession({ ...session, position: { x: next.x, y: next.y } });
  };
  const position = session.position ? { left: Math.max(0, Math.min(session.position.x, innerWidth - Math.min(352, innerWidth - 16))), top: Math.max(0, Math.min(session.position.y, innerHeight - (toolbar.current?.offsetHeight ?? 32))), right: "auto", bottom: "auto" } as CSSProperties : undefined;
  // TODO: human review of specification-provided Dev editor labels and reused region names.
  return <>
    {surface && createPortal(<div className="dev-layout dev-layout-entry"><button type="button" aria-pressed={editing} onClick={toggle}>Edit Layout</button></div>, surface)}
    {editing && createPortal(<div className="dev-layout" data-editing={editing} data-layout-screen={screen}>
    <aside ref={toolbar} className="dev-layout-tools" aria-label="Edit Layout" style={position}>
      {/* TODO: human review of the Dev toolbar icon accessibility labels. */}
      <div className="dev-layout-toolbar-heading">
        <button type="button" aria-label="Instrumenta movere" className="dev-layout-toolbar-drag" onKeyDown={toolbarKeyboard} onPointerDown={e => { requireAccess(); e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); toolbarDrag.current = { x: e.clientX, y: e.clientY, rect: rectangle(toolbar.current!) }; }} onPointerMove={toolbarMove} onPointerUp={() => { toolbarDrag.current = null; setSession(old => { sessionStore.save(old); return old; }); }} onPointerCancel={() => { toolbarDrag.current = null; }}>&#x2194;</button>
        <strong>Editing: {SCREEN_NAMES[screen]}</strong>
        <button type="button" aria-label="Edit Layout" aria-expanded={session.expanded} onClick={() => updateSession({ ...session, expanded: !session.expanded })}>{session.expanded ? "−" : "+"}</button>
      </div>
      <div className="dev-layout-toolbar-body" hidden={!session.expanded}>
        <strong>Dev · {{ narrow: "narrow supported desktop", desktop: "normal desktop", wide: "maximized/wide desktop" }[current]}</strong>
        <button type="button" aria-pressed={navigating} onClick={() => { cancel(); setNavigating(!navigating); }}>Navigate</button>
        <label><input type="checkbox" checked={snap} onChange={e => { requireAccess(); setSnap(e.target.checked); }} />Snap to grid</label>
        <select aria-label="Edit regions" value={selected} onChange={e => { requireAccess(); setSelected(e.target.value); regions.find(r => r.id === e.target.value)?.element.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{[<option key="" value="" disabled>Edit regions</option>, ...boxes.map(({ region }) => <option key={region.id} value={region.id}>{region.name}</option>)]}</select>
        <button type="button" disabled={!history.past.length} onClick={() => { requireAccess(); setHistory(undo); }}>Undo</button>
        <button type="button" disabled={!history.future.length} onClick={() => { requireAccess(); setHistory(redo); }}>Redo</button>
        <button type="button" disabled={!selectedRegion} onClick={resetSelected}>Reset selected panel</button>
        <button type="button" onClick={() => commit(resetScreen(effective, current, screen))}>Reset current screen</button>
        <button type="button" onClick={() => commit({ ...effective, [current]: {} })}>Reset current breakpoint</button>
        <button type="button" onClick={() => setConfirmReset(true)}>Reset all Dev layouts</button>
        {confirmReset && <><button type="button" onClick={() => { commit(emptyLayout()); setConfirmReset(false); }}>Confirm</button><button type="button" onClick={() => setConfirmReset(false)}>Cancel</button></>}
        <button type="button" onClick={() => storage.save(effective)}>Save Dev Layout</button>
        <button type="button" onClick={exportSpec}>Export Layout Spec</button>
        <button type="button" disabled={!spec || !navigator.clipboard?.writeText} onClick={() => { requireAccess(); void navigator.clipboard.writeText(spec).catch(() => setCopyError(true)); }}>Copy Layout Spec</button>
        {copyError && <output role="alert">{spec}</output>}
        {spec && <textarea aria-label="Export Layout Spec" readOnly value={spec} rows={4} />}
      </div>
    </aside>
    {!navigating && boxes.filter(b => b.rect.width > 0 && b.rect.height > 0 && b.rect.y + b.rect.height > 0 && b.rect.y < innerHeight).map(({ region, rect }) => <div key={region.id} className="dev-layout-outline" data-region={region.id} data-layout-selected={selected === region.id} style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height, clipPath: clipRegion(region, rect) }}>
      <button type="button" className="dev-layout-drag" aria-label={region.name} onPointerDown={e => start(e, region, false)} onKeyDown={e => keyboard(e, region)} onFocus={() => setSelected(region.id)}>{region.name}</button>
      {selected === region.id && <><output className="dev-layout-dimensions">{Math.round(rect.width)} × {Math.round(rect.height)} px</output><button type="button" className="dev-layout-resize" aria-label={`${region.name} · width / height`} onPointerDown={e => start(e, region, true)} onKeyDown={e => keyboard(e, region, true)}>&#x2198;</button></>}
    </div>)}
    {!navigating && guides.map((g, i) => <div key={i} className="dev-layout-guide" data-axis={g.axis} data-kind={g.kind} style={g.axis === "x" ? { left: g.value } : { top: g.value }} />)}
  </div>, document.body)}
  </>;
}
