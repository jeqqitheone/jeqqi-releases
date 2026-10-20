import { expect,test } from "vitest";
import { catalog,regionLevel } from "../src/frontend/components/DevLayout.tsx";
import { withoutNewOverlap,emptyLayout,layoutStorage,breakpoint,remember,undo,redo,initialHistory,regionKey } from "../src/frontend/utils/dev-layout.ts";
test("editable region inventory includes header, both workspaces, every screen and Settings",()=>{
 const ids=catalog.map(row=>row[0]);expect(new Set(ids).size).toBe(ids.length);
 for(const id of ["header","branding","salah-bar","account-controls","streak","getting-started","active-task","timer-session","break-wallet","work-break-ratio","session-stats","lifetime-stats","main-navigation","task-controls","period-filters","task-workspace","school-youtube","dashboard","analytics-analysis","history","task-history","timeline","settings-prayer","settings-timer","settings-personalization","settings-integrations","settings-focus"])expect(ids).toContain(id);
 expect(regionLevel("header")).toBe("major");expect(regionLevel("task-workspace")).toBe("panels");expect(regionLevel("salah-bar")).toBe("nested");
 for(const id of ["salah-bar","active-task","timer-session","break-wallet","settings-prayer","task-workspace"]){const row=catalog.find(row=>row[0]===id)!;expect(row[3]).toBeGreaterThanOrEqual(168);expect(row[4]).toBeGreaterThanOrEqual(90);}
});
test("layout collision protection allows free space, rejects new overlap, and breakpoint saves/undo are isolated",()=>{
 const origin={x:0,y:0,width:100,height:100},neighbor={x:200,y:0,width:100,height:100};
 expect(withoutNewOverlap({...origin,x:110},origin,[neighbor])).toEqual(origin);expect(withoutNewOverlap({...origin,y:120},origin,[neighbor]).y).toBe(120);
 const value=emptyLayout();value.desktop[regionKey("main/tasks","salah-bar",false)]={dx:5,dy:0,width:320,height:100};const storage=layoutStorage(()=>{},localStorage);storage.save(value);expect(storage.load()).toEqual(value);expect(storage.load().wide).toEqual({});expect([900,1200,1920].map(breakpoint)).toEqual(["narrow","desktop","wide"]);
 const history=remember(initialHistory(emptyLayout()),value);expect(undo(history).present).toEqual(emptyLayout());expect(redo(undo(history)).present).toEqual(value);
});
