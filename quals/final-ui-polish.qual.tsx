import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,expect,test,vi } from "vitest";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { beginFocus } from "../src/frontend/utils/productivity.ts";
import { productivity,timer,T0 } from "./fixtures.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>false,invoke:vi.fn()}));
let r:ReactTestRenderer;afterEach(()=>act(()=>r?.unmount()));
const props=(estimate:number|null,actual=45)=>{const store=productivity();Object.assign(store.tasks[0],{estimateMinutes:estimate,actualFocusMinutes:actual});return {store,setStore:vi.fn(),timerState:timer(),breakBalance:0};};
const bar=()=>r.root.findByProps({className:"active-task-panel"}).findByProps({className:"task-progress-track"});
test.each([null,0])("unestimated task (%s) retains its empty progress track without inventing a percentage",estimate=>{
 act(()=>{r=create(<ProductivityHub {...props(estimate)}/>);});
 expect(bar().findByProps({className:"task-progress-fill"}).props.style.width).toBe("0%");expect(bar().props["aria-valuenow"]).toBeUndefined();
});
test("one existing progress calculation drives focused text, visible fill, corrections, estimates and task switches",()=>{
 const initial=props(120);act(()=>{r=create(<ProductivityHub {...initial}/>);});
 expect(bar().props["aria-valuenow"]).toBe(37.5);expect(bar().findByProps({className:"task-progress-fill"}).props.style.width).toBe("37.5%");
 act(()=>r.update(<ProductivityHub {...props(120,60)}/>));expect(bar().props["aria-valuenow"]).toBe(50);
 act(()=>r.update(<ProductivityHub {...props(240,60)}/>));expect(bar().props["aria-valuenow"]).toBe(25);
 const switched=props(60,45);switched.store.tasks[0].id="second";switched.store.activeTaskId="second";
 act(()=>r.update(<ProductivityHub {...switched}/>));expect(bar().props["aria-valuenow"]).toBe(75);
 act(()=>r.update(<ProductivityHub {...props(30,45)}/>));expect(bar().props["aria-valuenow"]).toBe(100);expect(bar().findByProps({className:"task-progress-fill"}).props.style.width).toBe("100%");
});
test("normal active Work reaches the bar through the established active-task projection",()=>{
 vi.setSystemTime(T0+15*60000);const p=props(120,30),t=timer({mode:"working",workStartTime:T0,runStartedAt:T0,sessionStartedAt:T0});p.store=beginFocus(p.store,T0,t);
 act(()=>{r=create(<ProductivityHub {...p} timerState={t}/>);});expect(bar().props["aria-valuenow"]).toBe(37.5);
});
