import { readFileSync } from "node:fs";
import { expect,test } from "vitest";
import { prayerDay,prayerDefaults,prayerTime } from "../src/frontend/utils/prayer-times.ts";
const fixture=JSON.parse(readFileSync("docs/islamicfinder-comparison.json","utf8"));
test.each(fixture.rows)("Leesburg $date comparison preserves the documented primary-source differences",row=>{
 const settings=prayerDefaults();
 const minutes=prayerDay(settings,row.date).map(prayer=>{const text=prayerTime(settings,prayer.at),match=text.match(/(\d+):(\d+)\s*(AM|PM)/)!;return Number(match[1])%12*60+Number(match[2])+(match[3]==="PM"?720:0);});
 expect(minutes).toEqual(row.local);expect(minutes.map((value,index)=>row.reference[index]-value)).toEqual(row.date==="2026-09-15"?[0,1,2,4,2]:[0,1,2,3,2]);
});
