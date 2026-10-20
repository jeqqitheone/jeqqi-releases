import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {afterEach,expect,test,vi} from "vitest";
import {SubtaskRow} from "../src/frontend/components/SubtaskRow.tsx";
import {ProductivityHub} from "../src/frontend/components/ProductivityHub.tsx";
import {loadProductivity} from "../src/frontend/utils/productivity.ts";
import {renameSubtask} from "../src/frontend/utils/subtasks.ts";
import {productivity,timer} from "./fixtures.ts";
let r:ReactTestRenderer;afterEach(()=>act(()=>r?.unmount()));
const subtask={id:"sub",title:"UV body",completed:true,order:3};
test("committed rename preserves identity, parent, ordering, completion and all accounting/reward provenance",()=>{
 const store=productivity();store.tasks[0].subtasks=[subtask];const next=renameSubtask(store,store.tasks[0].id,"sub","UV and pack body",Date.now());
 expect(next.tasks[0]).toEqual({...store.tasks[0],subtasks:[{...subtask,title:"UV and pack body"}]});
 expect({...next,tasks:store.tasks,timelineEvents:store.timelineEvents}).toEqual(store);
 expect(next.timelineEvents.at(-1)).toMatchObject({type:"subtask_renamed",metadata:{taskId:store.tasks[0].id,subtaskId:"sub",before:"UV body",after:"UV and pack body"}});
 expect(renameSubtask(next,store.tasks[0].id,"sub","UV and pack body",Date.now())).toBe(next);
});
test.each(["","   ","x".repeat(501)])("invalid committed title is rejected without mutation",title=>{
 const store=productivity();store.tasks[0].subtasks=[subtask];expect(()=>renameSubtask(store,store.tasks[0].id,"sub",title,Date.now())).toThrow();expect(store.tasks[0].subtasks[0]).toEqual(subtask);
});
test("inline Edit supports Save, Cancel, Escape, Enter-submit and preserves completed checkbox",()=>{
 const save=vi.fn(),toggle=vi.fn();act(()=>{r=create(<SubtaskRow subtask={subtask} onRename={save} onToggle={toggle}/>);});
 const click=(label:string)=>act(()=>r.root.findAllByType("button").find(b=>b.props.children===label)!.props.onClick({stopPropagation:vi.fn()}));
 click("Edit");const input=()=>r.root.findByProps({"aria-label":"Subtask title"});act(()=>input().props.onChange({currentTarget:{value:"UV and pack body"}}));
 act(()=>r.root.findByType("form").props.onSubmit({preventDefault:vi.fn(),stopPropagation:vi.fn()}));expect(save).toHaveBeenCalledExactlyOnceWith("UV and pack body");
 click("Edit");act(()=>input().props.onChange({currentTarget:{value:"discard"}}));click("Cancel");expect(save).toHaveBeenCalledTimes(1);
 click("Edit");act(()=>input().props.onKeyDown({key:"Escape",preventDefault:vi.fn(),stopPropagation:vi.fn()}));expect(r.root.findAllByType("form")).toHaveLength(0);
 click("Edit");act(()=>input().props.onChange({currentTarget:{value:" "}}));expect(r.root.findAllByType("button").find(b=>b.props.children==="Save")!.props.disabled).toBe(true);
 expect(r.root.findByProps({type:"checkbox"}).props.checked).toBe(true);expect(toggle).not.toHaveBeenCalled();
});
test("the existing task browser saves a rename through the shared store path and reload retains it",()=>{
 const initial=productivity();initial.tasks[0].subtasks=[subtask];let saved=initial;
 function Harness(){const [store,setStore]=React.useState(initial);saved=store;return <ProductivityHub store={store} setStore={setStore} timerState={timer({mode:"off_duty"})} breakBalance={0}/>;}
 act(()=>{r=create(<Harness/>);});const row=()=>r.root.findByType(SubtaskRow);
 act(()=>row().findAllByType("button").find(button=>button.props.children==="Edit")!.props.onClick({stopPropagation:vi.fn()}));
 act(()=>row().findByProps({"aria-label":"Subtask title"}).props.onChange({currentTarget:{value:"UV and pack body"}}));
 act(()=>row().findByType("form").props.onSubmit({preventDefault:vi.fn(),stopPropagation:vi.fn()}));
 expect(saved.tasks[0].subtasks).toEqual([{...subtask,title:"UV and pack body"}]);expect(loadProductivity().tasks[0].subtasks).toEqual(saved.tasks[0].subtasks);
 expect(saved.activeTaskId).toBe(initial.activeTaskId);expect(saved.openTaskStartedAt).toBe(initial.openTaskStartedAt);expect(saved.economy).toEqual(initial.economy);
 expect(saved.timelineEvents.filter(e=>e.type==="subtask_renamed")).toHaveLength(1);
});
