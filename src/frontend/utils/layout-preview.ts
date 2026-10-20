import { useSyncExternalStore } from "react";
import { layoutEditingBuild } from "./layout-tags.ts";
import type { LayoutVariant } from "./conditional-layout.ts";

// Display-only preview. Salah scheduling, locks and persisted settings never read it.
let preview:LayoutVariant|null=null;
const listeners=new Set<()=>void>();
export const setLayoutPreview=(value:LayoutVariant|null)=>{preview=value;listeners.forEach(listener=>listener());};
export function useLayoutPreview() {
 return useSyncExternalStore(listener=>{layoutEditingBuild&&listeners.add(listener);return()=>{listeners.delete(listener);};},()=>layoutEditingBuild?preview:null,()=>null);
}
