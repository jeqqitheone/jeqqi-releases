import { expect,test } from "vitest";
import { PRESETS,themeVariables,contrast } from "../src/frontend/utils/personalization.ts";
import { readFileSync } from "node:fs";
test.each(Object.entries(PRESETS))("%s derives subdued, distinct, readable task surfaces",(_,colors)=>{
  const vars=themeVariables(colors);
  for(const state of ["accent-surface","accent-hover","accent-selected","danger-surface","success-surface"]){
    expect(vars[`--jeqqi-${state}`]).not.toBe(colors.accent);
    expect(contrast(vars[`--jeqqi-${state}`],vars[`--jeqqi-${state}-text`])).toBeGreaterThanOrEqual(4.5);
  }
  expect(new Set([vars["--jeqqi-accent-surface"],vars["--jeqqi-accent-hover"],vars["--jeqqi-accent-selected"]]).size).toBe(3);
});
test("custom accent and panel recompute surface and safe foreground",()=>{
 const a=themeVariables({...PRESETS.Forest,accent:"#ffffff",panel:"#ffffff"});
 const b=themeVariables({...PRESETS.Forest,accent:"#ff00ff",panel:"#000000"});
 expect(a["--jeqqi-accent-surface"]).not.toBe(b["--jeqqi-accent-surface"]);
 expect(a["--jeqqi-accent-surface-text"]).toBe("#000000");
 expect(contrast(b["--jeqqi-accent-surface"],b["--jeqqi-accent-surface-text"])).toBeGreaterThanOrEqual(4.5);
});
test("task surface rules outrank broad semantic fills in both default and custom themes",()=>{
 const css=readFileSync("src/frontend/components/task-surfaces.css","utf8");
 expect(css).toContain("--jeqqi-accent-surface");expect(css).toContain("--jeqqi-accent-selected");
 expect(css).toContain(".task-row");expect(css).toContain(".active-task-panel");expect(css).toContain(":hover");
 expect(css).not.toMatch(/background:\s*var\(--jeqqi-accent\)/);
});
