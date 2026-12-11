import type { Rect } from "./dev-layout.ts";
import {assertLocal} from './local-records.ts';

export type EditLevel="screen"|"panel"|"section"|"element";
export interface ElementTarget {
 id:string;name:string;element:HTMLElement;level:EditLevel;graphic:boolean;typography:boolean;minWidth:number;minHeight:number;
}
// TODO: human review of English fallback names in the element hierarchy.
const elementNames:Record<string,string>={div:"Container",span:"Text",section:"Section",aside:"Panel",input:"Input",button:"Button",svg:"Graphic",img:"Image",canvas:"Graphic",ul:"List",ol:"List",li:"List item",form:"Form",fieldset:"Group",label:"Label",table:"Table",td:"Cell",tr:"Row"};
const ids=new WeakMap<Element,{signature:string;id:string}>();
export const layoutHash=(text:string)=>{
 let value=14695981039346656037n;
 for(const character of text)value=BigInt.asUintN(64,(value^BigInt(character.charCodeAt(0)))*1099511628211n);
 return value.toString(16).padStart(16,"0");
};
export const graphical=(element:HTMLElement)=>element.matches("[data-layout-graphic],svg,img,canvas,.check-in-fire,.check-in-fire > span,.prayer-mute,.calendar-expand,.header-settings,input[type='checkbox'],input[type='radio']")||!element.textContent?.trim()&&element.querySelector("svg,img")!==null;
export function sourceIdentity(element:HTMLElement):string {
 const parts:string[]=[];
 // A relocated control retains its original source parent without rewriting saved keys.
 const owner=element.closest<HTMLElement>("[data-layout-parent-id]");
 // A portaled navigation retains its original source ancestry and saved element keys.
 const portal=element.closest<HTMLElement>('[data-layout-source-parent]'),sourceParent=portal?document.querySelector<HTMLElement>(portal.dataset.layoutSourceParent!):null;
 assertLocal(!portal||sourceParent!==null&&!portal.contains(sourceParent));
 for(let e:HTMLElement|null=element;e;e=e===portal?sourceParent:e.parentElement)(e===element||e.getAttribute("data-layout-transparent")===null)&&parts.push(e===owner?.parentElement?owner.dataset.layoutParentId!:e.getAttribute("data-layout-id")??"",e.getAttribute("data-layout-context")??"");
 const signature=parts.join("/"),previous=ids.get(element),id=previous?.signature===signature?previous.id:`el-${layoutHash(signature)}`;ids.set(element,{signature,id});return id;
}
export function bordered(element:HTMLElement):boolean {
 const style=getComputedStyle(element);
 return element.matches(".overlay-panel,.tutorial-popover,[role='dialog'],fieldset")||[style.borderTopWidth,style.borderRightWidth,style.borderBottomWidth,style.borderLeftWidth].filter(value=>parseFloat(value)>0).length>=2;
}
export function discoverElements(registered:Set<HTMLElement>,root:ParentNode=document):ElementTarget[] {
 return Array.from(root.querySelectorAll<HTMLElement>("[data-layout-id]")).filter(element=>!registered.has(element)&&!element.closest(".dev-layout,.salah-overlay")&&!element.parentElement?.closest("svg,[data-layout-graphic]")).map(element=>{
  const graphic=graphical(element),text=element.innerText?.trim()??element.textContent?.trim()??"",children=Array.from(element.children).some(child=>child.hasAttribute("data-layout-id")),control=graphic||element.matches("button,input,select,textarea,a,summary,svg,img,time,output"),ownText=Array.from(element.childNodes).some(node=>node.nodeType===3&&!!node.textContent?.trim());
  const level:EditLevel=bordered(element)&&!control?"panel":children&&!control&&!ownText&&!element.matches("strong,em,b,label,h1,h2,h3,h4,h5,h6,p,dt,dd,li,td,th")?"section":"element";
  // TODO: human review of editor names; accessible labels and visible app text are reused.
  const label=element.closest("[aria-label],[title]");
  return {id:sourceIdentity(element),name:element.getAttribute("data-layout-name")??element.getAttribute("aria-label")??element.getAttribute("title")??element.getAttribute("placeholder")??(text.slice(0,60)||label?.getAttribute("aria-label")||label?.getAttribute("title")||elementNames[element.tagName?.toLowerCase()]||"Element"),element,level,graphic,typography:!graphic&&(text.length>0||element.matches("input,select,textarea")),minWidth:control&&!element.matches("svg,img")?24:8,minHeight:control&&!element.matches("svg,img")?24:8};
 });
}
export const preserveAspect=(rect:Rect,origin:Rect,graphic:boolean):Rect=>{
 const factor=Math.max(rect.width/origin.width,rect.height/origin.height);
 return graphic?{...rect,width:origin.width*factor,height:origin.height*factor}:rect;
};
