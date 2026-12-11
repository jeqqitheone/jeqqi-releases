import {test,expect} from 'vitest';
import {parseScheduleClock,formatScheduleClock} from '../src/frontend/utils/schedule-clock.ts';
import {formatScheduleDuration,parseScheduleDuration} from '../src/frontend/utils/schedule-duration.ts';
test.each([['2pm','14:00'],['2 PM','14:00'],['2:00 PM','14:00'],['2:30pm','14:30'],['9am','09:00'],['9:15 AM','09:15'],['12pm','12:00'],['12am','00:00']])('natural clock %s preserves internal %s', (text,value)=>{expect(parseScheduleClock(text)).toBe(value);expect(parseScheduleClock(formatScheduleClock(value))).toBe(value);});
test.each(['2','14:00','0pm','13pm','12:60 AM','9:5am','2:00','2.5pm',''])('ambiguous clock %s stays invalid',text=>expect(parseScheduleClock(text)).toBeNull());
test.each([[15,'15 minutes'],[60,'1 hour'],[75,'1 hour 15 minutes'],[90,'1 hour 30 minutes'],[120,'2 hours'],[150,'2 hours 30 minutes'],[480,'8 hours']])('duration %s displays as %s without changing storage',(minutes,text)=>{expect(formatScheduleDuration(minutes as number)).toBe(text);expect(parseScheduleDuration(text as string).minutes).toBe(minutes);});
test('compact scheduling durations reuse exact integer minutes',()=>{expect(formatScheduleDuration(90,true)).toBe('1h 30m');expect(formatScheduleDuration(60,true)).toBe('1h');expect(formatScheduleDuration(0,true)).toBe('0m');});
