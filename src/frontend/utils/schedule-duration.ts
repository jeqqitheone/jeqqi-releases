import {assertLocal} from './local-records.ts';
export function parseScheduleDuration(text:string):{minutes:number|null;error:string|null} {
 const value=text.trim().toLowerCase(),plain=/^\d+(?:\.\d+)?$/.test(value),parts=value.match(/^(?:(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h))?\s*(?:(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m))?$/);
 const amount=plain?Number(value):parts&&(parts[1]!==undefined||parts[2]!==undefined)?Number(parts[1]??0)*60+Number(parts[2]??0):NaN;
 const minutes=Math.round(amount),valid=Number.isFinite(amount)&&amount>=0&&Math.abs(amount-minutes)<1e-8;
 return valid?{minutes,error:null}:{minutes:null,error:'Enter whole minutes or a duration such as 1h 30m. Negative values and clock times are not durations.'};
}
export function formatScheduleDuration(minutes:number,compact=false):string {
 assertLocal(Number.isInteger(minutes)&&minutes>=0);
 const h=Math.floor(minutes/60),m=minutes%60;
 return [h>0?(compact?`${h}h`:`${h} ${h===1?'hour':'hours'}`):'',m>0||h===0?(compact?`${m}m`:`${m} ${m===1?'minute':'minutes'}`):''].filter(Boolean).join(' ');
}
