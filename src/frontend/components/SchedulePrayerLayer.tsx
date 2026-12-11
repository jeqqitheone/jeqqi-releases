import type {AdaptivePreferences} from '../utils/adaptive-types.ts';
import type {PrayerSettings} from '../utils/prayer-times.ts';
import {prayerCalendarGeometry} from '../utils/schedule-prayers.ts';
import {formatScheduleInstant} from '../utils/schedule-clock.ts';
import {dayTimeline} from '../utils/schedule-canvas.ts';
export function SchedulePrayerLayer({preferences,prayer,date,ppm}:{preferences:AdaptivePreferences;prayer:PrayerSettings;date:string;ppm:number}){
 const geometry=prayerCalendarGeometry(preferences,prayer,date),bottom=dayTimeline(date,prayer.timezone).minutes*ppm,time=(at:number)=>formatScheduleInstant(at,prayer.timezone);
 const points=[...geometry.markers.map(m=>({...m,planned:false})),...geometry.delayed.map(m=>({...m,planned:true}))].sort((a,b)=>a.at-b.at||a.name.localeCompare(b.name)),labels:number[]=[];
 for(const point of points)labels.push(Math.max(point.top*ppm+1,(labels.at(-1)??-24)+24));
 // Separate text labels only; the thin entry lines retain their canonical timestamps.
 for(let i=labels.length-1;i>=0;i--)labels[i]=Math.min(labels[i],(labels[i+1]??bottom)-24);
 return <>
  {geometry.windows.map(w=><div key={w.date+':'+w.id} className="schedule-prayer-band" data-prayer-window={w.id} data-from={w.from} data-through={w.through} style={{top:w.top*ppm,height:w.height*ppm}} role="img" aria-label={`Reserved ${w.name}: ${time(w.from)} to ${time(w.through)}`}/>)}
  {points.map((m,i)=><div key={m.date+':'+m.name+':'+m.planned} className={`schedule-prayer-marker ${m.planned?'schedule-planned-lock':''}`} data-prayer-marker={m.planned?undefined:m.name} data-planned-lock={m.planned?'Isha':undefined} data-prayer-at={m.at} style={{top:m.top*ppm}} role="img" aria-label={`${m.planned?'Planned Isha pause':m.name} — ${time(m.at)}${m.planned?'; actual prayer entry is shown separately':''}`}><span style={{top:labels[i]-m.top*ppm}}>{m.planned?'Planned Isha pause':m.name} — {time(m.at)}</span></div>)}
 </>;
}
