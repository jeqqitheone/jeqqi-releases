import { layoutEditingBuild } from "../utils/layout-tags.ts";
import type { DragEvent } from "react";
import {useEffect,useRef} from "react";
import {orderPointer} from "../utils/order-pointer.ts";
import { assertLocal } from "../utils/local-records.ts";
import "./order-controls.css";

const mime = (list:string) => "application/x-jeqqi-order-"+[...new TextEncoder().encode(list)].map(byte=>byte.toString(16).padStart(2,"0")).join("");
const after = (event:DragEvent) => {const rect=event.currentTarget?.getBoundingClientRect?.();return rect!==undefined&&event.clientY>rect.top+rect.height/2;};
export const clearOrderHint = (event:DragEvent) => {event.currentTarget?.removeAttribute?.("data-order-drop");};
export const orderDragOver = (event: DragEvent,list:string) => event.dataTransfer.types.includes(mime(list)) && (()=>{
  event.preventDefault();event.stopPropagation?.();event.dataTransfer.dropEffect="move";
  event.currentTarget?.setAttribute?.("data-order-drop",after(event)?"after":"before");
})();
export function orderDrop(event: DragEvent, list: string, accept: (id: string,after:boolean) => void): void {
  event.stopPropagation();
  event.dataTransfer.types.includes(mime(list)) && (() => {
    event.preventDefault();
    const source = event.dataTransfer.getData(mime(list));
    assertLocal(source.length>0);
    accept(source,after(event));clearOrderHint(event);
  })();
}

export function OrderControls({ id, list, first, last, disabled = false, label=id, onMove }: {
  id: string; list: string; first: boolean; last: boolean; disabled?: boolean; label?:string; onMove: (delta: -1 | 1) => void;
}) {
  const cancel=useRef<(()=>void)|undefined>(undefined);
  useEffect(()=>()=>cancel.current?.(),[]);
  disabled=disabled||first&&last;
  // TODO: human review of Latin ordering labels. Manual is the specification-provided sort label.
  return <span className="order-controls" role="group" aria-label={`Reorder ${label}`} data-layout-id={layoutEditingBuild ? "order-controls-order-controls-38e41d" : undefined}>
    <button type="button" className="order-handle" aria-label="Drag to reorder" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" title={disabled ? "Only one item in this group, or reordering is unavailable" : "Drag to reorder"} disabled={disabled} draggable={!disabled} onPointerDown={event=>{event.button===0&&!disabled&&(cancel.current?.(),cancel.current=orderPointer(event,list,id,label));}} onKeyDown={event=>{const delta={ArrowUp:-1,ArrowDown:1}[event.key] as -1|1|undefined;event.altKey&&delta!==undefined&&!disabled&&!(delta===-1?first:last)&&(event.preventDefault(),event.stopPropagation(),onMove(delta));}} onDragEnd={event=>{event.currentTarget.removeAttribute("data-dragging");document.querySelectorAll("[data-order-drop]").forEach(element=>element.removeAttribute("data-order-drop"));}} onDragStart={event => {
      event.stopPropagation?.();event.currentTarget?.setAttribute?.("data-dragging","true");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(mime(list), id);
      event.dataTransfer.setDragImage&&(()=>{const preview=document.createElement("div");preview.className="order-preview";preview.textContent=label;document.body.append(preview);event.dataTransfer.setDragImage(preview,12,12);setTimeout(()=>preview.remove(),0);})();
    }} data-layout-id={layoutEditingBuild ? "order-controls-drag-to-reorder-17197e" : undefined}>☰</button>
    <button type="button" aria-label="Move up" title={first?"Already at the start of this group":"Move up within this group"} disabled={disabled || first} onClick={() => onMove(-1)} data-layout-id={layoutEditingBuild ? "order-controls-move-up-f4b90a" : undefined}>↑</button>
    <button type="button" aria-label="Move down" title={last?"Already at the end of this group":"Move down within this group"} disabled={disabled || last} onClick={() => onMove(1)} data-layout-id={layoutEditingBuild ? "order-controls-move-down-a1330b" : undefined}>↓</button>
  </span>;
}
