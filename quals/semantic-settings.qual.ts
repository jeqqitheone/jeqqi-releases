import {expect,test} from 'vitest';
import {sameSettings} from '../src/frontend/utils/semantic-equality.ts';

test('settings compare values independently of nested object insertion order',()=>{
 expect(sameSettings({type:'weekly',days:[1,2],policy:{enabled:false,limit:10}},{policy:{limit:10,enabled:false},days:[1,2],type:'weekly'})).toBe(true);
});
test('settings comparison preserves array order, own fields and actual changes',()=>{
 for(const [a,b] of [[{days:[1,2]},{days:[2,1]}],[{a:null},{}],[{a:undefined},{}],[{enabled:false},{enabled:true}],[null,{}],[[],{}]])expect(sameSettings(a,b)).toBe(false);
});
