import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {useState} from "react";
import type {SubtaskRecord} from "../../shared/types.ts";
import {validSubtaskTitle} from "../utils/subtasks.ts";
import "./subtask-row.css";
import { OrderControls, orderDragOver, orderDrop,clearOrderHint } from "./OrderControls.tsx";
import {orderTarget} from "../utils/order-pointer.ts";
export function SubtaskRow({subtask,onRename,onToggle,order}:{subtask:SubtaskRecord;onRename:(title:string)=>void;onToggle:()=>void;order?:{list:string;first:boolean;last:boolean;onMove:(delta:-1|1)=>void;onDrop:(id:string,after:boolean)=>void}}) {
  const [editing,setEditing]=useState(false),[title,setTitle]=useState(subtask.title);
  const cancel=()=>{setEditing(false);setTitle(subtask.title);};
  // TODO: human review of specification-provided inline subtask labels.
  return <div ref={order&&orderTarget(order.list,order.onDrop)} data-layout-instance={layoutEditingBuild ? subtask.id : undefined} className="subtask-row" onDragLeave={clearOrderHint} onDragOver={event=>order&&orderDragOver(event,order.list)} onDrop={event=>order&&orderDrop(event,order.list,order.onDrop)} data-layout-id={layoutEditingBuild ? "subtask-row-subtask-row-016076" : undefined}>
    {order&&<OrderControls id={subtask.id} label={subtask.title} {...order}/>}
    <input type="checkbox" aria-label={subtask.title} checked={subtask.completed} onChange={onToggle} data-layout-id={layoutEditingBuild ? "subtask-row-input-c6497b" : undefined}/>
    {editing?<form data-layout-id={layoutEditingBuild ? "subtask-row-form-8444dc" : undefined} onSubmit={event=>{event.preventDefault();event.stopPropagation();validSubtaskTitle(title)&&onRename(title);setEditing(false);}}>
      <input aria-label="Subtask title" autoFocus required maxLength={500} value={title} onChange={event=>setTitle(event.currentTarget.value)} onKeyDown={event=>event.key==="Escape"&&(event.preventDefault(),event.stopPropagation(),cancel())} data-layout-id={layoutEditingBuild ? "subtask-row-subtask-title-e08ce6" : undefined}/>
      <button type="submit" disabled={!validSubtaskTitle(title)} data-layout-id={layoutEditingBuild ? "subtask-row-save-107c1c" : undefined}>Save</button><button type="button" onClick={cancel} data-layout-id={layoutEditingBuild ? "subtask-row-cancel-960002" : undefined}>Cancel</button>
    </form>:<><span data-layout-id={layoutEditingBuild ? "subtask-row-span-c4311f" : undefined}>{subtask.title}</span><button type="button" className="task-inline-action" onClick={event=>{event.stopPropagation();setTitle(subtask.title);setEditing(true);}} data-layout-id={layoutEditingBuild ? "subtask-row-task-inline-acti-5e03ef" : undefined}>Edit</button></>}
  </div>;
}
