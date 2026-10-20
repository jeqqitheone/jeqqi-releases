import { validateLayout,type Layout } from "./dev-layout.ts";
import { assertLocal } from "./local-records.ts";

export const CANVAS_CHECKPOINTS_KEY="jeqqi.dev.layout.checkpoints.v1";
export interface CanvasCheckpoint {id:string;at:number;layout:Layout}
export function validateCheckpoints(value:unknown):asserts value is CanvasCheckpoint[] {
 assertLocal(Array.isArray(value));
 value.forEach(row=>{assertLocal(row!==null&&typeof row==="object"&&Object.keys(row).sort().join()==="at,id,layout"&&typeof row.id==="string"&&Number.isFinite(row.at));validateLayout(row.layout);});
 assertLocal(new Set(value.map(row=>row.id)).size===value.length);
}
export function canvasCheckpoints(requireAccess:()=>void,storage:Pick<Storage,"getItem"|"setItem">) {
 const list=():CanvasCheckpoint[]=>{requireAccess();const rows:unknown=JSON.parse(storage.getItem(CANVAS_CHECKPOINTS_KEY)??"[]");validateCheckpoints(rows);return rows;};
 const restore=(rows:unknown)=>{requireAccess();validateCheckpoints(rows);storage.setItem(CANVAS_CHECKPOINTS_KEY,JSON.stringify(rows));};
 const save=(layout:Layout)=>{requireAccess();validateLayout(layout);const rows=list(),entry={id:crypto.randomUUID(),at:Date.now(),layout};restore([...rows,entry]);return entry;};
 return {list,save,restore};
}
