import {invoke,isTauri} from "@tauri-apps/api/core";
import {isPermissionGranted} from "@tauri-apps/plugin-notification";
import {assertLocal} from "./local-records.ts";
import {prayerDay,prayerDate,type PrayerOccurrence,type PrayerSettings,type SalahName} from "./prayer-times.ts";
import {loadSalah,type SalahState} from "./salah.ts";
import {SALAH_MESSAGES} from "./salah-reminders.ts";
import {recordPrayerDiagnostic,type PrayerDiagnostic} from "./prayer-diagnostics.ts";

// Delivery attempts are device-local; locks, accounting and portable backups never own this ledger.
export const PRAYER_ALERTS_KEY="jeqqi.prayer-alerts.v1";
export type PrayerAlert={key:string;kind:"audio"|"notification";prayer:PrayerOccurrence;advance?:number};
interface PrayerLedger {version:1;claimed:string[];verses?:Record<string,string>}
// Sahih International excerpts verified through quran.ai; complete source texts are recorded in the qualification report.
export const PRAYER_VERSES=["salah-01","salah-02","salah-04","salah-05","salah-11"] as const;
export const PRAYER_TRANSLATION={name:"Sahih International",edition:"en-sahih-international",source:"Quran.com",excerpt:true} as const;
export const PRAYER_PASSAGE_SOURCES=PRAYER_VERSES.map(id=>{const verse=SALAH_MESSAGES.find(message=>message.id===id);assertLocal(verse?.kind==="quran");return {id,...PRAYER_TRANSLATION,reference:verse.reference,url:`https://quran.com/${verse.reference.replace("Qur'an ","")}?translations=20`};});
const chooseVerse=(random:()=>number=Math.random)=>{const n=random();assertLocal(n>=0&&n<1);return PRAYER_VERSES[Math.floor(n*PRAYER_VERSES.length)];};
export const prayerNotificationsEnabled=(settings:PrayerSettings)=>settings.notificationsEnabled??settings.enabled;
export interface PrayerNotificationStatus {enabled:boolean|null;setting:"enabled"|"application"|"user"|"policy"|"manifest"|"unavailable";shell:number|null;appId:string;productName:string;executable:string;historyCount:number|null;historyMatches:number|null;historyError:string|null}
export async function prayerNotificationStatus(probe?:{title:string;body:string}):Promise<PrayerNotificationStatus> {
 const status=await invoke<PrayerNotificationStatus>("prayer_notification_status",{probe:probe??null});
 assertLocal(status!==null&&typeof status==="object"&&["enabled","application","user","policy","manifest","unavailable"].includes(status.setting)&&(status.enabled===null||typeof status.enabled==="boolean")&&(status.shell===null||Number.isInteger(status.shell)&&status.shell>=1&&status.shell<=7));
 assertLocal(status.enabled===({enabled:true,application:false,user:false,policy:false,manifest:false,unavailable:null}[status.setting]));
 assertLocal([status.appId,status.productName,status.executable].every(v=>typeof v==="string"&&v.length>0));
 assertLocal([status.historyCount,status.historyMatches].every(v=>v===null||Number.isInteger(v)&&v>=0));
 assertLocal(status.historyError===null||typeof status.historyError==="string");
 return status;
}
const event=(prayer:PrayerOccurrence,kind:PrayerAlert["kind"],advance?:number):PrayerAlert=>({prayer,kind,key:`${kind}:${prayer.key}${advance===undefined?"":`:advance:${advance}`}`,...(advance===undefined?{}:{advance})});
export const prayerAlertSchedule=(settings:PrayerSettings,at:number):PrayerOccurrence[]=>[-1,0,1].flatMap(offset=>prayerDay(settings,prayerDate(settings,at,offset))).sort((a,b)=>a.at-b.at);
export function planPrayerAlerts(state:SalahState,at:number,since:number,times=prayerAlertSchedule(state.settings,at)):PrayerAlert[] {
 assertLocal(Number.isFinite(at)&&Number.isFinite(since));
 const settings=state.settings,cutoff=Math.max(since,state.alertsConfiguredAt??state.configuredAt,at-60000);
 const current=times.filter(p=>p.at>cutoff&&p.at<=at).slice(-1);
 const advances=times.filter(p=>p.at>at).flatMap(prayer=>settings.advanceMinutes.map(advance=>({prayer,advance,at:prayer.at-advance*60000}))).filter(e=>e.at>cutoff&&e.at<=at).sort((a,b)=>a.at-b.at).slice(-1);
 return [...current.flatMap(prayer=>[event(prayer,"notification"),event(prayer,"audio")]),...advances.map(e=>event(e.prayer,"notification",e.advance))];
}
function ledger():PrayerLedger {
 const value=JSON.parse(localStorage.getItem(PRAYER_ALERTS_KEY)??JSON.stringify({version:1,claimed:loadSalah().notified.map(key=>`notification:${key}`)})) as PrayerLedger;
 assertLocal(value!==null&&value.version===1&&Array.isArray(value.claimed)&&value.claimed.every(key=>typeof key==="string"&&/^(audio|notification):\d{4}-\d{2}-\d{2}:(Fajr|Dhuhr|Asr|Maghrib|Isha)(:advance:(5|10|15))?$/.test(key))&&new Set(value.claimed).size===value.claimed.length);
 assertLocal(value.verses===undefined||value.verses!==null&&typeof value.verses==="object"&&!Array.isArray(value.verses)&&Object.entries(value.verses).every(([key,id])=>/^\d{4}-\d{2}-\d{2}:(Fajr|Dhuhr|Asr|Maghrib|Isha)$/.test(key)&&PRAYER_VERSES.includes(id as typeof PRAYER_VERSES[number])));
 return value;
}
export async function claimPrayerAlert(alert:PrayerAlert,allowed:()=>boolean):Promise<boolean> {
 return navigator.locks.request(PRAYER_ALERTS_KEY,()=>{const value=ledger(),fresh=allowed()&&!value.claimed.includes(alert.key);const verses={...value.verses};fresh&&alert.kind==="notification"&&(verses[alert.prayer.key]??=chooseVerse());fresh&&localStorage.setItem(PRAYER_ALERTS_KEY,JSON.stringify({...value,verses,claimed:[...value.claimed,alert.key]}));return fresh;});
}
export function prayerNotification(name:SalahName,advance?:number,occurrence?:string,random:()=>number=Math.random):{title:string;body:string} {
 const id=(occurrence===undefined?undefined:ledger().verses?.[occurrence])??chooseVerse(random);
 const verse=SALAH_MESSAGES.find(message=>message.id===id);assertLocal(verse?.kind==="quran");
 // TODO: human review of excerpt attribution, using specification wording and the verified translation name.
 const body=`${verse.text}\n${verse.reference}`;assertLocal(body.length<=280);
 return {title:advance===undefined?`${name} — It is time for Salah`:`${name} in ${advance} minutes.`,body};
}
export async function notifySalah(name:SalahName,advance?:number,allowed:()=>boolean=()=>true,occurrence?:string,onStatus:(status:PrayerNotificationStatus)=>void=()=>{}):Promise<boolean> {
 const record:PrayerDiagnostic={id:crypto.randomUUID(),at:Date.now(),source:occurrence===undefined?"manual":"scheduled",prayer:name,automaticEnabled:prayerNotificationsEnabled(loadSalah().settings),permission:null,nativeInvoked:false,nativeAccepted:false,error:null,status:null,history:null};
 await recordPrayerDiagnostic(record);
 try{
 if(!isTauri()){record.error="Native Windows notifications are unavailable in the browser.";await recordPrayerDiagnostic(record);return false;}
 record.permission=await isPermissionGranted();assertLocal(record.permission);
 const options=prayerNotification(name,advance,occurrence),status=await prayerNotificationStatus(options);record.status=status;onStatus(status);assertLocal(status.enabled!==false);
 if(!allowed()){record.error="Notification delivery was cancelled because its settings or window changed.";await recordPrayerDiagnostic(record);return false;}
  // TODO: human review of specification-provided prayer notification copy.
 // Await the plugin IPC: sendNotification's void wrapper discards asynchronous native errors.
 record.nativeInvoked=true;await recordPrayerDiagnostic(record);
 await invoke<void>("plugin:notification|notify",{options});record.nativeAccepted=true;await recordPrayerDiagnostic(record);
 // History proves presence in Notification Center, not that Windows displayed a banner.
 setTimeout(()=>{void prayerNotificationStatus(options).then(history=>recordPrayerDiagnostic({...record,history})).catch(error=>recordPrayerDiagnostic({...record,history:{...status,historyCount:null,historyMatches:null,historyError:String(error).slice(0,300)}}));},1200);
 return true;
 }catch(error){record.error=String(error).slice(0,300);await recordPrayerDiagnostic(record);throw error;}
}
