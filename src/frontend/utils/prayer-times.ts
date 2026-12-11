import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from "adhan";
import { assertLocal } from "./local-records.ts";

export const SALAHS = ["Fajr","Dhuhr","Asr","Maghrib","Isha"] as const;
export type SalahName = typeof SALAHS[number];
export const PRAYER_METHODS = {
  NorthAmerica:"Islamic Society of North America (ISNA)", MuslimWorldLeague:"Muslim World League",
  UmmAlQura:"Umm Al-Qura University, Makkah", Egyptian:"Egyptian General Authority of Survey", Karachi:"University of Islamic Sciences, Karachi",
  // TODO: human review of Latin labels for additional established library methods.
  Dubai:"Dubai",MoonsightingCommittee:"Moonsighting Committee",Kuwait:"Kuwait",Qatar:"Qatar",Singapore:"Singapore",Tehran:"Tehran",Turkey:"Turkey",
} as const;
export interface PrayerSettings {
  ishaLockTiming?: "entry" | "first_third";
  showTimes?: boolean; notificationsEnabled?: boolean; adhanEnabled?: boolean; adhanVolume?: number; mutedPrayers?: Record<SalahName,boolean>;
  enabled: boolean; location: string; latitude: number; longitude: number; timezone: string;
  method: keyof typeof PRAYER_METHODS; madhab: "Shafi" | "Hanafi"; highLatitude: "MiddleOfTheNight" | "SeventhOfTheNight" | "TwilightAngle";
  adjustments: Record<SalahName, number>; minimumMinutes: number; interventionMinutes: number; advanceMinutes: number[];
}
// Open-Meteo geocoding / GeoNames 4769125: Leesburg, Virginia. Resolved 2026-10-15.
export const prayerDefaults = (): PrayerSettings => ({ ishaLockTiming:"entry",enabled:false,location:"Leesburg, Virginia, United States",latitude:39.11566,longitude:-77.5636,timezone:"America/New_York",method:"NorthAmerica",madhab:"Shafi",highLatitude:"MiddleOfTheNight",adjustments:{Fajr:0,Dhuhr:0,Asr:0,Maghrib:0,Isha:0},minimumMinutes:15,interventionMinutes:30,advanceMinutes:[] });
export function validatePrayerSettings(value: PrayerSettings): void {
  assertLocal(value.ishaLockTiming===undefined||["entry","first_third"].includes(value.ishaLockTiming));
  assertLocal(value.mutedPrayers===undefined||value.mutedPrayers!==null&&typeof value.mutedPrayers==="object"&&Object.keys(value.mutedPrayers).length===SALAHS.length&&SALAHS.every(name=>typeof value.mutedPrayers![name]==="boolean"));
  assertLocal(value.showTimes===undefined||typeof value.showTimes==="boolean");
  assertLocal(value.notificationsEnabled===undefined||typeof value.notificationsEnabled==="boolean");
  assertLocal(value.adhanEnabled===undefined||typeof value.adhanEnabled==="boolean");
  assertLocal(value.adhanVolume===undefined||Number.isFinite(value.adhanVolume)&&value.adhanVolume>=0&&value.adhanVolume<=100);
  assertLocal(value !== null && typeof value === "object" && typeof value.enabled === "boolean" && typeof value.location === "string" && value.location.trim().length > 0);
  assertLocal(Number.isFinite(value.latitude) && Math.abs(value.latitude) <= 90 && Number.isFinite(value.longitude) && Math.abs(value.longitude) <= 180);
  assertLocal(typeof value.timezone === "string" && value.timezone.length > 0); new Intl.DateTimeFormat("en",{timeZone:value.timezone}).format();
  assertLocal(Object.hasOwn(PRAYER_METHODS,value.method) && ["Shafi","Hanafi"].includes(value.madhab) && ["MiddleOfTheNight","SeventhOfTheNight","TwilightAngle"].includes(value.highLatitude));
  assertLocal(value.adjustments !== null && typeof value.adjustments === "object" && SALAHS.every(name => Number.isInteger(value.adjustments[name]) && Math.abs(value.adjustments[name]) <= 120));
  assertLocal(Number.isInteger(value.minimumMinutes) && value.minimumMinutes >= 15 && value.minimumMinutes <= 120 && Number.isInteger(value.interventionMinutes) && value.interventionMinutes >= 1 && value.interventionMinutes <= 120);
  assertLocal(Array.isArray(value.advanceMinutes) && value.advanceMinutes.every(minutes => [5,10,15].includes(minutes)) && new Set(value.advanceMinutes).size === value.advanceMinutes.length);
}
export function prayerDate(settings: PrayerSettings, at: number, offset = 0): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en",{timeZone:settings.timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(at).map(part=>[part.type,part.value]));
  return new Date(Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day)+offset,12)).toISOString().slice(0,10);
}
export interface PrayerOccurrence { key: string; name: SalahName; date: string; at: number }
export function prayerDay(settings: PrayerSettings, date: string): PrayerOccurrence[] {
  validatePrayerSettings(settings);
  assertLocal(/^\d{4}-\d{2}-\d{2}$/.test(date));
  const [year,month,day] = date.split("-").map(Number), params = CalculationMethod[settings.method]();
  assertLocal(new Date(Date.UTC(year,month-1,day,12)).toISOString().slice(0,10)===date);
  params.madhab=Madhab[settings.madhab]; params.highLatitudeRule=HighLatitudeRule[settings.highLatitude];
  SALAHS.forEach(name => { params.adjustments[name.toLowerCase() as "fajr"|"dhuhr"|"asr"|"maghrib"|"isha"]=settings.adjustments[name]; });
  const times = new PrayerTimes(new Coordinates(settings.latitude,settings.longitude),new Date(year,month-1,day,12),params);
  return SALAHS.map(name=>{const at=+times[name.toLowerCase() as "fajr"|"dhuhr"|"asr"|"maghrib"|"isha"];assertLocal(Number.isFinite(at));return {key:`${date}:${name}`,name,date,at};});
}
export function nextPrayer(settings: PrayerSettings, at: number): PrayerOccurrence {
  const next=[...prayerDay(settings,prayerDate(settings,at)),...prayerDay(settings,prayerDate(settings,at,1))].find(prayer=>prayer.at>at);
  assertLocal(next !== undefined); return next;
}
export const prayerTime = (settings: PrayerSettings, at: number) => new Intl.DateTimeFormat("en-US",{timeZone:settings.timezone,hour:"numeric",minute:"2-digit",hour12:true}).format(at);
export const prayerMutes = (settings:PrayerSettings):Record<SalahName,boolean> => settings.mutedPrayers??{Fajr:false,Dhuhr:false,Asr:false,Maghrib:false,Isha:false};
export const adhanAllowed = (settings:PrayerSettings,name:SalahName):boolean => (settings.adhanEnabled??true)&&!prayerMutes(settings)[name];
export function methodDetails(settings: PrayerSettings): string {
  const params=CalculationMethod[settings.method]();
  return `Fajr ${params.fajrAngle}° · Isha ${params.ishaInterval>0 ? `${params.ishaInterval}m after Maghrib` : `${params.ishaAngle}°`}`;
}
