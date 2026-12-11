import {describe,it,expect} from 'vitest';
import {syntheticRecords} from '../src/frontend/browser/synthetic-records.ts';
import {inspectFullBackup} from '../src/frontend/utils/data-backup.ts';
import {DEFAULT_STORE} from '../src/frontend/utils/productivity.ts';
const run='8a0759ba-deb6-4ed7-965b-ec60e96c508c';
describe('disposable browser cloud fixtures',()=>{
 it('creates only explicitly synthetic tasks with no real history or running session',()=>{const {store,timer}=syntheticRecords(run);expect(store.tasks).toHaveLength(300);expect(store.tasks.every(task=>task.id.startsWith(`synthetic-${run}-`)&&task.title.startsWith('Synthetic cloud qualification'))).toBe(true);expect(store.segments).toEqual(DEFAULT_STORE.segments);expect(store.sessionHistory).toEqual(DEFAULT_STORE.sessionHistory);expect(timer.mode).toBe('off_duty');expect(timer.totalWorkTime).toBe(0);expect(timer.savedBreakMinutes).toBe(-30);});
 it('passes the existing backup schema and exceeds one cloud chunk',()=>{const {store,timer}=syntheticRecords(run),content=JSON.stringify({version:1,productivity:store,timerState:timer,localStorage:{}});expect(()=>inspectFullBackup(JSON.parse(content))).not.toThrow();expect(new TextEncoder().encode(content).length).toBeGreaterThan(350000);});
 it('never mutates the shared default store or another fixture',()=>{const first=syntheticRecords(run),second=syntheticRecords(run);first.store.tasks[0].title='Synthetic mutation';expect(second.store.tasks[0].title).toBe('Synthetic cloud qualification 0');expect(DEFAULT_STORE.tasks).toHaveLength(0);});
 it('rejects arbitrary identifiers before preparing any payload',()=>{for(const invalid of ['','personal-record','../other','someone@example.com'])expect(()=>syntheticRecords(invalid)).toThrow('Invalid synthetic qualification identifier.');});
});
