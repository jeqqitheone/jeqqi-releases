import { assertLocal } from "./local-records.ts";
import { emptyLayout,importLayout,layoutStorage,LAYOUT_KEY,validateLayout,editorSessionStorage,EDITOR_SESSION_KEY,type Layout,type EditorSession,recoverLayout } from "./dev-layout.ts";

type Store=Pick<Storage,"getItem"|"setItem">;
export const LAYOUT_ARCHIVE_KEY="jeqqi.dev.layout.before-element-repair.v1";
const REVISION_KEY="jeqqi.dev.layout.revision";
const SAVED_KEY="jeqqi.dev.layout.saved.v1";
const GOOD_KEY="jeqqi.dev.layout.good.v1";
const repaired=new Set(["branding","salah-bar","timer-session","getting-started","focus-control","streak","calendar-widget","account-controls","active-task"].map(id=>`main-tasks--${id}`));

export function recoverEditorSession(requireAccess:()=>void,storage:Store) {
 requireAccess();const working=editorSessionStorage(requireAccess,storage);
 try {return {session:working.load(),warnings:[] as string[]};}
 catch {
  const raw=storage.getItem(EDITOR_SESSION_KEY);assertLocal(raw!==null);
  storage.setItem(`${EDITOR_SESSION_KEY}.invalid`,raw);
  const session={editing:false,expanded:true,position:null};working.save(session);
  // TODO: human review of the editor recovery notice.
  return {session,warnings:["Invalid editor state archived; layout controls restored."]};
 }
}

export const STARTUP_ARCHIVE_KEY="jeqqi.dev.layout.startup-archive.v2";
interface StartupLayout {layout:Layout;warnings:string[];session:EditorSession;writable:boolean}
const defaultSession=():EditorSession=>({editing:false,expanded:true,position:null});

export function repairDevLayout(requireAccess:()=>void,storage:Store,editorStore?:Store):StartupLayout {
 requireAccess();
 let raw:string|null,saved:string|null,good:string|null,revision:string|null;
 try {
  raw=storage.getItem(LAYOUT_KEY);saved=storage.getItem(SAVED_KEY);good=storage.getItem(GOOD_KEY);revision=storage.getItem(REVISION_KEY);
  const snapshot=JSON.stringify({version:2,layout:raw,saved,good,revision,session:editorStore?.getItem(EDITOR_SESSION_KEY)??null});
  const last=storage.getItem(`${STARTUP_ARCHIVE_KEY}.last`),key=last!==null&&storage.getItem(last)===snapshot?last:`${STARTUP_ARCHIVE_KEY}.${Date.now()}-${crypto.randomUUID()}`;
  storage.getItem(key)===null&&storage.setItem(key,snapshot);
  last!==key&&storage.setItem(`${STARTUP_ARCHIVE_KEY}.last`,key);
  storage.getItem(LAYOUT_ARCHIVE_KEY)===null&&storage.setItem(LAYOUT_ARCHIVE_KEY,JSON.stringify({version:1,layout:raw,saved,good}));
 } catch(error) {
  // TODO: human review of Latin backup-failure copy. No layout writes follow a failed archive.
  return {layout:emptyLayout(),session:defaultSession(),writable:false,warnings:[`The layout backup could not be saved; original data is unchanged. ${String(error)}`]};
 }
 const restorePrePolish=revision!=="element-1"&&revision!=="element-2";
 const prune=(value:Layout):Layout=>{const obsolete=restorePrePolish&&!Object.values(value.desktop).some(item=>item.canvas!==undefined);return {...value,desktop:Object.fromEntries(Object.entries(value.desktop).filter(([key])=>!obsolete||!repaired.has(key)))};};
 const recoveredGood=recoverLayout(good),recoveredSaved=recoverLayout(saved,recoveredGood.layout),previous=recoverLayout(raw,recoveredGood.layout);
 const layout=prune(previous.layout),savedLayout=saved===null?layout:prune(recoveredSaved.layout),goodLayout=good===null?layout:prune(recoveredGood.layout);
 const count=Object.keys(previous.layout.desktop).length-Object.keys(layout.desktop).length;
 const warnings=[...previous.warnings,...recoveredSaved.warnings.map(w=>`${SAVED_KEY}: ${w}`),...recoveredGood.warnings.map(w=>`${GOOD_KEY}: ${w}`),...(count?[`${count} previous Dev overrides archived; pre-polish layout restored.`]:[])];
 let session=defaultSession(),writable=true;
 try {
  const persist=(key:string,value:string,original:string|null)=>value!==original&&storage.setItem(key,value);
  persist(LAYOUT_KEY,JSON.stringify(layout),raw);
  (saved===null||recoveredSaved.warnings.length>0||restorePrePolish)&&persist(SAVED_KEY,JSON.stringify(savedLayout),saved);
  (good===null||recoveredGood.warnings.length>0||restorePrePolish)&&persist(GOOD_KEY,JSON.stringify(goodLayout),good);
  persist(REVISION_KEY,"element-2",revision);
  const recovered=editorStore?recoverEditorSession(requireAccess,editorStore):{session,warnings:[]};session=recovered.session;warnings.push(...recovered.warnings);
 } catch(error) {
  // TODO: human review of Latin recovery-write copy; immutable raw archives remain intact.
  writable=false;warnings.push(`The recovered layout could not be saved; the original backup is preserved. ${String(error)}`);
 }
 // TODO: human review of the recovery notice; raw Dev layouts are archived before repair.
 return {layout,session,warnings,writable};
}

export function layoutCheckpoints(requireAccess:()=>void,storage:Store) {
 const read=(key:string):Layout=>{requireAccess();const raw=storage.getItem(key);return raw===null?emptyLayout():importLayout(raw);};
 const save=(value:Layout,good:boolean)=>{requireAccess();validateLayout(value);storage.setItem(SAVED_KEY,JSON.stringify(value));good&&storage.setItem(GOOD_KEY,JSON.stringify(value));};
 return {
  saved:()=>read(SAVED_KEY),good:()=>read(GOOD_KEY),save,
  export:(value:Layout)=>{requireAccess();validateLayout(value);return JSON.stringify({version:1,overrides:value,recovery:{saved:read(SAVED_KEY),good:read(GOOD_KEY),archive:storage.getItem(LAYOUT_ARCHIVE_KEY)}},null,2);},
  import:(text:string):Layout=>{
   requireAccess();const value=importLayout(text),parsed=JSON.parse(text),recovery=parsed.recovery;
   assertLocal(recovery===undefined||recovery!==null&&typeof recovery==="object"&&Object.keys(recovery).sort().join()==="archive,good,saved");
   const saved=recovery?.saved??value,good=recovery?.good??emptyLayout(),archive=recovery?.archive??null;
   validateLayout(saved);validateLayout(good);assertLocal(archive===null||typeof archive==="string");
   layoutStorage(requireAccess,storage).save(value);storage.setItem(SAVED_KEY,JSON.stringify(saved));storage.setItem(GOOD_KEY,JSON.stringify(good));archive!==null&&storage.setItem(LAYOUT_ARCHIVE_KEY,archive);
   return value;
  },
 };
}
