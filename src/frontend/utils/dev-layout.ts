import { assertLocal } from "./local-records.ts";

export type Breakpoint = "narrow" | "desktop" | "wide";
export interface Size { width: number; height: number }
export interface Rect extends Size { x: number; y: number }
export interface Override { dx: number; dy: number; width: number | null; height: number | null }
export interface Layout { version: 1; narrow: Record<string, Override>; desktop: Record<string, Override>; wide: Record<string, Override> }
export interface Guide { axis: "x" | "y"; value: number; kind: "edge" | "gap" }
export interface History { past: Layout[]; present: Layout; future: Layout[] }
export const LAYOUT_KEY = "jeqqi.dev.layout.v1";
export const breakpoint = (width: number): Breakpoint => width < 960 ? "narrow" : width < 1600 ? "desktop" : "wide";
export const emptyLayout = (): Layout => ({ version: 1, narrow: {}, desktop: {}, wide: {} });
export const initialHistory = (present: Layout): History => ({ past: [], present, future: [] });
export const remember = (h: History, next: Layout): History => JSON.stringify(next) === JSON.stringify(h.present) ? h : { past: [...h.past, h.present], present: next, future: [] };
export const undo = (h: History): History => h.past.length === 0 ? h : { past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future] };
export const redo = (h: History): History => h.future.length === 0 ? h : { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
export function bounded(r: Rect, view: Size): Rect {
  const width = Math.min(r.width, view.width), height = Math.min(r.height, view.height);
  return { width, height, x: clamp(r.x, 0, view.width - width), y: clamp(r.y, 0, view.height - height) };
}
export function constrained(r: Rect, area: Rect): Rect {
  const fitted = bounded({ ...r, x: r.x - area.x, y: r.y - area.y }, area);
  return { ...fitted, x: fitted.x + area.x, y: fitted.y + area.y };
}
export function guided(r: Rect, others: Rect[], view: Size, snap: boolean): { rect: Rect; guides: Guide[] } {
  let rect = { ...r, x: snap ? Math.round(r.x / 8) * 8 : r.x, y: snap ? Math.round(r.y / 8) * 8 : r.y };
  const guides: Guide[] = [];
  for (const axis of ["x", "y"] as const) {
    const extent = axis === "x" ? "width" : "height", cross = axis === "x" ? "y" : "x", across = axis === "x" ? "height" : "width";
    const edges = [0, view[extent] / 2, view[extent], ...others.flatMap(n => [n[axis], n[axis] + n[extent] / 2, n[axis] + n[extent]])];
    const gaps = others.flatMap(a => others.filter(b => b[axis] > a[axis] + a[extent] && b[axis] - a[axis] - a[extent] <= 128 && b[cross] < a[cross] + a[across] && a[cross] < b[cross] + b[across]).map(b => b[axis] - a[axis] - a[extent]));
    const candidates = [
      ...edges.flatMap(value => [0, rect[extent] / 2, rect[extent]].map(offset => ({ delta: value - rect[axis] - offset, value, kind: "edge" as const }))),
      ...gaps.flatMap(gap => others.flatMap(n => [n[axis] + n[extent] + gap, n[axis] - gap - rect[extent]].map(value => ({ delta: value - rect[axis], value, kind: "gap" as const })))),
    ].filter(c => Math.abs(c.delta) <= 6).sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta));
    const best = candidates[0];
    rect = { ...rect, [axis]: rect[axis] + (best?.delta ?? 0) };
    guides.push(...candidates.slice(0, 1).map(c => ({ axis, value: c.value, kind: c.kind })));
  }
  return { rect: bounded(rect, view), guides };
}
export function validateLayout(value: unknown): asserts value is Layout {
  assertLocal(value !== null && typeof value === "object");
  const layout = value as Layout;
  assertLocal(layout.version === 1 && Object.keys(layout).sort().join() === "desktop,narrow,version,wide");
  for (const key of ["narrow", "desktop", "wide"] as const) {
    assertLocal(layout[key] !== null && typeof layout[key] === "object" && !Array.isArray(layout[key]));
    for (const [id, item] of Object.entries(layout[key])) {
      assertLocal(/^[a-z][a-z0-9-]{0,63}$/.test(id) && item !== null && typeof item === "object");
      assertLocal(Object.keys(item).sort().join() === "dx,dy,height,width");
      assertLocal([item.dx, item.dy].every(n => Number.isFinite(n) && Math.abs(n) <= 16384));
      assertLocal([item.width, item.height].every(n => n === null || Number.isFinite(n) && n >= 8 && n <= 16384));
    }
  }
}
export function layoutStorage(requireAccess: () => void, storage: Pick<Storage, "getItem" | "setItem">) {
  return {
    load(): Layout { requireAccess(); const raw = storage.getItem(LAYOUT_KEY); const value: unknown = raw === null ? emptyLayout() : JSON.parse(raw); validateLayout(value); return migrateLayout(value); },
    save(value: Layout) { requireAccess(); validateLayout(value); storage.setItem(LAYOUT_KEY, JSON.stringify(value)); },
  };
}
export interface RegionSpec extends Rect { id: string; name: string; parent: string; display: string; gap: string; alignment: string }
// Offsets supplement coded Grid/Flex flow; the export records measured geometry, not production defaults.
export const exportLayout = (layout: Layout, current: Breakpoint, viewport: Size, regions: RegionSpec[], screen: Screen = "main/tasks") => JSON.stringify({ version: 1, screen, breakpoint: current, viewport,
  regions: regions.map(r => ({ ...r, xPercent: Math.round(r.x / viewport.width * 10000) / 100, yPercent: Math.round(r.y / viewport.height * 10000) / 100, widthPercent: Math.round(r.width / viewport.width * 10000) / 100, heightPercent: Math.round(r.height / viewport.height * 10000) / 100 })), overrides: layout }, null, 2);

