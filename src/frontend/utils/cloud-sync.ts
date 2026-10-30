import {layoutEditingBuild} from "./layout-tags.ts";
import {exportCloudLayouts,importCloudLayouts} from "./cloud-layouts.ts";
import {getAuthUser} from "./auth.ts";
import {loadSalah,SALAH_KEY} from "./salah.ts";
import {invoke} from "@tauri-apps/api/core";
import {assertLocal} from "./local-records.ts";
import {createFullBackup,inspectFullBackup,restoreFullBackup,type FullBackup} from "./data-backup.ts";
import {getLocalProfile,LOCAL_PROFILE_KEY} from "./local-profile.ts";
export const CLOUD_KEY="jeqqi.cloud.v1";
export interface CloudState {version:1;subject:string;profileId:string;consent:boolean;auto:boolean;lastBackupAt:number|null;lastHash:string|null;error:string|null;baseHash?:string}
export interface CloudBackup {id:string;bytes:number;parts:number;createdAt:string}
export interface CloudResult {accountId:string;backups?:CloudBackup[];backup?:CloudBackup;snapshot?:string;head?:{id:string;revision:number}|null}
export function loadCloudState():CloudState|null {
 const p=JSON.parse(localStorage.getItem(CLOUD_KEY)??"null") as CloudState|null;
 assertLocal(p?.baseHash===undefined||/^[a-f0-9]{64}$/.test(p.baseHash));
 assertLocal(p===null||p.version===1&&typeof p.subject==="string"&&typeof p.profileId==="string"&&typeof p.consent==="boolean"&&typeof p.auto==="boolean"&&(p.lastBackupAt===null||Number.isFinite(p.lastBackupAt))&&(p.lastHash===null||/^[a-f0-9]{64}$/.test(p.lastHash))&&(p.error===null||typeof p.error==="string"));return p;
}
export function saveCloudState(p:CloudState){localStorage.setItem(CLOUD_KEY,JSON.stringify(p));window.dispatchEvent(new Event("jeqqi-cloud"));}
export function cloudConsent(subject:string,auto=false):CloudState {const p={version:1 as const,subject,profileId:getLocalProfile().id,consent:true,auto,lastBackupAt:null,lastHash:null,error:null};saveCloudState(p);return p;}
export function cloudReady():boolean {const timer=JSON.parse(localStorage.getItem("jeqqi.timerState")??"null");return (timer===null||!["working","breaking"].includes(timer.mode))&&loadSalah().active===null;}
const layoutIdentity=()=>getAuthUser()?`user:${getAuthUser()!.id}`:`local:${getLocalProfile().id}`;
export function cloudSnapshot():FullBackup {
 assertLocal(cloudReady());
 assertLocal(localStorage.getItem("jeqqi.accountingTransaction")===null);
 const backup=createFullBackup(),{devLayouts,...ordinary}=backup;
 const portable=devLayouts===undefined?undefined:exportCloudLayouts(devLayouts,layoutIdentity());
 const raw=ordinary.localStorage[LOCAL_PROFILE_KEY];
 const profile=raw===null?null:JSON.parse(raw);
 ordinary.localStorage[LOCAL_PROFILE_KEY]=profile===null?null:JSON.stringify({id:profile.id,displayName:profile.displayName,createdAt:profile.createdAt});
 const result={...ordinary,...(portable===undefined?{}:{devLayouts:portable})};inspectFullBackup(result);return result;
}
export const snapshotHash=async(content:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(content)))).map(b=>b.toString(16).padStart(2,"0")).join("");
export async function cloudCall(action:"list"|"upload"|"download"|"sync_get"|"sync_publish",subject:string,extra:{snapshot?:string;snapshotId?:string;expectedRevision?:number}={}):Promise<CloudResult> {
 const result=await invoke<CloudResult>("cloud_backups",{action,expectedSubject:subject,...extra});assertLocal(result!==null&&typeof result.accountId==="string"&&result.accountId.length>0);return result;
}
export function cloudAccount(subject:string):CloudState {
 const raw=localStorage.getItem(LOCAL_PROFILE_KEY);assertLocal(raw!==null);const profile=JSON.parse(raw),state=loadCloudState();assertLocal(profile!==null&&typeof profile==="object"&&typeof profile.id==="string"&&profile.id.length>0);assertLocal(state!==null&&state.consent&&state.subject===subject&&state.profileId===profile.id&&profile.google?.subject===subject);return state;
}
interface PendingUpload {version:1;subject:string;profileId:string;snapshot:string;hash:string}
const uploadFlights=new Map<string,Promise<CloudBackup|null>>();
const pendingKey=(subject:string,profileId:string)=>`jeqqi.cloud.pending.${encodeURIComponent(profileId)}.${encodeURIComponent(subject)}`;
async function performUpload(subject:string):Promise<CloudBackup|null> {
 const state=cloudAccount(subject),snapshot=JSON.stringify(cloudSnapshot()),hash=await snapshotHash(snapshot),key=pendingKey(subject,state.profileId);
 const pending=JSON.parse(localStorage.getItem(key)??"null") as PendingUpload|null;
 assertLocal(pending===null||pending.version===1&&pending.subject===subject&&pending.profileId===state.profileId&&typeof pending.snapshot==="string"&&/^[a-f0-9]{64}$/.test(pending.hash));
 const candidate:PendingUpload={version:1,subject,profileId:state.profileId,snapshot,hash};
 const jobs=[pending,...(hash===state.lastHash?[]:[candidate])].filter((job):job is PendingUpload=>job!==null).filter((job,i,all)=>all.findIndex(other=>other.hash===job.hash)===i);
 let result:CloudBackup|null=null;
 for(const job of jobs){
  inspectFullBackup(JSON.parse(job.snapshot));assertLocal(new TextEncoder().encode(job.snapshot).length<=16000000&&await snapshotHash(job.snapshot)===job.hash);
  assertLocal(cloudReady()&&cloudAccount(subject).profileId===state.profileId);
  const raw=JSON.stringify(job);localStorage.setItem(key,raw);
  const uploaded=await cloudCall("upload",subject,{snapshot:job.snapshot});assertLocal(uploaded.backup?.id===job.hash);
  const current=cloudAccount(subject);assertLocal(current.profileId===state.profileId&&localStorage.getItem(key)===raw);
  saveCloudState({...current,lastBackupAt:Date.now(),lastHash:job.hash,error:null});localStorage.removeItem(key);result=uploaded.backup;
 }
 return result;
}
export async function uploadCloud(subject:string):Promise<CloudBackup|null> {
 const key=pendingKey(subject,cloudAccount(subject).profileId),flight=uploadFlights.get(key)??performUpload(subject).finally(()=>uploadFlights.delete(key));uploadFlights.set(key,flight);return flight;
}
export function compareCloud(local:FullBackup,remote:unknown) {
 const backup=inspectFullBackup(remote);const a=local.productivity,b=backup.productivity;
 const records=(value:unknown)=>Array.isArray(value)?value:[];
 return {localTasks:records(a.tasks).length,remoteTasks:records(b.tasks).length,localSessions:records(a.sessionHistory).length,remoteSessions:records(b.sessionHistory).length,before:JSON.stringify(local),equal:JSON.stringify(local)===JSON.stringify(backup),conflict:JSON.stringify(a)!==JSON.stringify(b),backup};
}
export function restoreCloud(content:string,expectedLocal?:string):void {
 assertLocal(expectedLocal===undefined||JSON.stringify(cloudSnapshot())===expectedLocal);
 const backup=inspectFullBackup(JSON.parse(content));
 assertLocal(cloudReady());
 assertLocal(backup.timerState===null||!["working","breaking"].includes(String(backup.timerState.mode)));
 assertLocal(JSON.parse(backup.localStorage[SALAH_KEY]??'{"active":null}').active===null);
 const rollback=JSON.stringify(createFullBackup());
 localStorage.setItem(`jeqqi.cloud.before-restore.${Date.now()}-${crypto.randomUUID()}`,rollback);
 layoutEditingBuild&&backup.devLayouts!==undefined&&(backup.devLayouts=importCloudLayouts(backup.devLayouts,localStorage.getItem("jeqqi.dev.layout.owner.v1"),layoutIdentity()));
 backup.localStorage[LOCAL_PROFILE_KEY]=JSON.stringify(getLocalProfile());restoreFullBackup(JSON.stringify(backup));
}

