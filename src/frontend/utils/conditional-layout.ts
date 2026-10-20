import { emptyLayout,validateLayout,recoverLayout,LAYOUT_KEY,type Layout,type Breakpoint } from "./dev-layout.ts";
import { layoutHash } from "./layout-elements.ts";
import { assertLocal } from "./local-records.ts";
import { CANVAS_CHECKPOINTS_KEY } from "./canvas-checkpoints.ts";

export type LayoutVariant="visible"|"hidden";
type Store=Pick<Storage,"getItem"|"setItem">;
const sizes:Breakpoint[]=["narrow","desktop","wide"];
const prefixes={visible:"sv--",hidden:"sh--"};
const conditional=(id:string)=>!id.startsWith("settings--")&&!id.startsWith("focus--");
const scoped=(id:string)=>/^(sv|sh)--/.test(id);
export const otherVariant=(variant:LayoutVariant):LayoutVariant=>variant==="visible"?"hidden":"visible";
const mapRecords=(layout:Layout,change:(records:Layout[Breakpoint])=>Layout[Breakpoint]):Layout=>({version:1,...Object.fromEntries(sizes.map(bp=>[bp,change(layout[bp])]))} as Layout);

// Variant keys keep the existing recovery, breakpoint, import and checkpoint schema.
// Unscoped main records belong to the display variant active at migration time.
export const migrateVariants=(layout:Layout,variant:LayoutVariant):Layout=>mapRecords(layout,records=>Object.fromEntries(Object.entries(records).sort(([a],[b])=>Number(scoped(a))-Number(scoped(b))).map(([id,value])=>[conditional(id)&&!scoped(id)?prefixes[variant]+id:id,value])));
export const selectVariant=(layout:Layout,variant:LayoutVariant):Layout=>mapRecords(layout,records=>Object.fromEntries(Object.entries(records).filter(([id])=>!scoped(id)||id.startsWith(prefixes[variant])).map(([id,value])=>[scoped(id)?id.slice(4):id,value])));
export const mergeVariant=(full:Layout,value:Layout,variant:LayoutVariant):Layout=>({version:1,...Object.fromEntries(sizes.map(bp=>[bp,{
 ...Object.fromEntries(Object.entries(full[bp]).filter(([id])=>scoped(id)&&!id.startsWith(prefixes[variant]))),
 ...Object.fromEntries(Object.entries(value[bp]).map(([id,item])=>[conditional(id)?prefixes[variant]+id:id,item])),
}]))} as Layout);

// The original local profile retains its keys. Other local or signed-in users get
// independent namespaces in the same WebView profile; identifiers are never secrets.
export function profileStore(requireAccess:()=>void,storage:Store,identity:string):Store {
 requireAccess();assertLocal(identity.length>0);
 const ownerKey="jeqqi.dev.layout.owner.v1",owner=storage.getItem(ownerKey);
 let claimError:unknown;
 try {owner===null&&storage.setItem(ownerKey,identity);}catch(cause){claimError=cause;}
 const prefix=owner===null||owner===identity?"":`jeqqi.dev.layout.profile-${layoutHash(identity)}.`;
 return {getItem:key=>{requireAccess();return storage.getItem(prefix+key);},setItem:(key,value)=>{requireAccess();assertLocal(claimError===undefined);storage.setItem(prefix+key,value);}};
}

const layouts=new Set([LAYOUT_KEY,"jeqqi.dev.layout.saved.v1","jeqqi.dev.layout.good.v1"]);
export function initializeVariants(requireAccess:()=>void,storage:Store,variant:LayoutVariant) {
 requireAccess();
 const raw=Object.fromEntries([...layouts,CANVAS_CHECKPOINTS_KEY].map(key=>[key,storage.getItem(key)]));
 // TODO: human review of English migration-conflict notice.
 const warnings=[...layouts].flatMap(key=>sizes.flatMap(bp=>{const records=recoverLayout(raw[key]).layout[bp];return Object.keys(records).filter(id=>conditional(id)&&!scoped(id)&&Object.hasOwn(records,prefixes[variant]+id)).map(id=>`${bp}: ${id}. Legacy override archived; existing variant preserved.`);}));
 const changes=[...layouts].map(key=>[key,JSON.stringify(migrateVariants(recoverLayout(raw[key]).layout,variant))] as const).filter(([key,value])=>raw[key]!==value);
 const archive="jeqqi.dev.layout.before-variants.v1";
 storage.getItem(archive)===null&&storage.setItem(archive,JSON.stringify({version:1,variant,records:raw}));
 changes.forEach(([key,value])=>storage.setItem(key,value));
 const checkpointKey=`${CANVAS_CHECKPOINTS_KEY}.${variant}`;
 JSON.parse(storage.getItem(archive)!).variant===variant&&storage.getItem(checkpointKey)===null&&raw[CANVAS_CHECKPOINTS_KEY]!==null&&storage.setItem(checkpointKey,raw[CANVAS_CHECKPOINTS_KEY]!);
 return warnings;
}

const readLayout=(raw:string|null):Layout=>{const value=raw===null?emptyLayout():JSON.parse(raw);validateLayout(value);return value;};
export function archiveVariantImport(requireAccess:()=>void,storage:Store) {
 requireAccess();
 const records=Object.fromEntries([...layouts,"jeqqi.dev.layout.before-element-repair.v1",CANVAS_CHECKPOINTS_KEY,...["visible","hidden"].map(v=>`${CANVAS_CHECKPOINTS_KEY}.${v}`)].map(key=>[key,storage.getItem(key)]));
 const key=`jeqqi.dev.layout.before-variant-import.${Date.now()}-${crypto.randomUUID()}`;
 assertLocal(storage.getItem(key)===null);storage.setItem(key,JSON.stringify({version:1,records}));
 return key;
}
export function variantStore(storage:Store,variant:LayoutVariant):Store {
 return {
  getItem(key){const raw=storage.getItem(key===CANVAS_CHECKPOINTS_KEY?`${key}.${variant}`:key);return layouts.has(key)&&raw!==null?JSON.stringify(selectVariant(readLayout(raw),variant)):raw;},
  setItem(key,value){
   const full=layouts.has(key)?readLayout(storage.getItem(key)):emptyLayout();
   const parsed=layouts.has(key)?JSON.parse(value):emptyLayout();validateLayout(parsed);
   storage.setItem(key===CANVAS_CHECKPOINTS_KEY?`${key}.${variant}`:key,layouts.has(key)?JSON.stringify(mergeVariant(full,parsed,variant)):value);
  },
 };
}

export const isDevLayoutKey=(key:string)=>key.startsWith("jeqqi.dev.layout.");
export function validateLayoutBackup(value:unknown):asserts value is Record<string,string> {
 assertLocal(value!==null&&typeof value==="object"&&!Array.isArray(value));
 Object.entries(value).forEach(([key,raw])=>assertLocal(isDevLayoutKey(key)&&typeof raw==="string"));
}
