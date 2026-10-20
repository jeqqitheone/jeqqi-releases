import React from "react";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { afterEach,expect,test,vi } from "vitest";
import { LayoutEditor,catalog,layoutLevel,panelOwner } from "../src/frontend/components/DevLayout.tsx";
import { LayoutInspector } from "../src/frontend/components/LayoutInspector.tsx";
import { emptyLayout,layoutStorage,LAYOUT_KEY } from "../src/frontend/utils/dev-layout.ts";
import { arrangeSlots,controlsReachable,layoutCollisions } from "../src/frontend/utils/layout-dom.ts";
vi.mock("react-dom",()=>({createPortal:(element:React.ReactNode)=>element}));

class Element {
 style={values:new Map<string,string>(),getPropertyValue:(k:string)=>this.style.values.get(k)??"",getPropertyPriority:()=>"",setProperty:(k:string,v:string)=>{this.style.values.set(k,v);}};
 parentElement:Element|null=null;children:Element[]=[];dataset:Record<string,string>={};clientLeft=0;clientTop=0;inert=false;
 constructor(public className:string,public x:number,public y:number,public width:number,public height:number){}
 get parentNode(){return this.parentElement;}get childNodes(){return this.children;}
 get isConnected(){return this.parentElement!==null||this.className==="main-screen";}
 get clientWidth(){return this.getBoundingClientRect().width;}get clientHeight(){return this.getBoundingClientRect().height;}
 get scrollWidth(){return this.clientWidth;}get scrollHeight(){return this.clientHeight;}
 getBoundingClientRect(){const shift=[...this.style.getPropertyValue("translate").matchAll(/\+ (-?[\d.]+)px/g)].map(m=>Number(m[1])),zoom=Number(this.style.getPropertyValue("zoom"))||1,x=this.x+(parseFloat(this.style.getPropertyValue("left"))||0)+(shift[0]??0)*zoom,y=this.y+(parseFloat(this.style.getPropertyValue("top"))||0)+(shift[1]??0)*zoom,width=(parseFloat(this.style.getPropertyValue("width"))||this.width)*zoom,height=(parseFloat(this.style.getPropertyValue("height"))||this.height)*zoom;return {x,y,width,height,left:x,top:y,right:x+width,bottom:y+height};}
 matches(selector:string){return selector.split(",").some(s=>s.trim()===`.${this.className}`);}
 closest(selector:string):Element|null{return this.matches(selector)?this:this.parentElement?.closest(selector)??null;}
 checkVisibility(){return true;}contains(e:Element){return this.children.includes(e);}
 querySelectorAll(){return [] as Element[];}querySelector(){return null;}getAttribute(){return null;}scrollIntoView(){}
 appendChild(e:Element){e.parentElement=this;this.children.push(e);return e;}
 insertBefore(e:Element,before:Element|null){this.children=this.children.filter(n=>n!==e);const i=before===null?this.children.length:this.children.indexOf(before);this.children.splice(i,0,e);e.parentElement=this;return e;}
 cloneNode(){return new Element(this.className,this.x,this.y,this.width,180);}
 remove(){this.parentElement!.children=this.parentElement!.children.filter(e=>e!==this);this.parentElement=null;}
}
test("freeform inspector emits independent canvas and typography changes",()=>{
 const canvas={x:-50000,y:80000,width:25000,height:30000,scaleX:1,scaleY:1,layer:2,originX:0,originY:0,basisWidth:100,basisHeight:50,frameWidth:1000,frameHeight:760,space:"canvas" as const};
 const change=vi.fn(),canvasChange=vi.fn();let r!:ReactTestRenderer;
 act(()=>{r=create(<LayoutInspector value={{dx:0,dy:0,width:null,height:null,canvas}} change={change} canvasChange={canvasChange} resetPanel={()=>{}} typography graphic/>);});
 const field=(name:string,value:string)=>act(()=>r.root.findByProps({"aria-label":name}).props.onChange({currentTarget:{value}}));
 const calls=canvasChange.mock.calls.length;field("X","");expect(canvasChange.mock.calls).toHaveLength(calls);field("X","-125");expect(canvasChange).toHaveBeenLastCalledWith({x:-125});
 field("Width","80000");expect(canvasChange).toHaveBeenLastCalledWith({width:80000});
 field("Height","2");expect(canvasChange).toHaveBeenLastCalledWith({height:2});
 field("Font size","600");expect(change).toHaveBeenLastCalledWith({fontSize:600});
 field("Scale Y","250");expect(canvasChange).toHaveBeenLastCalledWith({scaleY:2.5});
 expect(r.root.findByProps({"aria-label":"Width"}).props.max).toBeUndefined();
 act(()=>r.unmount());
});

