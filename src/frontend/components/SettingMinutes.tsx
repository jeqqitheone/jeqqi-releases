import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect,useId,useState } from "react";

export function SettingMinutes({label,value,min,max,onCommit}:{label:string;value:number;min:number;max:number;onCommit:(value:number)=>void}) {
  const [draft,setDraft]=useState(String(value)),[invalid,setInvalid]=useState(false),id=useId();
  useEffect(()=>setDraft(String(value)),[value]);
  const commit=()=>{
    const next=Number(draft),valid=draft.trim().length>0&&Number.isInteger(next)&&next>=min&&next<=max;
    setInvalid(!valid);
    if(valid&&next!==value)onCommit(next);
  };
  // TODO: human review of specification labels and Latin validation copy.
  return <div className="setting-minutes" data-layout-context={layoutEditingBuild ? label : undefined} data-layout-id={layoutEditingBuild ? "setting-minutes-setting-minutes-736f95" : undefined}><label htmlFor={id} data-layout-id={layoutEditingBuild ? "setting-minutes-label-7cdc9d" : undefined}>{label}</label><span className="settings-field" data-layout-id={layoutEditingBuild ? "setting-minutes-settings-field-25b329" : undefined}><input id={id} aria-label={label} aria-invalid={invalid} aria-describedby={invalid?`${id}-error`:undefined} type="number" min={min} max={max} step={1} value={draft} onChange={event=>setDraft(event.currentTarget.value)} onBlur={commit} onKeyDown={event=>{event.key==="Enter"&&(event.preventDefault(),commit());}} onWheel={event=>event.currentTarget.blur()} data-layout-id={layoutEditingBuild ? "setting-minutes-input-3702ff" : undefined}/>minutes</span>{invalid&&<p id={`${id}-error`} role="alert" data-layout-id={layoutEditingBuild ? "setting-minutes-enter-a-whole-nu-9dc455" : undefined}>Enter a whole number from {min} to {max}. The saved value has not changed.</p>}</div>;
}
