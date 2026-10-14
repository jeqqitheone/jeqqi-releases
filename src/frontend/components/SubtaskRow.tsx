import {useState} from "react";
import type {SubtaskRecord} from "../../shared/types.ts";
import {validSubtaskTitle} from "../utils/subtasks.ts";
import "./subtask-row.css";
export function SubtaskRow({subtask,onRename,onToggle}:{subtask:SubtaskRecord;onRename:(title:string)=>void;onToggle:()=>void}) {
  const [editing,setEditing]=useState(false),[title,setTitle]=useState(subtask.title);
  const cancel=()=>{setEditing(false);setTitle(subtask.title);};
  // TODO: human review of specification-provided inline subtask labels.
  return <div className="subtask-row">
    <input type="checkbox" aria-label={subtask.title} checked={subtask.completed} onChange={onToggle}/>
    {editing?<form onSubmit={event=>{event.preventDefault();event.stopPropagation();validSubtaskTitle(title)&&onRename(title);setEditing(false);}}>
      <input aria-label="Subtask title" autoFocus required maxLength={500} value={title} onChange={event=>setTitle(event.currentTarget.value)} onKeyDown={event=>event.key==="Escape"&&(event.preventDefault(),event.stopPropagation(),cancel())}/>
      <button type="submit" disabled={!validSubtaskTitle(title)}>Save</button><button type="button" onClick={cancel}>Cancel</button>
    </form>:<><span>{subtask.title}</span><button type="button" className="task-inline-action" onClick={event=>{event.stopPropagation();setTitle(subtask.title);setEditing(true);}}>Edit</button></>}
  </div>;
}