test("structured DOM section order preserves noneditable siblings, real focus order and reset order",()=>{
 const parent=new Element("wallet",0,0,400,240),a=new Element("title",0,0,100,30),other=new Element("fixed",0,30,100,20),b=new Element("balance",0,50,100,40);parent.appendChild(a);parent.appendChild(other);parent.appendChild(b);
 vi.stubGlobal("getComputedStyle",()=>({gridArea:"auto"}));const original=[...parent.childNodes],slots=[{key:"a",element:a as unknown as HTMLElement},{key:"b",element:b as unknown as HTMLElement}];
 arrangeSlots(parent as unknown as HTMLElement,slots,original as unknown as Node[],{a:{dx:0,dy:0,width:null,height:null,order:1},b:{dx:0,dy:0,width:null,height:null,order:0}});expect(parent.children).toEqual([b,other,a]);
 arrangeSlots(parent as unknown as HTMLElement,slots,original as unknown as Node[],{});expect(parent.children).toEqual(original);
});

test("approved inventory maps the shell, panels, groups and individual values to four levels",()=>{
 expect(catalog.map(row=>row[0])).toContain("focus-control");expect(layoutLevel("header")).toBe("screen");expect(layoutLevel("timer-session")).toBe("panel");expect(layoutLevel("timer-actions")).toBe("section");expect(layoutLevel("timer-value")).toBe("element");expect(panelOwner("timer-value")).toBe("timer-session");
 expect(catalog.some(row=>row[2]===".task-row"||row[2]==="svg")).toBe(false);
});

test("clipping critical controls is rejected by the layout safety check",()=>{
 const e=new Element("panel",0,0,200,120);vi.stubGlobal("getComputedStyle",()=>({overflowX:"hidden",overflowY:"hidden"}));Object.defineProperty(e,"scrollHeight",{value:240});expect(controlsReachable(e as unknown as HTMLElement)).toBe(false);
});

test("cross-container overlap requires an explicit opt-in and default bounds remain separate",()=>{
 vi.stubGlobal("getComputedStyle",()=>({overflowX:"visible",overflowY:"visible"}));
 const a=new Element("one",0,0,100,100),b=new Element("two",200,0,100,100),slots=[{key:"a",element:a as unknown as HTMLElement},{key:"b",element:b as unknown as HTMLElement}],baseline=new Map(slots.map(slot=>[slot.element,{...slot.element.getBoundingClientRect()}]));
 a.x=210;const value={dx:210,dy:0,width:null,height:null};expect(layoutCollisions(slots,baseline,{a:value}).map(slot=>slot.key)).toEqual(["a"]);expect(layoutCollisions(slots,baseline,{a:{...value,overlap:true}})).toEqual([]);
});

test("dialog content does not collide with the dimmed workspace beneath it",()=>{
 vi.stubGlobal("getComputedStyle",()=>({overflowX:"visible",overflowY:"visible"}));
 const dialog=new Element("workspace-overlay",0,0,400,400),title=new Element("title",10,10,100,20),background=new Element("background",10,10,100,40);dialog.appendChild(title);
 const slots=[{key:"title",element:title as unknown as HTMLElement},{key:"background",element:background as unknown as HTMLElement}],baseline=new Map(slots.map(slot=>[slot.element,{...slot.element.getBoundingClientRect()}]));
 title.height=30;
 expect(layoutCollisions(slots,baseline,{title:{dx:0,dy:0,width:null,height:null,fontSize:20}})).toEqual([]);
});

test.each(["narrow","desktop","wide"] as const)("%s retains distant freeform data without parent or viewport clamps",bp=>{
 const value={dx:0,dy:0,width:null,height:null,canvas:{x:-50000,y:80000,width:25000,height:30000,scaleX:20,scaleY:.1,layer:2,originX:0,originY:0,basisWidth:100,basisHeight:50,frameWidth:1000,frameHeight:760,space:"canvas" as const},fontSize:600};
 const layout={...emptyLayout(),[bp]:{"main-tasks--timer-session":value}},store=layoutStorage(()=>{},localStorage);
 store.save(layout);expect(store.load()).toEqual(layout);
});
