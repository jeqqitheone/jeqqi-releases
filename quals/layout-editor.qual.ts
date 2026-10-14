import { expect, test } from "vitest";
import { breakpoint, bounded, constrained, guided, initialHistory, remember, undo, redo, validateLayout, exportLayout, emptyLayout, layoutStorage, LAYOUT_KEY, editorSessionStorage, EDITOR_SESSION_KEY, migrateLayout, regionKey, resetScreen, type Screen } from "../src/frontend/utils/dev-layout.ts";

test("layout breakpoints distinguish narrow, normal and wide desktops", () => {
  expect([640,1000,1920].map(breakpoint)).toEqual(["narrow", "desktop", "wide"]);
});
test("drag bounds keep the region inside the viewport without changing its model", () => {
  expect(bounded({x:-100,y:900,width:200,height:100},{width:640,height:560})).toEqual({x:0,y:460,width:200,height:100});
});

test("scroll-container bounds prevent moving content into clipped areas or adding horizontal overflow", () => {
  expect(constrained({x:430,y:120,width:260,height:120},{x:8,y:100,width:500,height:500})).toEqual({x:248,y:120,width:260,height:120});
  expect(constrained({x:-30,y:80,width:700,height:700},{x:8,y:100,width:500,height:500})).toEqual({x:8,y:100,width:500,height:500});
});
test("grid snapping, edges, centers and equal neighbor gaps produce guides", () => {
  const view={width:1000,height:760}, neighbors=[{x:100,y:100,width:200,height:100},{x:320,y:100,width:200,height:100}];
  expect(guided({x:123,y:121,width:100,height:80},[],view,true).rect.x).toBe(120);
  expect(guided({x:97,y:202,width:100,height:80},neighbors,view,false).guides.length).toBeGreaterThan(0);
  const gap=guided({x:541,y:100,width:100,height:80},neighbors,view,false);
  expect(gap.rect.x).toBe(540);expect(gap.guides.some(g=>g.kind==="gap")).toBe(true);
});
test("undo and redo keep breakpoint-specific operations separate", () => {
  const layout=emptyLayout(), changed={...layout,desktop:{timer:{dx:8,dy:16,width:320,height:200}}};
  const h=remember(initialHistory(layout),changed);
  expect(undo(h).present).toEqual(layout);expect(redo(undo(h)).present).toEqual(changed);
  expect(remember(h,changed)).toBe(h);expect(changed.narrow).toEqual({});
});
test("invalid saved layout fails explicitly rather than normalizing inputs", () => {
  expect(()=>validateLayout({version:1,narrow:{},desktop:{timer:{dx:NaN,dy:0,width:null,height:null}},wide:{}})).toThrow();
  expect(()=>validateLayout({version:1,narrow:{},desktop:{timer:{dx:0,dy:0,width:-1,height:null}},wide:{}})).toThrow();
  expect(()=>validateLayout({...emptyLayout(),version:2})).toThrow();
});
test("layout export records region, viewport, parent model and responsive overrides", () => {
  const spec=JSON.parse(exportLayout(emptyLayout(),"desktop",{width:1000,height:760},[{id:"timer",name:"Timer / Session",x:8,y:64,width:440,height:280,display:"grid",parent:"main",gap:"8px",alignment:"stretch"}]));
  expect(spec.breakpoint).toBe("desktop");expect(spec.regions[0]).toMatchObject({id:"timer",width:440,x:8,gap:"8px",display:"grid"});
  expect(spec.regions[0].widthPercent).toBe(44);expect(spec.overrides).toEqual(emptyLayout());
});

test("layout persistence uses one isolated key and rechecks its capability before every read or write", () => {
  let allowed = true;
  const values = new Map([["jeqqi.timerState", "unchanged"], ["thirdtimer_productivity_v1", "unchanged"]]);
  const storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } };
  const guarded = layoutStorage(() => { expect(allowed).toBe(true); }, storage);
  expect(guarded.load()).toEqual(emptyLayout());
  const layout = { ...emptyLayout(), desktop: { timer: { dx: 10, dy: 20, width: 400, height: 260 } } };
  guarded.save(layout); expect(guarded.load()).toEqual(layout);
  expect([...values.keys()]).toEqual(["jeqqi.timerState", "thirdtimer_productivity_v1", LAYOUT_KEY]);
  expect(values.get("jeqqi.timerState")).toBe("unchanged"); expect(values.get("thirdtimer_productivity_v1")).toBe("unchanged");
  allowed = false;
  expect(() => guarded.load()).toThrow(); expect(() => guarded.save(emptyLayout())).toThrow();
  expect(JSON.parse(values.get(LAYOUT_KEY)!)).toEqual(layout);
});

