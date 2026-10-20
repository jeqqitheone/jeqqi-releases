import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect,useRef,useState } from "react";
export function SettingSaved({value}:{value:unknown}) {
  const serialized=JSON.stringify(value),previous=useRef(serialized),[saved,setSaved]=useState(false);
  useEffect(()=>{const changed=previous.current!==serialized;previous.current=serialized;changed&&setSaved(true);const timer=setTimeout(()=>setSaved(false),2000);return()=>clearTimeout(timer);},[serialized]);
  // TODO: human review of specification-provided transient save feedback.
  return <p role="status" className="setting-saved" data-layout-id={layoutEditingBuild ? "setting-saved-setting-saved-fe6c74" : undefined}>{saved?"✓ Saved":""}</p>;
}
