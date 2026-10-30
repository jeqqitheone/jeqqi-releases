import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {isTauri} from "@tauri-apps/api/core";
import {listen} from "@tauri-apps/api/event";
import {adhanAudio} from "../utils/adhan-audio.ts";
import {adhanAllowed,prayerDate,type PrayerOccurrence,type SalahName} from "../utils/prayer-times.ts";
import {loadSalah} from "../utils/salah.ts";
import {claimPrayerAlert,notifySalah,planPrayerAlerts,prayerAlertSchedule,prayerNotificationsEnabled,type PrayerAlert,type PrayerNotificationStatus} from "../utils/prayer-alerts.ts";
import "./prayer-alerts.css";
type NotificationTest=(name:SalahName,includeAudio:boolean)=>Promise<boolean>;
const PrayerAlertContext=createContext<{audioError:boolean;notificationError:boolean;status:PrayerNotificationStatus|null;test?:NotificationTest}>({audioError:false,notificationError:false,status:null});
export const usePrayerAlertStatus=()=>useContext(PrayerAlertContext);
export function PrayerAlertProvider({children}:{children:ReactNode}) {
 const [audioError,setAudioError]=useState(false),[notificationError,setNotificationError]=useState(false);
 const [status,setStatus]=useState<PrayerNotificationStatus|null>(null);
 const test=useRef<NotificationTest>(async()=>false);
 useEffect(()=>{
  let mounted=true,observedAt=Date.now(),playing:{audio:HTMLAudioElement;name:PrayerAlert["prayer"]["name"]}|null=null;
  let config=loadSalah();const schedules=new Map<string,PrayerOccurrence[]>();
  const stop=()=>{playing?.audio.pause();playing=null;};
  const allowed=(alert:PrayerAlert)=>{const current=loadSalah(),settings=current.settings;return mounted&&(alert.prayer.at-(alert.advance??0)*60000)>(current.alertsConfiguredAt??current.configuredAt)&&(alert.kind==="audio"?adhanAllowed(settings,alert.prayer.name):isTauri()&&prayerNotificationsEnabled(settings));};
  const play=async(name:SalahName):Promise<boolean>=>{
   stop();const audio=adhanAudio(loadSalah().settings.adhanVolume??100);playing={audio,name};
   audio.onended=()=>{playing?.audio===audio&&stop();};audio.onerror=()=>{mounted&&playing?.audio===audio&&(stop(),setAudioError(true));};
   try{await audio.play();return playing?.audio===audio;}catch(error){if(playing?.audio===audio){stop();throw error;}return false;}
  };
  const reportStatus=(value:PrayerNotificationStatus)=>{mounted&&setStatus(value);};
  const actions={audio:(alert:PrayerAlert)=>play(alert.prayer.name),notification:(alert:PrayerAlert)=>notifySalah(alert.prayer.name,alert.advance,()=>allowed(alert),alert.prayer.key,reportStatus)};
  const errors={audio:setAudioError,notification:setNotificationError};
  const deliver=async(alert:PrayerAlert)=>{
      // Only a fresh, durably recorded occurrence starts audio. Restoring the overlay has no audio effect.
   try{const fresh=await claimPrayerAlert(alert,()=>allowed(alert));fresh&&allowed(alert)&&await actions[alert.kind](alert)&&mounted&&errors[alert.kind](false);}
   catch{mounted&&allowed(alert)&&errors[alert.kind](true);}
  };
  const poll=()=>{const at=Date.now(),since=observedAt;observedAt=at;const key=JSON.stringify([prayerDate(config.settings,at),config.settings]),times=schedules.get(key)??prayerAlertSchedule(config.settings,at);schedules.clear();schedules.set(key,times);planPrayerAlerts(config,at,since,times).filter(allowed).forEach(alert=>void deliver(alert));};
  const refresh=()=>{config=loadSalah();const settings=config.settings;playing&&(playing.audio.volume=(settings.adhanVolume??100)/100,!adhanAllowed(settings,playing.name)&&stop());!prayerNotificationsEnabled(settings)&&setNotificationError(false);settings.adhanEnabled===false&&setAudioError(false);};
  test.current=async(name,includeAudio)=>{
   const attempt=async(kind:PrayerAlert["kind"],action:()=>Promise<boolean>)=>{try{const success=await action();mounted&&errors[kind](!success);return success;}catch{mounted&&errors[kind](true);return false;}};
   const results=await Promise.all([attempt("notification",()=>notifySalah(name,undefined,()=>mounted,undefined,reportStatus)),includeAudio&&adhanAllowed(loadSalah().settings,name)?attempt("audio",()=>play(name)):Promise.resolve(true)]);
   return results.every(Boolean);
  };
  poll();const timer=setInterval(poll,1000);window.addEventListener?.("storage",refresh);window.addEventListener?.("jeqqi-salah",refresh);
  let unlisten=()=>{};
  isTauri()&&void listen("jeqqi-prayer-clock",poll).then(dispose=>{mounted?unlisten=dispose:dispose();}).catch(()=>{mounted&&setNotificationError(true);});
  return()=>{mounted=false;test.current=async()=>false;unlisten();clearInterval(timer);stop();window.removeEventListener?.("storage",refresh);window.removeEventListener?.("jeqqi-salah",refresh);};
 },[]);
 return <PrayerAlertContext.Provider value={{audioError,notificationError,status,test:(name,audio)=>test.current(name,audio)}}>{children}</PrayerAlertContext.Provider>;
}
export function PrayerAlertStatus() {
 const {audioError,notificationError,status}=usePrayerAlertStatus(),suppressed=status?.shell!=null&&status.shell!==5;
 // TODO: human review of Latin Windows notification-status copy.
 const blocks={enabled:"",application:"Windows has disabled notifications for this app. Check its permissions and banners in Windows Settings > System > Notifications.",user:"Windows has disabled notifications for this user. Check Windows Settings > System > Notifications.",policy:"An administrator policy blocks Windows notifications. Contact your administrator.",manifest:"Windows does not recognize this application for notifications. Use the separately installed Dev test package; do not use the production identity.",unavailable:"Windows notification status is unavailable on this system."};
 // TODO: review reuse of existing diagnostics without lock-specific wording.
 return (audioError||notificationError||suppressed)&&<aside className="prayer-alert-status" role="status" data-windows-setting={status?.setting}>{audioError&&<p>Could not play the athan. Try again.</p>}{notificationError&&<p>Could not send the Windows notification.</p>}{status&&<p>{blocks[status.setting]}</p>}{suppressed&&<p>Windows may suppress banners right now. Check Do Not Disturb, Focus and banner settings. Display is not confirmed.</p>}</aside>;
}
