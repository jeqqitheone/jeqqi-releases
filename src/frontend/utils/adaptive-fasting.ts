import {hijriDate,type IslamicCalendarPreferences,type HijriDate} from './islamic-calendar.ts';
import {civilSpan,occurs,shiftCivil} from './adaptive-time.ts';
import type {FastingDay,FastingPreferences} from './adaptive-types.ts';
export function fastingDay(date:string,p:FastingPreferences,calendar:Pick<IslamicCalendarPreferences,'method'|'adjustment'>):FastingDay {
 const projected=hijriDate(date,calendar),entered=p.confirmations.find(c=>date>=shiftCivil(c.start,-30)&&date<=shiftCivil(c.end,29));
 const nearProjection=entered!==undefined&&(()=>{const first=hijriDate(entered.start,calendar),last=hijriDate(entered.end,calendar);return first.year===entered.year&&last.year===entered.year&&(first.month===9&&first.day<=4||first.month===8&&first.day>=26)&&(last.month===9&&last.day>=26||last.month===10&&last.day<=4);})();
 const confirmation=nearProjection?entered:undefined;
 const offset=confirmation?civilSpan(confirmation.start,date):-1,after=confirmation?civilSpan(confirmation.end,date):-1;
 const h:HijriDate=confirmation&&offset>=0&&date<=confirmation.end?{year:confirmation.year,month:9,day:offset+1}:confirmation&&after>=1&&after<=29?{year:confirmation.year,month:10,day:after}:projected;
 const excluded=h.month===10&&h.day===1||h.month===12&&h.day>=10&&h.day<=13;
 const ramadan=p.ramadan&&(confirmation?date>=confirmation.start&&date<=confirmation.end:h.month===9);
 const weekday=new Date(`${date}T12:00Z`).getUTCDay();
 const reasons=[...(ramadan?['Ramadan']:[]),...(p.weekdays.includes(weekday)?['Weekly fasting preference']:[]),...(p.whiteDays&&h.day>=13&&h.day<=15?['White Days']:[]),...(p.arafah&&h.month===12&&h.day===9?['Arafah (review personal circumstances)']:[]),...(h.month===1&&p.ashura.includes(h.day)?['Muharram selection']:[]),...(h.month===10&&(p.shawwal==='first-six'?h.day>=2&&h.day<=7:p.shawwalDays.includes(h.day))?['Shawwal plan']:[]),...p.custom.filter(c=>occurs(c.recurrence,date,calendar)).map(c=>`Custom: ${c.note||c.id}`)];
 const override=p.overrides[date],requested=p.enabled&&(override==='fasting'||override!=='not-fasting'&&reasons.length>0);
 const custom=p.custom.filter(c=>occurs(c.recurrence,date,calendar));
 return {date,planned:requested&&!excluded,confirmed:ramadan&&confirmation!==undefined||custom.some(c=>c.confirmed)||override==='fasting',reported:p.reported[date]??null,excluded,reasons:override==='not-fasting'?['Not fasting today']:override==='fasting'?[...reasons,'One-day fasting plan']:reasons,review:requested&&excluded?'This date overlaps Eid or the Days of Tashriq. The entry is retained for review; ordinary fasting is not scheduled.':entered!==undefined&&!nearProjection?'The entered Ramadan confirmation is materially different from the selected calendar. It is retained for review and has not replaced the projected boundaries.':null};
}
