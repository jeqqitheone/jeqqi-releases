import React from "react";
import { create } from "react-test-renderer";
import { expect,test } from "vitest";
import { readFileSync } from "node:fs";
import { Button } from "../src/frontend/components/Button.tsx";
import { PRESETS, themeVariables, foreground } from "../src/frontend/utils/personalization.ts";
test.each([["primary","success"],["info","accent"],["purple","accent"],["warning","warning"],["danger","danger"],["neutral","neutral"]])("shared %s controls carry semantic %s hooks",(variant,tone)=>{
 const r=create(<Button variant={variant as "primary"} onClick={()=>{}}>Action</Button>);
 expect(r.root.findByType("button").props["data-tone"]).toBe(tone);r.unmount();
});
test("semantic colors and readable foregrounds track every preset and custom panel/accent",()=>{
 for(const colors of [...Object.values(PRESETS),{...PRESETS.Forest,panel:"#eeeeee",accent:"#660088"}]){
  const vars=themeVariables(colors);for(const key of ["panel","accent","success","warning","danger"] as const){expect(vars["--jeqqi-"+key]).toBe(colors[key]);expect(vars["--jeqqi-"+key+"-text"]).toBe(foreground(colors[key]));}
 }
});
test("all semantic controls and retained structural bars share theme-aware interaction states",()=>{
 const css=readFileSync("src/frontend/components/interactive-theme.css","utf8")+readFileSync("src/frontend/components/task-surfaces.css","utf8");
 for(const hook of ["data-tone","task-complete","check-in-fire","task-create > summary","wallet-clear-button","productivity-nav","focus-mode-status","school-youtube-access","focus-visible",":hover",":active",":disabled",'aria-pressed="true"'])expect(css).toContain(hook);
 expect(css).toContain("summary::marker");expect(css).toContain('content: ""');
 for(const path of ["src/frontend/index.tsx","src/frontend/settings.tsx"])expect(readFileSync(path,"utf8")).toContain('import "./components/interactive-theme.css"');
});

test("shared History tabs expose selected theme state without changing navigation", async()=>{
 const {Tabs}=await import("../src/frontend/components/ui/Tabs.tsx");const changes:string[]=[];
 const r=create(<Tabs tabs={[{id:"summary",label:"Summary"},{id:"timeline",label:"Timeline"}]} activeTab="summary" variant="pill" onTabChange={id=>changes.push(id)}/>);
 const buttons=r.root.findAllByType("button");expect(buttons.map(n=>n.props["aria-pressed"])).toEqual([true,false]);
 buttons[1].props.onClick();expect(changes).toEqual(["timeline"]);r.unmount();
});
