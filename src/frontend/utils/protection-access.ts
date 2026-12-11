import {assertLocal} from './local-records.ts';
import {validDate} from './adaptive-time.ts';
import type {AdaptiveStore} from './adaptive-types.ts';
import {validBlockName} from './cold-turkey-policy.ts';
export interface AccessPolicy {
 version:1;youtubeBlock:string;recreationBlock:string|null;meals:boolean;freeYoutube:boolean;freeRecreation:boolean;freeGeneral:boolean;
 offDuty:[boolean,boolean,boolean];allowBreak:boolean;mealMinutes:number;freeMinutes:number;mealDailyMinutes:number;freeDailyMinutes:number;disjointReviewed:boolean;
}
export interface AccessWindow {id:string;kind:'breakfast'|'lunch'|'dinner'|'suhur'|'iftar'|'free';start:number;end:number;youtube:boolean}
export interface AccessPlan {revision:string;windows:AccessWindow[]}
export interface AccessProposal {plan:AccessPlan;active:string|null}
let revisionCache:{canonical:string;revision:Promise<string>}|undefined;
function planRevision(windows:AccessWindow[]):Promise<string> {
 const canonical=JSON.stringify(windows);
 revisionCache=revisionCache?.canonical===canonical?revisionCache:{canonical,revision:crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical)).then(digest=>Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''))};
 return revisionCache.revision;
}
export const accessDefaults:AccessPolicy={version:1,youtubeBlock:'J.E.Q.Q.I. YouTube',recreationBlock:null,meals:false,freeYoutube:false,freeRecreation:false,freeGeneral:false,offDuty:[true,true,true],allowBreak:true,mealMinutes:60,freeMinutes:120,mealDailyMinutes:120,freeDailyMinutes:180,disjointReviewed:false};
export function validateAccess(p:AccessPolicy,general:string):void {
 assertLocal(p!==null&&typeof p==='object'&&Object.keys(p).sort().join()===Object.keys(accessDefaults).sort().join());
 const names=[general,p.youtubeBlock,...p.recreationBlock===null?[]:[p.recreationBlock]];
 assertLocal(p.version===1&&names.every(n=>typeof n==='string'&&validBlockName(n)&&n.toLowerCase()!=='frozen turkey')&&new Set(names.map(n=>n.toLowerCase())).size===names.length);
 assertLocal([p.meals,p.freeYoutube,p.freeRecreation,p.freeGeneral,p.allowBreak,p.disjointReviewed].every(v=>typeof v==='boolean')&&(!p.freeRecreation||p.recreationBlock!==null));
 assertLocal(Array.isArray(p.offDuty)&&p.offDuty.length===3&&p.offDuty.every(v=>typeof v==='boolean'));
 assertLocal([[p.mealMinutes,90],[p.freeMinutes,180],[p.mealDailyMinutes,360],[p.freeDailyMinutes,180]].every(([n,max])=>Number.isSafeInteger(n)&&n>=1&&n<=max));
}
export async function accessProposal(store:AdaptiveStore,now:number):Promise<AccessProposal> {
 const kinds=['breakfast','lunch','dinner','suhur','iftar','free'];
 const windows:AccessWindow[]=store.events.filter(e=>store.preferences.enabled&&e.source==='builtin'&&kinds.includes(e.activity)&&e.id===`${e.date}:${e.activity}`&&validDate(e.date)&&(e.activity==='free'||e.youtube&&store.preferences.access.meals)&&!['done','missed','skipped'].includes(store.records[e.id]?.state??'planned')&&e.start>=now-86_400_000&&e.end>now&&e.end<=now+14*86_400_000).map(e=>({id:e.uid??e.id,kind:e.activity as AccessWindow['kind'],start:e.start,end:e.end,youtube:e.youtube&&(e.activity==='free'?store.preferences.access.free:store.preferences.access.meals)})).sort((a,b)=>a.id.localeCompare(b.id,'en'));
 assertLocal(windows.length<=128&&new Set(windows.map(w=>w.id)).size===windows.length&&windows.every(w=>validDate(w.id.split(':')[0])&&w.id===`${w.id.split(':')[0]}:${w.kind}`&&Number.isSafeInteger(w.start)&&Number.isSafeInteger(w.end)&&w.start<w.end));
 const active=windows.filter(w=>store.events.some(e=>(e.uid??e.id)===w.id&&store.records[e.id]?.state==='active')&&now>=w.start&&now<w.end);
 assertLocal(active.length<=1);
 return {plan:{revision:await planRevision(windows),windows},active:active[0]?.id??null};
}