test("screen overrides and resets isolate workspaces while sharing the main shell", async () => {
  const { regionKey, resetScreen, migrateLayout } = await import("../src/frontend/utils/dev-layout.ts");
  const entry = { dx: 8, dy: 10, width: 400, height: 260 };
  const tasks = regionKey("main/tasks", "task-workspace"), dashboard = regionKey("main/dashboard", "task-workspace");
  expect(tasks).not.toBe(dashboard);
  expect(regionKey("main/tasks", "timer-session", true)).toBe(regionKey("main/dashboard", "timer-session", true));
  const layout = { ...emptyLayout(), desktop: { [tasks]: entry, [dashboard]: entry, "timer-session": entry } };
  const reset = resetScreen(layout, "desktop", "main/tasks");
  expect(reset.desktop[tasks]).toBeUndefined(); expect(reset.desktop[dashboard]).toEqual(entry); expect(reset.desktop["timer-session"]).toEqual(entry);
  expect(migrateLayout({ ...emptyLayout(), desktop: { "task-workspace": entry } }).desktop[tasks]).toEqual(entry);
  const spec=JSON.parse(exportLayout(layout,"desktop",{width:1000,height:760},[],"main/dashboard"));
  expect(spec.screen).toBe("main/dashboard"); expect(spec.overrides.desktop[tasks]).toEqual(entry);
});

test.each(["main/tasks", "main/dashboard", "main/analytics", "main/history", "main/task-history", "main/timeline", "focus", "settings"] as Screen[])("%s reset leaves other screens, shared shell and other breakpoints intact", screen => {
  const entry = { dx: 8, dy: 10, width: 400, height: 260 };
  const key = regionKey(screen, "panel"), other = regionKey(screen === "settings" ? "main/tasks" : "settings", "panel");
  const layout = { ...emptyLayout(), desktop: { [key]: entry, [other]: entry, "timer-session": entry }, wide: { [key]: entry } };
  expect(resetScreen(layout, "desktop", screen)).toEqual({ ...layout, desktop: { [other]: entry, "timer-session": entry } });
  validateLayout(layout);
});

test("legacy layout migration is idempotent and refuses ambiguous colliding keys", () => {
  const entry = { dx: 1, dy: 2, width: null, height: null };
  const old = { ...emptyLayout(), desktop: { "task-workspace": entry, "timer-session": entry } };
  const migrated = migrateLayout(old);
  expect(migrateLayout(migrated)).toEqual(migrated);
  expect(migrated.desktop["timer-session"]).toEqual(entry);
  expect(() => migrateLayout({ ...old, desktop: { ...old.desktop, "main-tasks--task-workspace": entry } })).toThrow();
});

test("editor session restores only editing, collapse and toolbar position across page navigation", () => {
  let allowed = true;
  const values = new Map([["jeqqi.timerState", "unchanged"]]);
  const storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } };
  const guarded = editorSessionStorage(() => { expect(allowed).toBe(true); }, storage);
  expect(guarded.load()).toEqual({ editing: false, expanded: true, position: null });
  const session = { editing: true, expanded: false, position: { x: 10, y: 20 } };
  guarded.save(session); expect(guarded.load()).toEqual(session);
  expect([...values.keys()]).toEqual(["jeqqi.timerState", EDITOR_SESSION_KEY]);
  expect(values.get("jeqqi.timerState")).toBe("unchanged");
  expect(() => guarded.save({ ...session, position: { x: NaN, y: 20 } })).toThrow();
  allowed = false; expect(() => guarded.load()).toThrow(); expect(() => guarded.save(session)).toThrow();
});
