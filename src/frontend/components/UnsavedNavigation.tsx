import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect,useId,useRef,useState } from "react";
interface Editor {dirty:boolean;onSave:()=>void|Promise<void>;onDiscard:()=>void}
const editors=new Map<string,Editor>();
export function UnsavedNavigation(editor:Editor) {
  const id=useId();
  useEffect(()=>{editors.set(id,editor);return()=>{editors.delete(id);};},[id,editor.dirty,editor.onSave,editor.onDiscard]);
  return null;
}
export function UnsavedNavigationHost() {
  const [destination,setDestination]=useState<string|null>(null),[error,setError]=useState(false),[saving,setSaving]=useState(false),permit=useRef(false);
  const pending=()=>[...editors.values()].filter(editor=>editor.dirty);
  useEffect(()=>{
    const leave=(event:BeforeUnloadEvent)=>{if(!permit.current&&pending().length){event.preventDefault();event.returnValue="";}};
    const click=(event:MouseEvent)=>{const anchor=(event.target as Element).closest?.("a[href]") as HTMLAnchorElement|null;if(!pending().length||!anchor||anchor.target==="_blank"||anchor.hasAttribute("download"))return;event.preventDefault();setError(false);setDestination(anchor.href);};
    globalThis.window?.addEventListener?.("beforeunload",leave);globalThis.document?.addEventListener?.("click",click,true);
    return()=>{globalThis.window?.removeEventListener?.("beforeunload",leave);globalThis.document?.removeEventListener?.("click",click,true);};
  },[]);
  const navigate=()=>{permit.current=true;window.location.assign(destination!);};
  const save=async()=>{setSaving(true);try{for(const editor of pending())await editor.onSave();navigate();}catch{setError(true);}finally{setSaving(false);}};
  const discard=()=>{try{pending().forEach(editor=>editor.onDiscard());navigate();}catch{setError(true);}};
  // TODO: human review of specification-provided navigation copy and Latin failure copy.
  return destination&&<div role="dialog" aria-modal="true" aria-label="Unsaved changes" className="unsaved-navigation" data-layout-id={layoutEditingBuild ? "unsaved-navigat-unsaved-changes-074b96" : undefined}><p data-layout-id={layoutEditingBuild ? "unsaved-navigat-you-have-unsaved-21a782" : undefined}>You have unsaved changes.</p><button type="button" disabled={saving} onClick={()=>void save()} data-layout-id={layoutEditingBuild ? "unsaved-navigat-save-016e9e" : undefined}>Save</button><button type="button" disabled={saving} onClick={discard} data-layout-id={layoutEditingBuild ? "unsaved-navigat-discard-7bc64d" : undefined}>Discard</button><button type="button" disabled={saving} onClick={()=>setDestination(null)} data-layout-id={layoutEditingBuild ? "unsaved-navigat-cancel-ff0b38" : undefined}>Cancel</button>{error&&<p role="alert" data-layout-id={layoutEditingBuild ? "unsaved-navigat-could-not-save-y-a33de9" : undefined}>Could not save your changes.</p>}</div>;
}