export interface SyncReview {head:{id:string;revision:number}|null;localHash:string;local:FullBackup;remote:FullBackup|null;localChanged:boolean;remoteChanged:boolean}
export async function reviewCloudSync(subject:string):Promise<SyncReview>{
 cloudAccount(subject);const local=cloudSnapshot(),localHash=await snapshotHash(JSON.stringify(local)),{head}=await cloudCall("sync_get",subject);assertLocal(head!==undefined);
 cloudAccount(subject);const remote=head===null?null:inspectFullBackup(JSON.parse((await cloudCall("download",subject,{snapshotId:head.id})).snapshot!));const state=cloudAccount(subject);
 return {head,localHash,local,remote,localChanged:state?.baseHash!==localHash,remoteChanged:head!==null&&state?.baseHash!==head.id};
}
export async function publishCloudSync(subject:string,review:SyncReview):Promise<void>{
 cloudAccount(subject);assertLocal(await snapshotHash(JSON.stringify(cloudSnapshot()))===review.localHash);
 await uploadCloud(subject);assertLocal(await snapshotHash(JSON.stringify(cloudSnapshot()))===review.localHash);cloudAccount(subject);const result=await cloudCall("sync_publish",subject,{snapshotId:review.localHash,expectedRevision:review.head?.revision??0});assertLocal(result.head?.id===review.localHash);
 const state=cloudAccount(subject);saveCloudState({...state,baseHash:review.localHash});
}
export async function restoreCloudSync(subject:string,review:SyncReview):Promise<void>{
 cloudAccount(subject);assertLocal(review.remote!==null&&review.head!==null&&await snapshotHash(JSON.stringify(cloudSnapshot()))===review.localHash);
 const current=await cloudCall("sync_get",subject);assertLocal(current.head?.id===review.head.id&&current.head.revision===review.head.revision);
 assertLocal(await snapshotHash(JSON.stringify(cloudSnapshot()))===review.localHash);
 cloudAccount(subject);restoreCloud(JSON.stringify(review.remote));const state=loadCloudState();assertLocal(state?.subject===subject);saveCloudState({...state,baseHash:review.head.id});
}
