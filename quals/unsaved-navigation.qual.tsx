import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,expect,test,vi } from "vitest";
import { UnsavedNavigation,UnsavedNavigationHost } from "../src/frontend/components/UnsavedNavigation.tsx";
let r:ReactTestRenderer;afterEach(()=>act(()=>r?.unmount()));
test("one navigation prompt saves all dirty editors; Cancel leaves all drafts intact",async()=>{
 const listeners=new Map<string,Function>(),assign=vi.fn(),saveA=vi.fn(),saveB=vi.fn();
 vi.stubGlobal("document",{addEventListener:(name:string,listener:Function)=>listeners.set(name,listener),removeEventListener:vi.fn()});vi.stubGlobal("window",{addEventListener:vi.fn(),removeEventListener:vi.fn(),location:{assign}});
 act(()=>{r=create(<><UnsavedNavigation dirty onSave={saveA} onDiscard={()=>{}}/><UnsavedNavigation dirty onSave={saveB} onDiscard={()=>{}}/><UnsavedNavigationHost/></>);});
 const event={target:{closest:()=>({href:"/",target:"",hasAttribute:()=>false})},preventDefault:vi.fn()};
 act(()=>listeners.get("click")!(event));expect(r.root.findAllByProps({role:"dialog"})).toHaveLength(1);
 act(()=>r.root.findAllByType("button").find(node=>node.props.children==="Cancel")!.props.onClick());expect(assign).not.toHaveBeenCalled();expect(saveA).not.toHaveBeenCalled();
 act(()=>listeners.get("click")!(event));await act(async()=>r.root.findAllByType("button").find(node=>node.props.children==="Save")!.props.onClick());expect(saveA).toHaveBeenCalledOnce();expect(saveB).toHaveBeenCalledOnce();expect(assign).toHaveBeenCalledOnce();
});
