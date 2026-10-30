import {expect,test,vi} from "vitest";
import {claimPrayerAlert,prayerNotification,PRAYER_ALERTS_KEY,planPrayerAlerts} from "../src/frontend/utils/prayer-alerts.ts";
import {configureSalah,salahDefaults} from "../src/frontend/utils/salah.ts";
import {prayerDay,prayerDate} from "../src/frontend/utils/prayer-times.ts";
import {readFileSync} from "node:fs";
import {PRAYER_VERSES} from "../src/frontend/utils/prayer-alerts.ts";
import {SALAH_MESSAGES} from "../src/frontend/utils/salah-reminders.ts";

test("an occurrence persists one randomly selected ayah across advance and actual delivery",async()=>{
 const state=salahDefaults(),prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now()))[1];
 const random=vi.spyOn(Math,"random").mockReturnValueOnce(.01).mockReturnValue(.99);
 await claimPrayerAlert({kind:"notification",key:`notification:${prayer.key}:advance:5`,prayer,advance:5},()=>true);
 const first=JSON.parse(localStorage.getItem(PRAYER_ALERTS_KEY)!).verses[prayer.key];
 await claimPrayerAlert({kind:"notification",key:`notification:${prayer.key}`,prayer},()=>true);
 expect(JSON.parse(localStorage.getItem(PRAYER_ALERTS_KEY)!).verses[prayer.key]).toBe(first);
 expect(random).toHaveBeenCalledOnce();random.mockRestore();
});
test.each(["Fajr","Dhuhr","Asr","Maghrib","Isha"] as const)("%s notification bodies contain only the verified passage and reference",name=>{
 const bodies=new Set<string>();
 for(const n of [.01,.21,.41,.61,.81,.99]){const message=prayerNotification(name,undefined,undefined,()=>n);expect(message.body.length).toBeLessThanOrEqual(280);expect(message.body).toMatch(/\nQur'an \d+:\d+$/);expect(message.body).not.toMatch(/excerpt|Sahih International/i);expect(message.body).not.toMatch(/^['"“]/);bodies.add(message.body);}
 expect(bodies.size).toBeGreaterThan(3);
});
test("long sleep skips expired informational alerts independently of the lock window",()=>{
 const state=salahDefaults(),prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now()))[1];
 expect(planPrayerAlerts(state,prayer.at+120000,prayer.at-1000)).toEqual([]);
});
test("header and lock settings do not invalidate an unrelated pending announcement",()=>{
 const state=salahDefaults(),prayer=prayerDay(state.settings,prayerDate(state.settings,Date.now()))[1];
 const next=configureSalah(state,{...state.settings,showTimes:true,enabled:true},prayer.at+100);
 expect(planPrayerAlerts(next,prayer.at+1000,prayer.at-1000)).toHaveLength(2);
});
test("selected excerpts match the fetched Sahih International translation, allowing excerpt punctuation and sentence capitalization",()=>{
 const source=JSON.parse(readFileSync("docs/prayer-alerts-quran-evidence.json","utf8")).results["en-sahih-international"] as Array<{ayah:string;text:string}>;
 const normalize=(s:string)=>s.toLowerCase().replace(/\.+$/u,"");
 for(const id of PRAYER_VERSES){const message=SALAH_MESSAGES.find(m=>m.id===id)!;expect(message.kind).toBe("quran");const ayah="reference" in message?message.reference.replace("Qur'an ",""):"";expect(normalize(source.find(v=>v.ayah===ayah)!.text)).toContain(normalize(message.text));}
});
test.each(["2026-11-01T15:00:00Z","2027-03-14T14:00:00Z","2026-10-29T04:00:00Z"])("local day and prayer boundaries remain valid around DST/midnight: %s",iso=>{
 const state=salahDefaults(),at=Date.parse(iso),date=prayerDate(state.settings,at),times=prayerDay(state.settings,date);
 expect(times).toHaveLength(5);expect(new Set(times.map(p=>p.key)).size).toBe(5);
 for(const p of times){expect(p.date).toBe(date);expect(planPrayerAlerts(state,p.at,p.at-1,times).filter(a=>a.advance===undefined)).toHaveLength(2);}
});
test("changed calculation parameters reset only the announcement schedule cutoff",()=>{
 const state=salahDefaults(),at=Date.now(),next=configureSalah(state,{...state.settings,madhab:"Hanafi"},at);
 expect(next.alertsConfiguredAt).toBe(at);expect(state.alertsConfiguredAt).toBeUndefined();
});
