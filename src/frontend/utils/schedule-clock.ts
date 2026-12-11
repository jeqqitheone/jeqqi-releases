import {assertLocal} from './local-records.ts';
import {validTime,localParts,wallTimes} from './adaptive-time.ts';
export function formatScheduleClock(time:string):string {
 assertLocal(validTime(time));const [hour,minute]=time.split(':').map(Number);
 return `${hour%12||12}:${String(minute).padStart(2,'0')} ${hour<12?'AM':'PM'}`;
}
export function parseScheduleClock(text:string):string|null {
 const match=/^\s*(0?[1-9]|1[0-2])(?::([0-5]\d))?\s*(AM|PM)\s*$/i.exec(text);
 return match?`${String(Number(match[1])%12+(match[3].toUpperCase()==='PM'?12:0)).padStart(2,'0')}:${match[2]??'00'}`:null;
}
export function formatScheduleInstant(at:number,zone:string,date=false):string {
 assertLocal(Number.isFinite(at));const part=localParts(at,zone);return new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',hour12:true,timeZoneName:wallTimes(part.date,part.time,zone).length>1?'short':undefined,...(date?{month:'short' as const,day:'numeric' as const,year:'numeric' as const}:{})}).format(at);
}
