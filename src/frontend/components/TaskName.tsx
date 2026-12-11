import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {useState} from 'react';
import {validTaskName} from '../utils/task-name.ts';
export function TaskName({name,onSave,label='Task name'}:{name:string;onSave:(name:string)=>void;label?:string}) {
 const [draft,setDraft]=useState(name),[saved,setSaved]=useState(name);
 if(saved!==name){setSaved(name);setDraft(name);}
 const valid=validTaskName(draft),dirty=draft.trim()!==name;
 return <div data-layout-id={layoutEditingBuild ? "taskname-div-e71d11c8" : undefined} className="task-name-editor"><label data-layout-id={layoutEditingBuild ? "taskname-label-c322de36" : undefined}>{label}<input data-layout-id={layoutEditingBuild ? "taskname-input-fb8fd2e5" : undefined} aria-label={label} maxLength={500} value={draft} aria-invalid={!valid} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{e.key==='Enter'&&(e.preventDefault(),e.stopPropagation(),valid&&dirty&&onSave(draft));e.key==='Escape'&&(e.stopPropagation(),setDraft(name));}}/></label><button data-layout-id={layoutEditingBuild ? "taskname-button-df04dfc4" : undefined} type="button" disabled={!valid||!dirty} onClick={()=>onSave(draft)}>Save name</button>{!valid&&<small data-layout-id={layoutEditingBuild ? "taskname-small-bacd46d9" : undefined} role="alert">Enter a task name.</small>}</div>;
}
