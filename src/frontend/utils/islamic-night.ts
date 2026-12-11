import {prayerDate,prayerDay,type PrayerOccurrence,type PrayerSettings} from "./prayer-times.ts";

export interface IslamicNight {maghrib:number;fajr:number;firstThird:number;midnight:number}
type DayProvider=(settings:PrayerSettings,date:string)=>PrayerOccurrence[];
export function nightBoundaries(maghrib:number|undefined,fajr:number|undefined):IslamicNight|null {
 return typeof maghrib==="number"&&typeof fajr==="number"&&Number.isFinite(maghrib)&&Number.isFinite(fajr)&&fajr>maghrib
  ?{maghrib,fajr,firstThird:maghrib+(fajr-maghrib)/3,midnight:maghrib+(fajr-maghrib)/2}:null;
}
export function islamicNight(settings:PrayerSettings,date:string,day:DayProvider=prayerDay):IslamicNight|null {
 // UTC calendar arithmetic selects the next provider date; elapsed night duration uses actual prayer timestamps.
 try {
  const nextDate=new Date(Date.parse(`${date}T12:00:00Z`)+86400000).toISOString().slice(0,10);
  return nightBoundaries(day(settings,date).find(p=>p.name==="Maghrib")?.at,day(settings,nextDate).find(p=>p.name==="Fajr")?.at);
 }catch{return null;}
}
export function displayNightContext(settings:PrayerSettings,at:number):{date:string;night:IslamicNight|null} {
 const previousDate=prayerDate(settings,at,-1),previous=islamicNight(settings,previousDate),date=prayerDate(settings,at);
 return previous!==null&&at>=previous.maghrib&&at<previous.fajr?{date:previousDate,night:previous}:{date,night:islamicNight(settings,date)};
}
export const displayNight=(settings:PrayerSettings,at:number):IslamicNight|null=>displayNightContext(settings,at).night;
export interface SalahTrigger {occurrence:PrayerOccurrence;at:number;expiresAt:number;catchUp:boolean}
export function lockSchedule(settings:PrayerSettings,date:string):SalahTrigger[] {
 const prayers=prayerDay(settings,date),delayed=settings.ishaLockTiming==="first_third",night=delayed?islamicNight(settings,date):null;
 return prayers.flatMap(occurrence=>{
  const shift=delayed&&occurrence.name==="Isha";
  const available=!shift||night!==null&&occurrence.at>=night.maghrib&&occurrence.at<night.fajr;
  const at=shift&&night!==null?Math.max(occurrence.at,night.firstThird):occurrence.at;
  return available?[{occurrence,at,expiresAt:shift?night!.fajr:at+settings.interventionMinutes*60000,catchUp:shift}]:[];
 });
}
