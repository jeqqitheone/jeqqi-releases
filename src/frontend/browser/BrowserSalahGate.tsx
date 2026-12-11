import {useEffect,useRef,useState,type ReactNode} from 'react';
import {loadSalah} from '../utils/salah.ts';
import {adhanAllowed} from '../utils/prayer-times.ts';
import {adhanAudio} from '../utils/adhan-audio.ts';
import {planPrayerAlerts,claimPrayerAlert,prayerNotification,prayerNotificationsEnabled,prayerAlertSchedule} from '../utils/prayer-alerts.ts';
import {loadIslamicCalendar,remindersDue,saveIslamicCalendar} from '../utils/islamic-calendar.ts';
import {calendarToday} from '../utils/calendar-notes.ts';

export function BrowserSalahGate({children}:{children:ReactNode}) {
  const audio=useRef<HTMLAudioElement|null>(null),[ready,setReady]=useState(false),[error,setError]=useState('');
  useEffect(()=>()=>audio.current?.pause(),[]);
  useEffect(()=>{
    let since=Date.now(),busy=false;
    const tick=async()=>{
      if(busy)return;
      busy=true;const at=Date.now(),previous=since;since=at;
      try{
        const state=loadSalah();
        for(const alert of planPrayerAlerts(state,at,previous,prayerAlertSchedule(state.settings,at))){
          const allowed=()=>alert.kind==='audio'?ready&&adhanAllowed(loadSalah().settings,alert.prayer.name):prayerNotificationsEnabled(loadSalah().settings)&&globalThis.Notification?.permission==='granted';
          if(!allowed()||!await claimPrayerAlert(alert,allowed))continue;
          if(alert.kind==='notification'){const content=prayerNotification(alert.prayer.name,alert.advance,alert.prayer.key);new Notification(content.title,{body:content.body,tag:alert.key,silent:true});}
          else{const player=audio.current!;player.pause();player.currentTime=0;player.volume=(state.settings.adhanVolume??100)/100;await player.play();}
        }
        const settings=loadIslamicCalendar(),due=remindersDue(calendarToday(state.settings.timezone,at),settings);
        if(settings.notifications&&due.length>0&&globalThis.Notification?.permission==='granted'){
          due.forEach(({event,key})=>new Notification(event.name,{body:'Projected Islamic date; subject to moon sighting.',tag:key,silent:true}));
          saveIslamicCalendar({...settings,delivered:[...new Set([...settings.delivered,...due.map(item=>item.key)])]});
        }
      }catch(e){setError(e instanceof Error?e.message:'The browser reminder could not be delivered.');}finally{busy=false;}
    };
    const id=setInterval(()=>void tick(),1000);return()=>clearInterval(id);
  },[ready]);
  return <><aside className="browser-runtime-note"><details><summary>Browser reminders and audio</summary><p>Windows lock protection is unavailable. Notifications require an open, running tab; mobile browsers may suspend it.</p><button disabled={ready} onClick={()=>{const player=audio.current??adhanAudio(loadSalah().settings.adhanVolume??100);audio.current=player;void player.play().then(()=>setReady(true),()=>setError('Allow audio in this browser, then try again.'));}}>Test and enable browser Adhan</button>{error&&<span role="alert">{error}</span>}</details></aside>{children}</>;
}
