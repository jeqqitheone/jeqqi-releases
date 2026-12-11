import {localParts,wallTimes,shiftCivil} from './adaptive-time.ts';
import {visualActivities} from './schedule-rules.ts';
import type {Occurrence} from './adaptive-types.ts';
import {MINUTE} from './adaptive-types.ts';
import {assertLocal} from './local-records.ts';
export const minuteOfDay=(at:number,zone:string)=>{const [h,m]=localParts(at,zone).time.split(':').map(Number);return h*60+m;};
export function dayTimeline(date:string,zone:string) {
 const start=wallTimes(date,'00:00',zone)[0],end=wallTimes(shiftCivil(date,1),'00:00',zone)[0];
 assertLocal(Number.isFinite(start)&&Number.isFinite(end)&&end>start);
 const minutes=(end-start)/MINUTE,format=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',hour12:true,timeZoneName:'short'});
 return {start,end,minutes,ticks:Array.from({length:Math.ceil(minutes/60)},(_,i)=>({minute:i*60,time:localParts(start+i*60*MINUTE,zone).time,label:format.format(start+i*60*MINUTE)}))};
}
export const timelineInstant=(date:string,minute:number,zone:string)=>dayTimeline(date,zone).start+minute*MINUTE;
export const calendarMoveInstant=(e:Occurrence,minutes:number,days=0)=>{const date=localParts(e.start,e.timezone).date;return dayTimeline(shiftCivil(date,days),e.timezone).start+(e.start-dayTimeline(date,e.timezone).start)+minutes*MINUTE;};
export const clockInput=(minutes:number)=>`${String(Math.floor(minutes/60)%24).padStart(2,'0')}:${String(Math.round(minutes)%60).padStart(2,'0')}`;
export interface CalendarBlock {event:Occurrence;top:number;height:number;lane:number;lanes:number;continued:boolean}
export function calendarBlocks(events:Occurrence[],date:string,zone:string):CalendarBlock[] {
 const {start,end}=dayTimeline(date,zone);
 const blocks=visualActivities(events).filter(e=>e.start<end&&e.end>start).map(event=>{const from=Math.max(start,event.start),through=Math.min(end,event.end);return {event,top:(from-start)/MINUTE,height:(through-from)/MINUTE,lane:0,lanes:1,continued:event.start<start||event.end>end};}).sort((a,b)=>a.top-b.top||b.height-a.height||a.event.id.localeCompare(b.event.id));
 let group:CalendarBlock[]=[],ends:number[]=[];
 const finish=()=>{group.forEach(b=>b.lanes=ends.length);group=[];ends=[];};
 for(const block of blocks){if(group.length&&ends.every(end=>end<=block.top))finish();const free=ends.findIndex(end=>end<=block.top);block.lane=free<0?ends.length:free;ends[block.lane]=block.top+block.height;group.push(block);}finish();return blocks;
}
export const defaultActivityColor=(e:Pick<Occurrence,'category'|'activity'>)=>e.category==='sleep'?'#a5b4fc':e.activity.startsWith('wind-down')?'#5eead4':e.activity==='tahajjud'?'#ddd6fe':({meal:'#fbbf24',exercise:'#60a5fa',free:'#c4b5fd',school:'#93c5fd',travel:'#67e8f9',hygiene:'#99f6e4',household:'#bef264',personal:'#f9a8d4',worship:'#ddd6fe',salah:'#ddd6fe'} as Record<string,string>)[e.category];
export function activityInk(hex:string):string {const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4),lum=channels.reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);return (lum+.05)/.05>=1.05/(lum+.05)?'#000000':'#ffffff';}
