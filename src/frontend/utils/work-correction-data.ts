import { assertLocal } from "./local-records.ts";
import { graceMillis } from "./timer-policy.ts";
import type { TimerState } from "../../shared/types.ts";

export interface WorkSlice { start:number;end:number;from:"tracking_paused"|"paused"|"breaking"|"untracked";graceStart?:number;graceEnd?:number }
export interface WorkCorrection { source:"manual-correction";reason:"user-adjustment";treatment:"reclassify"|"additional";sessionStartedAt:number|null;sessionId:string|null;slices:WorkSlice[];breakBefore?:TimerState }
export const sliceMinutes=(slice:{start:number;end:number})=>(slice.end-slice.start)/60000;
export const correctedBreak=(correction?:WorkCorrection)=>correction?.slices.filter(slice=>slice.from==="breaking").reduce((sum,slice)=>sum+sliceMinutes(slice),0)??0;
export const refundedBreak=(correction?:WorkCorrection)=>correction?.slices.filter(slice=>slice.from==="breaking").reduce((sum,slice)=>sum+sliceMinutes(slice)-graceMillis(slice.start,slice.end,slice.graceStart??slice.end,slice.graceEnd??slice.start)/60000,0)??0;
export function validateWorkCorrection(value:WorkCorrection,minutes:number):void {
 assertLocal(value!==null&&typeof value==="object"&&value.source==="manual-correction"&&value.reason==="user-adjustment"&&["reclassify","additional"].includes(value.treatment));
 assertLocal(value.sessionStartedAt===null||Number.isFinite(value.sessionStartedAt)&&value.sessionStartedAt>=0);assertLocal(value.sessionId===null||typeof value.sessionId==="string"&&value.sessionId.length>0);
 assertLocal((value.sessionStartedAt===null)===(value.sessionId===null));
 assertLocal(Array.isArray(value.slices));
 value.slices.forEach(slice=>{assertLocal(slice!==null&&typeof slice==="object"&&Number.isFinite(slice.start)&&Number.isFinite(slice.end)&&slice.start>=0&&slice.end>slice.start&&["tracking_paused","paused","breaking","untracked"].includes(slice.from));assertLocal((slice.graceStart===undefined)===(slice.graceEnd===undefined)&&[slice.graceStart,slice.graceEnd].every(at=>at===undefined||Number.isFinite(at)));assertLocal(value.treatment==="reclassify"?slice.from!=="untracked":slice.from==="untracked");});
 const ordered=[...value.slices].sort((a,b)=>a.start-b.start);assertLocal(ordered.every((slice,i)=>i===0||slice.start>=ordered[i-1].end));
 const timed=value.slices.reduce((sum,slice)=>sum+sliceMinutes(slice),0);assertLocal(value.slices.length===0&&value.treatment==="additional"||Math.abs(timed-minutes)<1e-8);
}
export function unionWindows(windows:Array<{start:number;end:number}>):Array<{start:number;end:number}> {
 return windows.filter(window=>window.end>window.start).sort((a,b)=>a.start-b.start).reduce<Array<{start:number;end:number}>>((result,window)=>{const last=result.at(-1),join=last!==undefined&&last.end>=window.start;return join?[...result.slice(0,-1),{start:last.start,end:Math.max(last.end,window.end)}]:[...result,{...window}];},[]);
}
