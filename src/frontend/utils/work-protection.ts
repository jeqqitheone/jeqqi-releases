import {invoke,isTauri} from "@tauri-apps/api/core";
import type {TimerState} from "../../shared/types.ts";
import {assertLocal} from "./local-records.ts";
import {getPreferences,setPreferences} from "./settings-api.ts";
import {validBlockName} from "./cold-turkey-policy.ts";

export const PROTECTION_PREFERENCE="work_protection_v1";
import {validateAccess,type AccessPolicy,type AccessProposal} from "./protection-access.ts";
export interface ProtectionSettings {version:1;enabled:boolean;blockName:string;access?:AccessPolicy}
export const protectionDefaults:ProtectionSettings={version:1,enabled:false,blockName:"J.E.Q.Q.I. Work Restrictions"};
export interface ProtectionObservation {session:string|null;mode:TimerState["mode"];boundary:number;endedAt:number|null;salah:boolean}
export interface ProtectionStatus {blockName:string;sequence:number;desired:boolean;applied:boolean|null;pending:boolean;uncertain:boolean;code:string|null;auditCount:number}
export interface ProtectionReply {access?:{policy:AccessPolicy;revision:string|null;active:string|null;pending:boolean;recovered:boolean;grants:number;targets:ProtectionStatus[];logs:Array<{blockName:string;entry:{id:number;at:number;blocked:boolean;outcome:string;code:string}}> };available:boolean;mock:boolean;state:ProtectionStatus|null;error:string|null}
export const disconnected:ProtectionReply={available:false,mock:true,state:null,error:null};
export function protectionSettings(preferences:Record<string,string>):ProtectionSettings {
  const s=JSON.parse(preferences[PROTECTION_PREFERENCE]??JSON.stringify(protectionDefaults));
  assertLocal(s!==null&&typeof s==="object"&&Object.keys(s).sort().join()===[...Object.keys(protectionDefaults),...Object.hasOwn(s,"access")?["access"]:[]].sort().join());
  assertLocal(s.version===1&&typeof s.enabled==="boolean"&&typeof s.blockName==="string"&&validBlockName(s.blockName));
  s.access!==undefined&&validateAccess(s.access,s.blockName);
  return s;
}
export const loadProtectionSettings=async()=>protectionSettings(await getPreferences());
export async function saveProtectionSettings(s:ProtectionSettings):Promise<void> {
  protectionSettings({[PROTECTION_PREFERENCE]:JSON.stringify(s)});
  await setPreferences({...await getPreferences(),[PROTECTION_PREFERENCE]:JSON.stringify(s)});
}
export function protectionObservation(state:TimerState,salah:boolean):ProtectionObservation {
  const boundary=state.mode==="off_duty"?state.sessionEndedAt??0:state.runStartedAt??state.workStartTime??state.breakStartTime??state.trackingPausedAt??state.sessionStartedAt??0;
  assertLocal(Number.isSafeInteger(boundary)&&boundary>=0);
  return {session:state.sessionId??null,mode:state.mode,boundary,endedAt:state.sessionEndedAt??null,salah};
}
export const nextProtection=(mode:TimerState["mode"],salah=false)=>salah||["working","paused","tracking_paused"].includes(mode)?"Blocked":"Unblocked";
export const readProtection=async(observation:ProtectionObservation|null=null,blockName=protectionDefaults.blockName,access:AccessProposal|null=null):Promise<ProtectionReply>=>isTauri()
  ?invoke("work_protection",{observation,blockName,access}):{...disconnected,error:"Work Protection requires the Windows desktop application."};
