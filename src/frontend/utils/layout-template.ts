import { emptyLayout,validateLayout,LAYOUT_KEY,EDITOR_SESSION_KEY,editorSessionStorage,type Layout,type Breakpoint } from "./dev-layout.ts";
import { CANVAS_CHECKPOINTS_KEY } from "./canvas-checkpoints.ts";

export const TEMPLATE_REVISION="screenshot-1-v1";
export const TEMPLATE_KEY="jeqqi.dev.layout.template.v1";
export const TEMPLATE_ARCHIVE_KEY=`jeqqi.dev.layout.before-template.${TEMPLATE_REVISION}`;
const layouts=[LAYOUT_KEY,"jeqqi.dev.layout.saved.v1","jeqqi.dev.layout.good.v1"];
const sizes:Breakpoint[]=["narrow","desktop","wide"];
const shared=(id:string)=>id.startsWith("settings--")||id.startsWith("focus--");

// A template revision describes the coded composition, independently of the
// freeform schema. Old main-page geometry remains available in a byte archive.
export function initializeTemplate(requireAccess:()=>void,storage:Pick<Storage,"getItem"|"setItem">,editorStore?:Pick<Storage,"getItem"|"setItem">):{warnings:string[];migrated:boolean} {
 requireAccess();
 if(storage.getItem(TEMPLATE_KEY)===TEMPLATE_REVISION)return {warnings:[],migrated:false};
 const keys=[...layouts,TEMPLATE_KEY,CANVAS_CHECKPOINTS_KEY,...["visible","hidden"].map(v=>`${CANVAS_CHECKPOINTS_KEY}.${v}`)];
 const records=Object.fromEntries(keys.map(k=>[k,storage.getItem(k)]));
 storage.getItem(TEMPLATE_ARCHIVE_KEY)===null&&storage.setItem(TEMPLATE_ARCHIVE_KEY,JSON.stringify({version:1,records,session:editorStore?.getItem(EDITOR_SESSION_KEY)??null}));
 let removed=0;
 const changes=layouts.map(key=>{
  const raw=records[key],value:Layout=raw===null?emptyLayout():JSON.parse(raw);validateLayout(value);
  const next:Layout={version:1,...Object.fromEntries(sizes.map(bp=>{
   const kept=Object.entries(value[bp]).filter(([id])=>shared(id));removed+=Object.keys(value[bp]).length-kept.length;return [bp,Object.fromEntries(kept)];
  }))} as Layout;
  return {key,raw,next:JSON.stringify(next)};
 });
 changes.filter(({raw,next})=>raw!==null&&raw!==next).forEach(({key,next})=>storage.setItem(key,next));
 editorStore&&editorSessionStorage(requireAccess,editorStore).save({...editorSessionStorage(requireAccess,editorStore).load(),editing:false,view:{x:0,y:0,zoom:1}});
 storage.setItem(TEMPLATE_KEY,TEMPLATE_REVISION);
 // TODO: human review of specification-provided template and legacy labels.
 return {warnings:removed?[`Legacy/broken layout overrides: ${removed}. Built-in default layout.`]:[],migrated:true};
}
