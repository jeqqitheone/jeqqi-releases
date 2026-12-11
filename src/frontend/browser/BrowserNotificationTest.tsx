import {useState} from 'react';
import {prayerNotification} from '../utils/prayer-alerts.ts';
import {SALAHS,type SalahName} from '../utils/prayer-times.ts';
export function PrayerNotificationTest(){
  const [prayer,setPrayer]=useState<SalahName>('Dhuhr'),[message,setMessage]=useState('');
  return <section><h3>Browser notification test</h3><label>Test prayer<select value={prayer} onChange={e=>setPrayer(e.currentTarget.value as SalahName)}>{SALAHS.map(name=><option key={name}>{name}</option>)}</select></label><button onClick={()=>{void (async()=>{if(typeof Notification==='undefined')throw new Error('This browser does not support page notifications.');const permission=await Notification.requestPermission();if(permission!=='granted')throw new Error('Browser notification permission was not granted.');const content=prayerNotification(prayer);new Notification(content.title,{body:content.body,silent:true});setMessage('Browser notification requested. The browser or operating system may suppress its display.');})().catch(e=>setMessage(String(e.message)));}}>Test browser notification</button><p role="status">{message}</p><p>Page notifications and audio cannot be guaranteed while a phone suspends the tab or after it closes. Web Push and a background delivery service are not configured.</p></section>;
}
