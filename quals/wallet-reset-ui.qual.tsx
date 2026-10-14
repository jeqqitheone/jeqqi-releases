import React from "react";
import { act, create } from "react-test-renderer";
import { expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { WalletResetSettings } from "../src/frontend/components/WalletResetSettings.tsx";
import { DevWalletResetTest } from "../src/frontend/components/DevWalletResetTest.tsx";
import { simulateWalletReset } from "../src/frontend/utils/dev-wallet-reset.ts";
import { loadProductivity } from "../src/frontend/utils/productivity.ts";

test("settings default to Never, preserve the wallet and save a future custom schedule",()=>{
 let app!:ReturnType<typeof create>;act(()=>{app=create(<WalletResetSettings/>);});
 try {
  const select=()=>app.root.findAllByType("select").find(node=>node.props["aria-label"]==="Break Wallet Auto-Reset")!;expect(select().props.value).toBe("never");
  act(()=>select().props.onChange({target:{value:"custom"}}));
  act(()=>app.root.findByProps({"aria-label":"Every"}).props.onChange({target:{value:"3"}}));
  act(()=>app.root.findByType("form").props.onSubmit({preventDefault:vi.fn()}));
  const policy=loadProductivity().walletReset!;expect(policy.schedule).toMatchObject({type:"custom",amount:3,unit:"days"});
  expect(+new Date(policy.nextReset!)).toBeGreaterThan(Date.now());expect(policy.events).toEqual([]);
  expect(JSON.stringify(app.toJSON())).toContain("Next reset");expect(JSON.stringify(app.toJSON())).toContain("Break Debt is not cleared.");
  act(()=>select().props.onChange({target:{value:"weekly"}}));expect(app.root.findByProps({"aria-label":"Reset day"}).props.value).toBe(0);
 } finally {act(()=>app.unmount());}
});
test.each(["daily","weekly","biweekly","monthly","custom"] as const)("synthetic %s reset changes only preview data",preset=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",true);const guard=vi.fn(),before=JSON.stringify(localStorage);const r=simulateWalletReset(guard,preset,30);
 expect(guard).toHaveBeenCalledOnce();expect(r.after).toBe(3);expect(r.eventGenerated).toBe(true);expect(JSON.stringify(localStorage)).toBe(before);
 expect(localStorage.getItem("thirdtimer_productivity_v1")).toBeNull();
});

test("an incomplete time field can be edited while switching presets without crashing or saving",()=>{
 let app!:ReturnType<typeof create>;act(()=>{app=create(<WalletResetSettings/>);});
 try {
  const select=()=>app.root.findAllByType("select").find(node=>node.props["aria-label"]==="Break Wallet Auto-Reset")!;
  act(()=>select().props.onChange({target:{value:"daily"}}));
  act(()=>app.root.findByProps({"aria-label":"Reset time"}).props.onChange({target:{value:""}}));
  expect(()=>act(()=>select().props.onChange({target:{value:"weekly"}}))).not.toThrow();
  expect(app.root.findByProps({"aria-label":"Reset time"}).props.required).toBe(true);
  expect(app.root.findByProps({"aria-label":"Reset time"}).props.value).toBe("");expect(loadProductivity().walletReset).toBeUndefined();
 } finally {act(()=>app.unmount());}
});
test.each([0,-30])("synthetic wallet %s generates no meaningless history",balance=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",true);const r=simulateWalletReset(()=>{},"daily",balance,true);expect(r.after).toBe(balance);expect(r.eventGenerated).toBe(false);
});
test("production invocation is rejected before any preview or storage write",()=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",false);const guard=vi.fn();expect(()=>simulateWalletReset(guard,"daily",30)).toThrow();expect(guard).not.toHaveBeenCalled();
});
test("Dev surface previews all approved cases without calling ordinary accounting persistence",()=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",true);let app!:ReturnType<typeof create>;act(()=>{app=create(<DevWalletResetTest requireAccess={()=>{}}/>);});
 try {
  const buttons=app.root.findAllByType("button");expect(buttons.some(b=>b.children.join("")==="+30m")).toBe(true);
  for(const balance of ["+30m","0m","-30m"]){act(()=>buttons.find(b=>b.children.join("")===balance)!.props.onClick());act(()=>buttons.find(b=>b.children.join("")==="Daily reset boundary")!.props.onClick());expect(app.root.findAllByType("dd")[2].children.join("")).toBe(balance==="-30m"?"-30m":balance==="+30m"?"3m":"0m");}
  expect(localStorage.length).toBe(0);
 } finally {act(()=>app.unmount());}
 const source=readFileSync("src/frontend/components/DevFeatureTests.tsx","utf8");expect(source).toContain("<DevWalletResetTest requireAccess={requireAccess}/>");
 const css=readFileSync("src/frontend/components/wallet-reset.css","utf8");expect(css).toContain("minmax(0, 1fr)");expect(css).toContain(":focus-visible");expect(css).toContain("--jeqqi-panel");
 const devCss=readFileSync("src/frontend/components/dev-wallet-reset.css","utf8");expect(devCss).toContain('button[aria-pressed="true"]');expect(devCss).toContain(":focus-visible");
});
