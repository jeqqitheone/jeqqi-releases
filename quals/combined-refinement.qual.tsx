import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {afterEach,expect,test,vi} from "vitest";
import {readFileSync} from "node:fs";
import {ActionButtons} from "../src/frontend/components/ActionButtons.tsx";
import {TimerDisplay} from "../src/frontend/components/TimerDisplay.tsx";
import {TimerContainer} from "../src/frontend/components/TimerContainer.tsx";
import {breakBudget} from "../src/frontend/utils/timer-policy.ts";
import {timer,productivity} from "./fixtures.ts";
vi.mock("../src/frontend/components/AdaptivePrompt.tsx",()=>({AdaptivePrompt:()=>null}));
const mounted:ReactTestRenderer[]=[];
afterEach(()=>act(()=>mounted.splice(0).forEach(r=>r.unmount())));
const props=()=>({state:timer({mode:"paused"}),onStartWork:vi.fn(),onTakeBreak:vi.fn(),onResumeWork:vi.fn(),onPause:vi.fn(),onPauseTracking:vi.fn(),onResumePausedWork:vi.fn(),onOffDuty:vi.fn(),onResumeOffDuty:vi.fn(),tasks:productivity().tasks,activeTaskId:null,onTaskChange:vi.fn(),onboarding:{has:()=>true,isTipVisible:()=>false} as any});
const render=(element:React.ReactElement)=>{let r!:ReactTestRenderer;act(()=>{r=create(element)});mounted.push(r);return r;};
test.each(["paused","working","breaking","tracking_paused"] as const)("Away transition is absent only while already Away: %s",mode=>{
 const p=props();p.state.mode=mode;const r=render(<ActionButtons {...p}/>);const lower=r.root.findByProps({className:"session-controls"});
 expect(lower.findAllByType("button").map(b=>b.props.children)).toEqual(mode==="paused"?["Pause Tracking","End Session"]:["Away","Pause Tracking","End Session"]);
 mode==="paused"&&expect(JSON.stringify(r.toJSON())).toContain("Resume Work");
});
test("positive wallet help describes the wallet without falsely asserting current debt",()=>{
 const r=render(<TimerDisplay {...props()} currentSessionTime={0} savedBreakMinutes={10} formatTime={()=>"0:00"} formatMinutes={()=>"10m"}/>);
 expect(JSON.stringify(r.toJSON())).not.toContain("You used more break time than you had earned");
 expect(r.root.findByProps({"data-state":"available"})).toBeDefined();
});

test("wallet presentation uses current time on a parent render rather than an older interval sample",()=>{
 vi.useFakeTimers();const at=Date.now();vi.setSystemTime(at);
 const p=props();p.state=timer({mode:"breaking",savedBreakMinutes:1/60,breakStartTime:at,...breakBudget(1/60,1/60,0,at,0)});
 const element=(label:string)=><TimerContainer {...p} setState={vi.fn()} showNotification={vi.fn()} walletControls={<span>{label}</span>}/>;
 try {
  const r=render(element("before"));expect(r.root.findByType(TimerDisplay).props.savedBreakMinutes).toBeCloseTo(1/60);
  vi.setSystemTime(at+2000);act(()=>r.update(element("after")));
  expect(r.root.findByType(TimerDisplay).props.savedBreakMinutes).toBeCloseTo(-1/60);
 } finally {vi.useRealTimers();}
});
test("Active Task has natural height and freeform sizing no longer rewrites intrinsic heights",()=>{
 const css=readFileSync("src/frontend/style.css","utf8"),editor=readFileSync("src/frontend/utils/freeform-dom.ts","utf8");
 expect(css).not.toContain("max-height: min(40dvh, 100%)");
 expect(editor).toContain('height:`${canvas.height}px`');
 expect(editor).not.toContain('intrinsic ? "auto"');
});
test("Settings uses page scrolling and natural masonry card heights with 3/2/1 columns",()=>{
 const css=readFileSync("src/frontend/components/settings-layout.css","utf8");
 expect(css).toContain("display:grid");expect(css).toContain("repeat(auto-fit,minmax(min(100%,22rem),1fr))");expect(css).toContain("grid-template-columns:repeat(3,minmax(0,1fr))");
 expect(css).toContain("align-items:start");expect(css).toContain("overflow:visible");
 expect(css).not.toMatch(/overflow(?:-y)?\s*:\s*(auto|scroll)/);
 const settings=readFileSync("src/frontend/settings.tsx","utf8");expect(settings).not.toContain('className="settings-right-column"');
});
test("dialog design system themes surfaces, forms, semantics, backdrop and selected actions together",()=>{
 const css=readFileSync("src/frontend/components/dialog-theme.css","utf8");
 for(const selector of [".overlay-panel",".task-create-panel",".task-browser-popover",".tutorial-popover",".away-reason-popover",".task-detail-content"]){expect(css).toContain(selector);}
 for(const token of ["--dialog-panel","--dialog-text","--dialog-border","--dialog-backdrop","--jeqqi-accent","--control-tone"]){expect(css).toContain(token);}
 expect(css).toContain('[aria-pressed="true"]');expect(css).toContain(":focus-visible");
});
test("production utility controls retain account and gear while Focus belongs to the main workspace",()=>{
 const src=readFileSync("src/frontend/index.tsx","utf8");const a=src.indexOf('<div className="header-controls');const b=src.indexOf('<div className="header-brand',a);const group=src.slice(a,b);
 expect(group.indexOf("<HelpText")).toBeLessThan(group.indexOf("<AccountControl"));expect(src.match(/<HelpText\b/g)).toHaveLength(1);
 expect(group.indexOf("<AccountControl")).toBeLessThan(group.indexOf("<SettingsLink"));expect(group).not.toContain('className="main-focus-control');expect(src.indexOf('className="main-focus-control')).toBeLessThan(src.indexOf('className="main-layout"'));
});


test("debt notice reserves task-column space and owns its muted semantic alert surface",()=>{
 const css=readFileSync("src/frontend/components/economy-notices.css","utf8"), layout=readFileSync("src/frontend/style.css","utf8");
 expect(css).toContain("position: static; grid-area: debt");expect(css).toContain("translate: none");
 expect(css).toContain("var(--jeqqi-danger-surface");expect(css).toContain("var(--jeqqi-danger-surface-text");
 expect(layout).toContain('grid-template-areas: "active debt" "active browser" "working browser"');
 expect(layout).toContain("grid-area: active; min-height: max-content; max-height: none; overflow: visible");
});
