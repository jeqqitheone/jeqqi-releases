import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,beforeEach,expect,test,vi } from "vitest";
import { GoogleConnection } from "../src/frontend/components/GoogleConnection.tsx";
import { NotionConnection } from "../src/frontend/components/NotionConnection.tsx";
import { AnalysisChat } from "../src/frontend/components/AnalysisChat.tsx";
import { DevSalah } from "../src/frontend/components/DevSalah.tsx";
import { analysisScenario } from "../src/frontend/utils/dev-analysis.ts";
import { analyzeData } from "../src/frontend/utils/data-analysis.ts";
import { productivity,T0 } from "./fixtures.ts";
let r:ReactTestRenderer;afterEach(()=>act(()=>r?.unmount()));
beforeEach(()=>{vi.stubGlobal("document",{documentElement:{setAttribute:vi.fn(),style:{setProperty:vi.fn()},classList:{toggle:vi.fn()}}});vi.stubGlobal("window",{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})});});
const button=(name:string)=>r.root.findAllByType("button").find(node=>node.props.children===name)!;
test("unconfigured Google and AI controls remain disabled and make no connection",()=>{
 const scenario=analysisScenario("Strong improvement");act(()=>{r=create(<><GoogleConnection provider={null}/><AnalysisChat report={analyzeData(scenario.store,"all",scenario.now)}/></>);});
 expect(button("Connect Google").props.disabled).toBe(true);expect(button("Ask").props.disabled).toBe(true);
 expect(r.root.findByProps({"aria-label":"AI data consent"}).props.disabled).toBe(true);
});
test("Google mock connects and disconnects through the provider and binds only public identity",async()=>{
 const identity={subject:"synthetic",email:"synthetic@example.invalid",name:"Synthetic"},bind=vi.fn();
 const provider={identity:async()=>null,connect:vi.fn(async()=>({...identity,refreshToken:"never-render"})),disconnect:vi.fn(async()=>{})};
 await act(async()=>{r=create(<GoogleConnection provider={provider} onBind={bind}/>);});
 await act(async()=>button("Connect Google").props.onClick());
 expect(bind).toHaveBeenCalledWith(identity);expect(JSON.stringify(r.toJSON())).not.toContain("never-render");
 await act(async()=>button("Disconnect").props.onClick());expect(provider.disconnect).toHaveBeenCalledOnce();expect(bind).toHaveBeenLastCalledWith(null);
});
test("Notion schema mapping, preview, apply and automatic update operate on synthetic state only",async()=>{
 let store=productivity(),title="First";
 const original=JSON.stringify(localStorage),persist=vi.fn(next=>{store=next;}),read=()=>store;
 const provider={schema:async()=>({databaseId:"db",properties:[{id:"p",name:"Arbitrary title",type:"title" as const}]}),read:vi.fn(async()=>[{pageId:"page",editedAt:new Date(T0).toISOString(),values:{p:title}}]),disconnect:async()=>{}};
 await act(async()=>{r=create(<NotionConnection provider={provider} read={read} persist={persist}/>);});
 await act(async()=>button("Connect").props.onClick());
 act(()=>r.root.findByProps({"aria-label":"Notion title"}).props.onChange({currentTarget:{value:"p"}}));
 act(()=>r.root.findByType("form").props.onSubmit({preventDefault(){}}));
 await act(async()=>button("Preview sync").props.onClick());expect(store.tasks).toHaveLength(1);
 act(()=>button("Sync now").props.onClick());expect(store.tasks.at(-1)!.title).toBe("First");
 act(()=>r.root.findByProps({type:"checkbox"}).props.onChange({currentTarget:{checked:true}}));title="Second";
 await act(async()=>vi.advanceTimersByTimeAsync(15*60000));
 expect(store.tasks).toHaveLength(2);expect(store.tasks.at(-1)!.title).toBe("Second");
 expect(JSON.stringify(localStorage)).toBe(original);
});
test("AI UI requires opt-in and a question, and displays validated deterministic evidence",async()=>{
 const scenario=analysisScenario("Strong improvement"),report=analyzeData(scenario.store,"all",scenario.now),explain=vi.fn(async()=>({text:"Interpretatio",evidence:[report.findings[0].id]}));
 act(()=>{r=create(<AnalysisChat report={report} provider={{name:"Synthetic",explain}}/>);});
 expect(explain).not.toHaveBeenCalled();act(()=>r.root.findByProps({"aria-label":"AI data consent"}).props.onChange({currentTarget:{checked:true}}));
 act(()=>r.root.findByType("textarea").props.onChange({currentTarget:{value:"Quid?"}}));
 await act(async()=>r.root.findByType("form").props.onSubmit({preventDefault(){}}));
 expect(explain).toHaveBeenCalledOnce();expect(JSON.stringify(r.toJSON())).toContain(report.findings[0].observed);
});
test("Dev Salah simulation and elapsed/reset controls never persist production data",()=>{
 const before=Array.from({length:localStorage.length},(_,i)=>[localStorage.key(i),localStorage.getItem(localStorage.key(i)!)]);
 act(()=>{r=create(<DevSalah requireAccess={()=>{}}/>);});
 act(()=>r.root.findAllByType("button").find(node=>JSON.stringify(node.props.children).includes("Fajr"))!.props.onClick());
 act(()=>button("Simulate minimum elapsed").props.onClick());expect(button("I've prayed")).toBeDefined();
 act(()=>button("I've prayed").props.onClick());act(()=>button("Reset Dev Salah State").props.onClick());
 expect(Array.from({length:localStorage.length},(_,i)=>[localStorage.key(i),localStorage.getItem(localStorage.key(i)!)] )).toEqual(before);
});
test.each(["Fajr","Dhuhr","Asr","Maghrib","Isha"])("Dev %s uses the captured 120-minute minimum without a real wait or accounting writes",name=>{
 const before=Array.from({length:localStorage.length},(_,i)=>[localStorage.key(i),localStorage.getItem(localStorage.key(i)!)]);
 act(()=>{r=create(<DevSalah requireAccess={()=>{}}/>);});act(()=>r.root.findByProps({"aria-label":"Simulation minimum pause"}).props.onChange({currentTarget:{value:"120"}}));
 act(()=>r.root.findAllByType("button").find(node=>JSON.stringify(node.props.children).includes(`"${name}"`))!.props.onClick());
 expect(button("I've prayed")).toBeUndefined();act(()=>button("Simulate minimum elapsed").props.onClick());expect(button("I've prayed")).toBeDefined();act(()=>button("I've prayed").props.onClick());expect(Array.from({length:localStorage.length},(_,i)=>[localStorage.key(i),localStorage.getItem(localStorage.key(i)!)] )).toEqual(before);
});
