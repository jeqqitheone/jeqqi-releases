import { expect,test } from "vitest";
import { createDevPresentation,DEV_PRESENTATION_KEY,toolbarPoint } from "../src/frontend/utils/dev-presentation.ts";

const memory=()=>{const values=new Map<string,string>(),writes:string[]=[];return {values,writes,getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{writes.push(key);values.set(key,value);}};};
test("the master switch persists only presentation state and remains reversible",()=>{
 const store=memory(),access=()=>{},control=createDevPresentation();
 store.values.set("jeqqi.dev.layout.v1","original layout bytes");store.values.set("jeqqi.timerState","original timer bytes");
 control.initialize(access,store);expect(control.get().enabled).toBe(true);
 for(let i=0;i<10;i++)control.toggle();
 expect(control.get().enabled).toBe(true);expect(store.getItem("jeqqi.dev.layout.v1")).toBe("original layout bytes");expect(store.getItem("jeqqi.timerState")).toBe("original timer bytes");expect(new Set(store.writes)).toEqual(new Set([DEV_PRESENTATION_KEY]));
 control.setEnabled(false);const reloaded=createDevPresentation();reloaded.initialize(access,store);expect(reloaded.get().enabled).toBe(false);reloaded.toggle();expect(reloaded.get().enabled).toBe(true);
});
test("toolbar movement is separate from layout records and clamps to the real viewport",()=>{
 const store=memory(),control=createDevPresentation();control.initialize(()=>{},store);control.move({x:20,y:30});expect(control.get().toolbar).toEqual({x:20,y:30});
 expect(toolbarPoint({x:-100,y:900},{width:1000,height:760},{width:220,height:28})).toEqual({x:8,y:724});
 expect(()=>control.move({x:NaN,y:0})).toThrow();
});
test("presentation cannot change native privileges and requires its existing Dev access guard",()=>{
 const store=memory(),control=createDevPresentation();let allowed=true;
 control.initialize(()=>{expect(allowed).toBe(true);},store);allowed=false;expect(()=>control.toggle()).toThrow();expect(control.get().enabled).toBe(true);expect(store.writes).toEqual([]);
});
test("invalid presentation data fails at its own validation boundary",()=>{
 const store=memory();store.values.set(DEV_PRESENTATION_KEY,'{"enabled":"false","toolbar":null}');expect(()=>createDevPresentation().initialize(()=>{},store)).toThrow();expect(store.writes).toEqual([]);
});
