import {afterEach,expect,test,vi} from "vitest";
import {orderPointer,orderTarget} from "../src/frontend/utils/order-pointer.ts";

class Element extends EventTarget {
 attributes=new Map<string,string>();style:Record<string,string>={};className="";textContent="";captured=false;
 setAttribute=(key:string,value:string)=>this.attributes.set(key,value);
 removeAttribute=(key:string)=>this.attributes.delete(key);
 getBoundingClientRect=()=>({top:20,height:60});closest=()=>this;
 focus=vi.fn();setPointerCapture=()=>{this.captured=true;};hasPointerCapture=()=>this.captured;releasePointerCapture=()=>{this.captured=false;};remove=vi.fn();
}
afterEach(()=>vi.unstubAllGlobals());
function setup(list="tasks:Today") {
 const handle=new Element(),row=new Element(),preview=new Element(),place=vi.fn(),append=vi.fn();
 const hit=vi.fn(()=>row);vi.stubGlobal("document",{elementFromPoint:hit,createElement:()=>preview,body:{append}});
 orderTarget(list,place)(row as unknown as HTMLElement);
 const cancel=orderPointer({currentTarget:handle,pointerId:1,clientX:0,clientY:0,preventDefault:vi.fn(),stopPropagation:vi.fn()} as any,"tasks:Today","source","Synthetic task");
 const send=(type:string,props:Record<string,unknown>={})=>{const event=new Event(type,{cancelable:true});Object.assign(event,{pointerId:1,clientX:40,clientY:25,...props});handle.dispatchEvent(event);};
 return {handle,row,preview,place,append,hit,cancel,send};
}
test("captured pointer ordering inserts once, shows its boundary and releases all transient state",()=>{
 const q=setup();q.send("pointermove");expect(q.row.attributes.get("data-order-drop")).toBe("before");expect(q.handle.attributes.get("data-dragging")).toBe("true");expect(q.preview.textContent).toBe("Synthetic task");
 q.send("pointerup",{clientY:75});expect(q.place).toHaveBeenCalledExactlyOnceWith("source",true);expect(q.handle.captured).toBe(false);expect(q.row.attributes.size).toBe(1);expect(q.preview.remove).toHaveBeenCalledOnce();q.send("pointerup");expect(q.place).toHaveBeenCalledOnce();
});
test("a handle click or another pointer never reorders",()=>{
 const q=setup();q.send("pointermove",{pointerId:2});expect(q.append).not.toHaveBeenCalled();q.send("pointerup",{clientX:1,clientY:1});expect(q.place).not.toHaveBeenCalled();
});
test("pointer targets remain isolated by task group and parent subtask list",()=>{
 const q=setup("subtasks:another-task");q.send("pointermove");q.send("pointerup");expect(q.place).not.toHaveBeenCalled();expect(q.row.attributes.has("data-order-drop")).toBe(false);
});
test.each(["pointercancel","lostpointercapture","escape","unmount"])("%s cancels a pointer drag without persisting an order",reason=>{
 const q=setup();q.send("pointermove");reason==="escape"?q.send("keydown",{key:"Escape"}):reason==="unmount"?q.cancel():q.send(reason);q.send("pointerup");expect(q.place).not.toHaveBeenCalled();expect(q.row.attributes.has("data-order-drop")).toBe(false);expect(q.handle.captured).toBe(false);
});
test("leaving all registered targets clears the hint and cancels the drop",()=>{
 const q=setup();q.send("pointermove");q.hit.mockReturnValue(null as any);q.send("pointermove");expect(q.row.attributes.has("data-order-drop")).toBe(false);q.send("pointerup");expect(q.place).not.toHaveBeenCalled();
});
