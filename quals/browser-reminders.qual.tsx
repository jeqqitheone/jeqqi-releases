import {expect,test,vi} from 'vitest';
import {act,create,type ReactTestRenderer} from 'react-test-renderer';
import {BrowserSalahGate} from '../src/frontend/browser/BrowserSalahGate.tsx';
import {salahDefaults} from '../src/frontend/utils/salah.ts';
import {prayerDay,prayerMutes} from '../src/frontend/utils/prayer-times.ts';
import {PRAYER_ALERTS_KEY} from '../src/frontend/utils/prayer-alerts.ts';
import {productivity,timer} from './fixtures.ts';

const cases=[false,true].flatMap(lock=>[false,true].flatMap(audio=>[false,true].map(mute=>({lock,audio,mute}))));
test.each(cases)('browser reminders remain independent and accounting-neutral: %j',async({lock,audio,mute})=>{
 const salah=salahDefaults(),prayer=prayerDay(salah.settings,'2026-10-01').find(p=>p.name==='Dhuhr')!;vi.setSystemTime(prayer.at-500);
 salah.settings={...salah.settings,enabled:lock,notificationsEnabled:true,adhanEnabled:audio,mutedPrayers:{...prayerMutes(salah.settings),Dhuhr:mute}};salah.configuredAt=prayer.at-60000;salah.alertsConfiguredAt=salah.configuredAt;
 const state=timer({mode:'working',workStartTime:prayer.at-5000,savedBreakMinutes:17}),store=productivity();localStorage.setItem('jeqqi.salah',JSON.stringify(salah));localStorage.setItem('jeqqi.timerState',JSON.stringify(state));localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(store));
 const notify=vi.fn(),play=vi.fn(async()=>{}),pause=vi.fn();vi.stubGlobal('Notification',Object.assign(vi.fn(function(title:string,options:unknown){notify(title,options);}),{permission:'granted'}));vi.stubGlobal('Audio',vi.fn(function(){return {play,pause,volume:1,currentTime:0};}));
 let renderer:ReactTestRenderer;await act(async()=>{renderer=create(<BrowserSalahGate><p>Synthetic Work</p></BrowserSalahGate>);});
 await act(async()=>{renderer!.root.findByType('button').props.onClick();});expect(play).toHaveBeenCalledTimes(1);
 await act(async()=>{await vi.advanceTimersByTimeAsync(1000);});expect(notify).toHaveBeenCalledTimes(1);expect(notify.mock.calls[0][0]).toContain('Dhuhr');expect((notify.mock.calls[0][1] as {body:string}).body).toMatch(/Qur.an/);
 expect(play).toHaveBeenCalledTimes(1+Number(audio&&!mute));const ledger=localStorage.getItem(PRAYER_ALERTS_KEY);
 await act(async()=>{renderer!.update(<BrowserSalahGate><p>Synthetic Work rerendered</p></BrowserSalahGate>);await vi.advanceTimersByTimeAsync(2000);});expect(notify).toHaveBeenCalledTimes(1);expect(localStorage.getItem(PRAYER_ALERTS_KEY)).toBe(ledger);
 expect(JSON.parse(localStorage.getItem('jeqqi.timerState')!)).toEqual(state);expect(JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!)).toEqual(store);expect(JSON.parse(localStorage.getItem('jeqqi.salah')!)).toEqual(salah);expect(renderer!.root.findAllByProps({'aria-modal':'true'})).toHaveLength(0);
 await act(async()=>renderer!.unmount());
});
test('browser permission denial suppresses delivery without changing the accounting or claiming a prayer',async()=>{
 const salah=salahDefaults(),prayer=prayerDay(salah.settings,'2026-10-01').find(p=>p.name==='Dhuhr')!;vi.setSystemTime(prayer.at-500);salah.configuredAt=prayer.at-60000;salah.settings.notificationsEnabled=true;salah.settings.adhanEnabled=false;localStorage.setItem('jeqqi.salah',JSON.stringify(salah));const notify=vi.fn();vi.stubGlobal('Notification',Object.assign(notify,{permission:'denied'}));let renderer:ReactTestRenderer;await act(async()=>{renderer=create(<BrowserSalahGate><p>Synthetic paused task</p></BrowserSalahGate>);});await act(async()=>{await vi.advanceTimersByTimeAsync(1000);});expect(notify).not.toHaveBeenCalled();expect(localStorage.getItem(PRAYER_ALERTS_KEY)).toBeNull();await act(async()=>renderer!.unmount());
});
