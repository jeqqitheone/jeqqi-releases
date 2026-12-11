import {expect,test} from 'vitest';
import {formatScheduleDuration,parseScheduleDuration} from '../src/frontend/utils/schedule-duration.ts';
test.each([['60',60],['60m',60],['60 min',60],['1h',60],['1 hour',60],['1h 30m',90],['90 min',90],['1.5h',90],['8h 30m',510],['  1 HOUR   30 minutes ',90],['0',0],['1.1h',66]] as const)('duration %s normalizes to %s minutes',(value,minutes)=>expect(parseScheduleDuration(value)).toEqual({minutes,error:null}));
test.each(['','-1','1:30','1h nonsense','1h 1h','30m 1h','NaN','Infinity','1e3','0.1m','1h30'])('invalid duration %s is rejected without normalization',value=>{expect(parseScheduleDuration(value).minutes).toBeNull();expect(parseScheduleDuration(value).error).not.toBeNull();});
test.each([0,1,15,25,60,90,510,720])('duration formatting preserves %s minutes exactly',minutes=>expect(parseScheduleDuration(formatScheduleDuration(minutes)).minutes).toBe(minutes));
