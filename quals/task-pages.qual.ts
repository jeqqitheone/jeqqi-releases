import { expect,test,vi } from "vitest";
import { taskPage } from "../src/frontend/utils/task-pages.ts";
import { sourceIdentity } from "../src/frontend/utils/layout-elements.ts";

test('portaling navigation preserves the source keys of every existing descendant',()=>{
 const make=(id:string,parent:unknown=null)=>({parentElement:parent,dataset:{} as Record<string,string>,contains:()=>false,getAttribute:(name:string)=>name==='data-layout-id'?id:null,closest(selector:string){let node:unknown=this;while(node){const e=node as ReturnType<typeof make>;if(selector==='[data-layout-source-parent]'&&e.dataset.layoutSourceParent||selector==='[data-layout-parent-id]'&&e.dataset.layoutParentId)return e;node=e.parentElement;}return null;}});
 const root=make('root'),main=make('main',root),context=make('context',main),shell=make('shell',context),browser=make('browser',shell),nav=make('nav',browser),button=make('button',nav),header=make('header',root),slot=make('slot',header);
 const old=sourceIdentity(button as unknown as HTMLElement);
 vi.stubGlobal('document',{querySelector:()=>browser});
 try{nav.parentElement=slot;nav.dataset.layoutSourceParent='.task-browser';expect(sourceIdentity(button as unknown as HTMLElement)).toBe(old);}finally{vi.unstubAllGlobals();}
});

test("task pages appear only for real overflow, including a partial final page",()=>{
 expect(taskPage(400,0,0)).toEqual({page:0,pages:1});
 expect(taskPage(400,400,0)).toEqual({page:0,pages:1});
 expect(taskPage(400,401,0)).toEqual({page:0,pages:2});
 expect(taskPage(400,401,1)).toEqual({page:1,pages:2});
 expect(taskPage(400,1100,400)).toEqual({page:1,pages:3});
 expect(taskPage(400,1100,700)).toEqual({page:2,pages:3});
});
test("relocating Focus preserves its original element key without changing saved records",()=>{
 const make=(id:string,parent:unknown=null)=>({parentElement:parent,dataset:{} as Record<string,string>,getAttribute:(name:string)=>name==="data-layout-id"?id:null,closest(selector:string){if(selector!=="[data-layout-parent-id]")return null;let node:unknown=this;while(node){const e=node as ReturnType<typeof make>;if(e.dataset.layoutParentId)return e;node=e.parentElement;}return null;}});
 const root=make("root"),header=make("app-main-header-5eaa1a",root),main=make("app-main-layout-064cd7",root),focus=make("app-main-focus-contr-08b357",header),button=make("app-header-action-0145ee",focus);
 const original=sourceIdentity(button as unknown as HTMLElement);focus.parentElement=main;focus.dataset.layoutParentId="app-main-header-5eaa1a";
 expect(sourceIdentity(button as unknown as HTMLElement)).toBe(original);
});
test("resizing and hidden panes keep page bounds valid without changing task data",()=>{
 expect(taskPage(0,0,0)).toEqual({page:0,pages:1});
 expect(taskPage(1200,1100,0)).toEqual({page:0,pages:1});
 expect(()=>taskPage(-1,100,0)).toThrow();
 expect(()=>taskPage(100,NaN,0)).toThrow();
});

test("workspace frame is transparent to saved descendant identities",()=>{
 const make=(id:string,parent:unknown=null,transparent=false)=>({parentElement:parent,getAttribute:(name:string)=>name==="data-layout-id"?id:name==="data-layout-transparent"&&transparent?"":null,closest:()=>null});
 const root=make("root"),browser=make("browser",root),workspace=make("workspace",browser),task=make("task",workspace);
 const original=sourceIdentity(task as unknown as HTMLElement);workspace.parentElement=make("frame",browser,true);
 expect(sourceIdentity(task as unknown as HTMLElement)).toBe(original);
});

test("moving Getting Started into the utility row preserves its saved descendant keys",()=>{
 const make=(id:string,parent:unknown=null)=>({parentElement:parent,dataset:{} as Record<string,string>,getAttribute:(name:string)=>name==="data-layout-id"?id:null,closest(selector:string){if(selector!=="[data-layout-parent-id]")return null;let node:unknown=this;while(node){const e=node as ReturnType<typeof make>;if(e.dataset.layoutParentId)return e;node=e.parentElement;}return null;}});
 const header=make("header"),extras=make("app-header-extras-edd702",header),controls=make("controls",header),help=make("help",extras),button=make("button",help);
 const original=sourceIdentity(button as unknown as HTMLElement);help.parentElement=controls;help.dataset.layoutParentId="app-header-extras-edd702";
 expect(sourceIdentity(button as unknown as HTMLElement)).toBe(original);
});
