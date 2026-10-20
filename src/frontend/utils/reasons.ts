import { awayDefaults,type AwayReason } from "./away-reasons.ts";
import type { ProductivityStore } from "./productivity.ts";
import { assertLocal } from "./local-records.ts";
export type ReasonType="away"|"break";
export const reasonKey=(type:ReasonType)=>type==="away"?"awayReasons":"breakReasons";
// TODO: human review of the exact specification-provided Break defaults. Other and Skip remain chooser actions.
export const reasonDefaults=(type:ReasonType):AwayReason[]=>type==="away"?awayDefaults():["Food","Bathroom","Stretch","Coffee / Drink","Short Rest","Phone","Social","Other"].map((text,index)=>({id:text==="Other"?"break-other":`break-default:${index}`,text,enabled:true}));
export const validReasonText=(text:string,reasons:AwayReason[],id?:string)=>text.trim().length>0&&text.trim().length<=80&&(!["other","skip"].includes(text.trim().toLocaleLowerCase())||id==="break-other"&&text.trim().toLocaleLowerCase()==="other")&&!reasons.some(reason=>reason.id!==id&&reason.text.trim().toLocaleLowerCase()===text.trim().toLocaleLowerCase());
export function validateReasons(value:unknown):asserts value is AwayReason[] {
  assertLocal(Array.isArray(value));
  value.forEach(reason=>assertLocal(reason!==null&&typeof reason==="object"&&typeof reason.id==="string"&&reason.id.length>0&&typeof reason.text==="string"&&validReasonText(reason.text,[],reason.id)&&typeof reason.enabled==="boolean"));
  assertLocal(new Set(value.map(reason=>reason.id)).size===value.length&&new Set(value.map(reason=>reason.text.trim().toLocaleLowerCase())).size===value.length);
}
export function reasonList(store:ProductivityStore,type:ReasonType):AwayReason[] {
  const list=store[reasonKey(type)]??reasonDefaults(type);validateReasons(list);return list;
}
