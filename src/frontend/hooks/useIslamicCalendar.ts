import {formatCalendarDate} from "../utils/calendar-notes.ts";
import {useEffect,useState} from "react";
import {isTauri} from "@tauri-apps/api/core";
import {isPermissionGranted,sendNotification} from "@tauri-apps/plugin-notification";
import {loadIslamicCalendar,saveIslamicCalendar,remindersDue,formatHijriDate} from "../utils/islamic-calendar.ts";

export function useIslamicCalendar() {
 const [preferences,setPreferences]=useState(loadIslamicCalendar);
 useEffect(()=>{const refresh=()=>setPreferences(loadIslamicCalendar());window.addEventListener?.("jeqqi-islamic-calendar",refresh);window.addEventListener?.("storage",refresh);return()=>{window.removeEventListener?.("jeqqi-islamic-calendar",refresh);window.removeEventListener?.("storage",refresh);};},[]);
 return preferences;
}
export function useIslamicNotifications(today:string):string|null {
 const preferences=useIslamicCalendar(),[error,setError]=useState<string|null>(null);
 useEffect(()=>{
  let cancelled=false;
  const notify=async()=>{
   if(!isTauri()||!preferences.notifications)return;
   const due=remindersDue(today,loadIslamicCalendar());
   if(due.length===0||!await isPermissionGranted()||cancelled)return;
   due.forEach(({event})=>sendNotification({title:event.name,body:`${formatCalendarDate(event.date)} / ${formatHijriDate(event.date,preferences)} · Projected — subject to moon sighting`}));
   const current=loadIslamicCalendar();saveIslamicCalendar({...current,delivered:[...new Set([...current.delivered,...due.map(item=>item.key)])]});
  };
  void notify().catch(failure=>!cancelled&&setError(String(failure)));return()=>{cancelled=true;};
 },[today,preferences.notifications,preferences.method,preferences.adjustment,preferences.reminders]);
 return error;
}
