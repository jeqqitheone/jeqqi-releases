import {expect,test,vi,beforeEach} from 'vitest';
import {adaptiveDefaults,activity,ADAPTIVE_KEY,MINUTE} from '../src/frontend/utils/adaptive-types.ts';
import {adaptiveTick} from '../src/frontend/utils/adaptive-runtime.ts';
import {loadAdaptive} from '../src/frontend/utils/adaptive-store.ts';
import {prayerDefaults} from '../src/frontend/utils/prayer-times.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {productivity,timer,T0} from './fixtures.ts';

const native=vi.hoisted(()=>({invoke:vi.fn(),permission:vi.fn()}));
vi.mock('@tauri-apps/api/core',()=>({isTauri:()=>true,invoke:native.invoke}));
vi.mock('@tauri-apps/plugin-notification',()=>({isPermissionGranted:native.permission}));
beforeEach(()=>{vi.stubGlobal('window',new EventTarget());native.invoke.mockReset();native.permission.mockReset();});
function setup(){
 const s=adaptiveDefaults();s.preferences.enabled=true;s.preferences.sleep.enabled=false;s.preferences.sleep.tahajjud=false;s.preferences.routines.forEach(a=>a.enabled=false);s.preferences.activities=[{...activity('delivery','Synthetic delivery'),mode:'fixed',time:'10:00'}];s.events=planSchedule(s.preferences,prayerDefaults(),calendarPreferences(),'2026-10-01',14,[],0).events;s.lastTick=T0-1000;
 localStorage.setItem(ADAPTIVE_KEY,JSON.stringify(s));localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(productivity()));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer({mode:'working',workStartTime:T0,sessionStartedAt:T0,sessionId:'synthetic-delivery'})));
 return {timer:localStorage.getItem('jeqqi.timerState'),productivity:localStorage.getItem('thirdtimer_productivity_v1')};
}
test.each(['denied','native-failure','accepted'] as const)('concurrent %s notifications claim one stage and never alter accounting or retry delivery after reload',async kind=>{
 const before=setup();native.permission.mockResolvedValue(kind!=='denied');native.invoke.mockImplementation(async(command:string)=>{expect(command).toBe('plugin:notification|notify');if(kind==='native-failure')throw Error('Synthetic notification backend failure');return null;});
 await Promise.all([adaptiveTick(T0),adaptiveTick(T0)]);const first=loadAdaptive(),id='2026-10-01:delivery';expect(first.records[id].notified).toEqual(['start']);expect(first.audit.filter(a=>a.event===id&&a.action==='claimed-start')).toHaveLength(1);expect(first.audit.filter(a=>a.event===id&&a.action==='notification-unconfirmed')).toHaveLength(kind==='accepted'?0:1);expect(native.invoke).toHaveBeenCalledTimes(kind==='denied'?0:1);
 await adaptiveTick(T0+MINUTE);expect(native.invoke).toHaveBeenCalledTimes(kind==='denied'?0:1);expect(localStorage.getItem('jeqqi.timerState')).toBe(before.timer);expect(localStorage.getItem('thirdtimer_productivity_v1')).toBe(before.productivity);
});
test('first startup after a missed prayer-relative personal window does not attempt a late notification',async()=>{
 setup();const s=loadAdaptive();s.lastTick=null;localStorage.setItem(ADAPTIVE_KEY,JSON.stringify(s));await adaptiveTick(T0+3*MINUTE);expect(native.permission).not.toHaveBeenCalled();expect(native.invoke).not.toHaveBeenCalled();expect(loadAdaptive().records['2026-10-01:delivery'].state).toBe('missed');
});