export type Screen = "main/tasks" | "main/dashboard" | "main/analytics" | "main/history" | "main/task-history" | "main/timeline" | "focus" | "settings";
export const SCREEN_NAMES: Record<Screen, string> = {
  "main/tasks": "Main · Tasks", "main/dashboard": "Main · Dashboard", "main/analytics": "Main · Analytics",
  "main/history": "Main · History", "main/task-history": "Main · Task history", "main/timeline": "Main · Timeline", focus: "Focus Mode", settings: "Settings",
};
export const regionKey = (screen: Screen, id: string, shared = false) => shared ? id : screen.replace("/", "-") + "--" + id;
export const resetScreen = (layout: Layout, current: Breakpoint, screen: Screen): Layout => ({ ...layout, [current]: Object.fromEntries(Object.entries(layout[current]).filter(([key]) => !key.startsWith(screen.replace("/", "-") + "--"))) });
const legacyKeys = Object.fromEntries([
  ["task-workspace", "main/tasks"], ["dashboard", "main/dashboard"],
  ...["analytics-glance", "analytics-work", "analytics-break", "analytics-tasks"].map(id => [id, "main/analytics"]),
  ...["settings-timer", "settings-notifications", "settings-personalization", "settings-updates", "settings-data", "settings-profile", "settings-advanced", "settings-cold-turkey"].map(id => [id, "settings"]),
].map(([id, screen]) => [id, regionKey(screen as Screen, id)]));
export const migrateLayout = (layout: Layout): Layout => ({ version: 1, ...Object.fromEntries((["narrow", "desktop", "wide"] as const).map(bp => {
  const entries = Object.entries(layout[bp]).map(([id, value]) => [legacyKeys[id] ?? id, value] as const);
  assertLocal(new Set(entries.map(([id]) => id)).size === entries.length);
  return [bp, Object.fromEntries(entries)];
})) } as Layout);
export interface EditorSession { editing: boolean; expanded: boolean; position: { x: number; y: number } | null }
export const EDITOR_SESSION_KEY = "jeqqi.dev.layout.session.v1";
export function editorSessionStorage(requireAccess: () => void, storage: Pick<Storage, "getItem" | "setItem">) {
  const validate = (s: EditorSession) => {
    assertLocal(s !== null && typeof s === "object" && Object.keys(s).sort().join() === "editing,expanded,position");
    assertLocal(typeof s.editing === "boolean" && typeof s.expanded === "boolean");
    assertLocal(s.position === null || typeof s.position === "object" && Object.keys(s.position).sort().join() === "x,y" && [s.position.x, s.position.y].every(Number.isFinite));
  };
  return {
    load(): EditorSession { requireAccess(); const raw = storage.getItem(EDITOR_SESSION_KEY), value = raw === null ? { editing: false, expanded: true, position: null } : JSON.parse(raw); validate(value); return value; },
    save(value: EditorSession) { requireAccess(); validate(value); storage.setItem(EDITOR_SESSION_KEY, JSON.stringify(value)); },
  };
}
