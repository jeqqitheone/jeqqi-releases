import React from "react";
import { act,create } from "react-test-renderer";
import { expect,test,vi } from "vitest";
import { readFileSync } from "node:fs";
import { createPortal } from "react-dom";
import { ManualAccounting } from "../src/frontend/components/ManualAccounting.tsx";
import { productivity,timer } from "./fixtures.ts";
import { suspendLayoutControls } from "../src/frontend/components/DevLayout.tsx";

vi.mock("react-dom",()=>({createPortal:vi.fn((element:React.ReactNode)=>element)}));

test("both desktop windows delegate internal task drag/drop to the webview",()=>{
 for(const file of ["src-tauri/tauri.conf.json","src-tauri/tauri.dev.conf.json"]){
  const config=JSON.parse(readFileSync(file,"utf8"));
  expect(config.app.windows[0].dragDropEnabled).toBe(false);
 }
});

test("the desktop timer column stays in flow and utility cards use a tighter explicit grid",()=>{
 const css=readFileSync("src/frontend/components/continuation-layout.css","utf8"),header=readFileSync("src/frontend/components/header-utilities.css","utf8");
 expect(css).not.toMatch(/\.main-layout > \.working-column \{[^}]*overflow:\s*auto/);
 expect(css).toMatch(/\.main-layout > \.working-column \{[^}]*overflow:\s*visible/);
 expect(header).toContain("--utility-tile-size:7rem");
 expect(header).toContain("grid-template-rows:auto minmax(0,1fr) auto");
});

test("valid Work confirmation is portaled outside panel containment and above Dev utility panels",()=>{
 const body={};vi.stubGlobal("document",{body});const apply=vi.fn();let app:ReturnType<typeof create>;
 act(()=>{app=create(<ManualAccounting store={productivity()} timerState={timer()} now={Date.now()} onApply={apply}/>);});
 act(()=>app!.root.findAllByType("button").find(node=>node.props.children==="Adjust Time")!.props.onClick());
 act(()=>app!.root.findByProps({"aria-label":"Duration"}).props.onChange({target:{value:"25m"}}));
 act(()=>app!.root.findByProps({"aria-label":"Adjust Time entry"}).props.onSubmit({preventDefault:vi.fn()}));
 expect(createPortal).toHaveBeenCalledWith(expect.anything(),body);
 const confirm=app!.root.findAllByType("button").find(node=>node.props.children==="Confirm")!;
 expect(confirm.props.disabled).toBe(false);expect(confirm.props.type).toBe("submit");
 act(()=>app!.root.findByProps({"aria-label":"Manual accounting preview"}).props.onSubmit({preventDefault:vi.fn()}));
 expect(apply).toHaveBeenCalledOnce();expect(app!.root.findAllByProps({"aria-label":"Manual accounting preview"})).toHaveLength(0);
 act(()=>app!.unmount());
 const css=readFileSync("src/frontend/style.css","utf8");
 const overlay=Number(css.match(/\.workspace-overlay \{[^}]*z-index:\s*(\d+)/)![1]);
 const dev=readFileSync("src/frontend/components/dev-wallet-test.css","utf8");
 expect(overlay).toBeGreaterThan(Number(dev.match(/z-index:\s*(\d+)/)![1]));
});

test("failed confirmation retains the editable transaction and shows its reason",()=>{
 vi.stubGlobal("document",{body:{}});let app:ReturnType<typeof create>;
 act(()=>{app=create(<ManualAccounting store={productivity()} timerState={timer()} now={Date.now()} onApply={()=>{throw new Error("The recorded interval changed. Review the adjustment.");}}/>);});
 act(()=>app!.root.findAllByType("button").find(node=>node.props.children==="Adjust Time")!.props.onClick());
 act(()=>app!.root.findByProps({"aria-label":"Duration"}).props.onChange({target:{value:"25m"}}));
 act(()=>app!.root.findByProps({"aria-label":"Adjust Time entry"}).props.onSubmit({preventDefault:vi.fn()}));
 const confirm=app!.root.findAllByType("button").find(node=>node.props.children==="Confirm")!;
 const preventDefault=vi.fn();act(()=>confirm.props.onClick({preventDefault}));expect(preventDefault).toHaveBeenCalledOnce();
 expect(app!.root.findByProps({role:"alert"}).children.join("")).toContain("The recorded interval changed");
 expect(app!.root.findByProps({"aria-label":"Manual accounting preview"})).toBeDefined();
 act(()=>app!.root.findAllByType("button").find(node=>node.props.children==="Cancel")!.props.onClick());
 expect(app!.root.findByProps({"aria-label":"Duration"}).props.value).toBe("25m");act(()=>app!.unmount());
});

test("layout editing explicitly suspends reorder controls and restores their original Manual-sort state",()=>{
 const attrs=new Map<string,string>([["draggable","true"],["title","Drag to reorder"]]);
 const handle={inert:false,matches:()=>true,getAttribute:(key:string)=>attrs.get(key)??null,setAttribute:(key:string,value:string)=>attrs.set(key,value),removeAttribute:(key:string)=>attrs.delete(key)};
 const restore=suspendLayoutControls([handle as unknown as HTMLElement]);
 expect(handle.inert).toBe(true);expect(attrs.has("disabled")).toBe(true);expect(attrs.get("draggable")).toBe("false");expect(attrs.get("title")).toContain("Edit Layout is active");
 restore();expect(handle.inert).toBe(false);expect(attrs.has("disabled")).toBe(false);expect(attrs.get("draggable")).toBe("true");
});
