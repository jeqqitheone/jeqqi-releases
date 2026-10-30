import React from "react";
import { act,create } from "react-test-renderer";
import { expect,test,vi } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { HelpText } from "../src/frontend/components/HelpText.tsx";
import { AccountControl } from "../src/frontend/components/AccountControl.tsx";
import { SpotlightTutorial } from "../src/frontend/components/SpotlightTutorial.tsx";
import { LoginForm } from "../src/frontend/components/LoginForm.tsx";

vi.mock("../src/frontend/utils/auth.ts",()=>({getOnlineAuthStatus:async()=>({emailConfigured:false}),logout:vi.fn(),requestEmailChange:vi.fn(),requestMagicLink:vi.fn()}));
vi.mock("../src/frontend/components/SpotlightTutorial.tsx",()=>({SpotlightTutorial:()=>null}));
const css=(name:string)=>readFileSync(`src/frontend/components/${name}.css`,"utf8");

test("utility row follows the final Getting Started, Log in, Settings order",()=>{
 const source=readFileSync("src/frontend/index.tsx","utf8");
 const row=source.slice(source.indexOf('<div className="header-controls'),source.indexOf('\n',source.indexOf('<div className="header-controls')));
 expect(row.indexOf("<HelpText")).toBeLessThan(row.indexOf("<AccountControl"));
 expect(row.indexOf("<AccountControl")).toBeLessThan(row.indexOf("<SettingsLink"));
 expect(source.indexOf("<HelpText")).toBeLessThan(source.indexOf('<div className="header-extras'));
 expect(source.match(/<HelpText\b/g)).toHaveLength(1);
 expect(source.match(/<AccountControl\b/g)).toHaveLength(1);
});

test("restored header controls preserve separate login and tutorial actions",async()=>{
 const active=vi.fn();let renderer:ReturnType<typeof create>;
 act(()=>{renderer=create(<><AccountControl/><HelpText onActiveChange={active}/></>);});
 const [login,help]=renderer!.root.findAllByType("button");
 expect(login.children).toEqual(["Log in"]);expect(help.children).toEqual(["Getting Started"]);
 expect(help.props.className).toBe("header-action tutorial-launch");
 act(()=>help.props.onClick());expect(active).toHaveBeenCalledWith(true);
 expect(renderer!.root.findAllByType(SpotlightTutorial)).toHaveLength(1);
 await act(async()=>login.props.onClick());
 expect(renderer!.root.findAllByType(LoginForm)).toHaveLength(1);
 expect(renderer!.root.findAllByType(SpotlightTutorial)).toHaveLength(1);
 act(()=>renderer!.unmount());
});

test("restored Salah typography remains independent of panel width",()=>{
 expect(css("salah")).toContain("font-size:.8rem");
 expect(css("salah")).not.toContain("2cqi");
 expect(css("salah")).toContain("white-space:nowrap");
 expect(css("salah")).toContain("grid-template-columns:repeat(5,minmax(0,1fr)) auto");
 expect(css("salah")).toContain(".salah-next { grid-column:6");
});

test("restored branding keeps its original square logo without wordmark containment",()=>{
 const brand=css("branding");
 expect(brand).not.toContain("container:wordmark");
 expect(brand).toContain("width: 40px; height: 40px");expect(brand).toContain("object-fit: contain");
 expect(brand).not.toMatch(/transform\s*:/);
});

test("restoration preserves original branding, utilities and Salah bar while allowing the requested lock presentation",()=>{
 const utility=css("header-utilities");
 expect(utility).toContain("--utility-tile-size:7rem");
 expect(utility).not.toContain("--utility-tile-height");
 expect(utility).toContain("grid-template-columns:repeat(2,var(--utility-tile-size))");
 expect(utility).toContain("block-size:var(--utility-tile-size)");
 expect(utility).toContain("font-size:1.9rem");
 expect(utility).toContain(".calendar-tile-weekday { font-size:.6rem; }");
 expect(utility).toContain("grid-template-rows:auto minmax(0,1fr) auto");
 const hashes={branding:"b16fc31e19f13c2570909baef4fd044fd4b38732995238d64482fc526c01fdbb","header-utilities":"dd7f43eb76c60b03cf41d554d23fee0ec2d5f86e66ab9d3a7df7dad53635bc3a"};
 for(const [name,hash] of Object.entries(hashes))expect(createHash("sha256").update(readFileSync(`src/frontend/components/${name}.css`)).digest("hex")).toBe(hash);
 const salah=css("salah").replaceAll("\r\n","\n");
 expect(createHash("sha256").update(salah.slice(salah.indexOf(".salah-bar {"))).digest("hex")).toBe("7670c9f3b141fae9f6fd7ebdbce308f426884f642a5efbb89e4c843bcfe03751");
});
