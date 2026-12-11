import React from 'react';
import {act,create} from 'react-test-renderer';
import {expect,test,vi} from 'vitest';
import {timer} from './fixtures.ts';
import {useWorkProtection} from '../src/frontend/hooks/useWorkProtection.ts';
import {readProtection} from '../src/frontend/utils/work-protection.ts';
import * as access from '../src/frontend/utils/protection-access.ts';
vi.mock('../src/frontend/utils/cold-turkey-adapter.ts',()=>({MOCK_DEV_CONTROL:{dev:true},coldTurkeyDevControl:async()=>({dev:true})}));
vi.mock('../src/frontend/utils/work-protection.ts',async original=>({...await original<typeof import('../src/frontend/utils/work-protection.ts')>(),readProtection:vi.fn(async()=>({available:true,mock:true,state:{blockName:'J.E.Q.Q.I. Work Restrictions',sequence:1},error:null}))}));
test('an unchanged timer still refreshes native renderer liveness and schedule proposals without changing accounting',async()=>{
 vi.spyOn(crypto.subtle,'digest').mockResolvedValue(new ArrayBuffer(32));
 localStorage.setItem('jeqqi.preferences',JSON.stringify({work_protection_v1:JSON.stringify({version:1,enabled:true,blockName:'J.E.Q.Q.I. Work Restrictions'})}));const state=timer({mode:'breaking'}),before=JSON.stringify(state);let root!:ReturnType<typeof create>;
 function Harness(){useWorkProtection(state,false);return null;}
 await act(async()=>{root=create(<Harness/>);});
 await act(async()=>{await vi.advanceTimersByTimeAsync(2500);});const first=vi.mocked(readProtection).mock.calls.length;expect(first).toBeGreaterThanOrEqual(1);
 await act(async()=>{await vi.advanceTimersByTimeAsync(2500);});expect(vi.mocked(readProtection).mock.calls.length).toBeGreaterThan(first);expect(JSON.stringify(state)).toBe(before);expect(vi.mocked(readProtection).mock.calls.every(([o,,a])=>o?.mode==='breaking'&&a?.active===null)).toBe(true);
 act(()=>root.unmount());const count=vi.mocked(readProtection).mock.calls.length;await vi.advanceTimersByTimeAsync(5000);expect(vi.mocked(readProtection).mock.calls.length).toBe(count);
});
test('a late plan cannot publish an old Break or send intent after unmount',async()=>{
 localStorage.setItem('jeqqi.preferences',JSON.stringify({work_protection_v1:JSON.stringify({version:1,enabled:true,blockName:'J.E.Q.Q.I. Work Restrictions'})}));
 const proposal={plan:{revision:'a'.repeat(64),windows:[]},active:null};let finish!:(p:access.AccessProposal)=>void;
 const pending=new Promise<access.AccessProposal>(resolve=>{finish=resolve;});const build=vi.spyOn(access,'accessProposal').mockReturnValue(pending);vi.mocked(readProtection).mockClear();
 const states={breaking:timer({mode:'breaking'}),working:timer({mode:'working'})};
 function Harness({mode}:{mode:'breaking'|'working'}){useWorkProtection(states[mode],false);return null;}
 let root!:ReturnType<typeof create>;await act(async()=>{root=create(<Harness mode="breaking"/>);});await act(async()=>{root.update(<Harness mode="working"/>);});
 await act(async()=>{finish(proposal);await pending;});expect(vi.mocked(readProtection).mock.calls.at(-1)?.[0]?.mode).toBe('working');act(()=>root.unmount());
 const second=new Promise<access.AccessProposal>(resolve=>{finish=resolve;});build.mockReturnValue(second);vi.mocked(readProtection).mockClear();await act(async()=>{root=create(<Harness mode="breaking"/>);});act(()=>root.unmount());await act(async()=>{finish(proposal);await second;});expect(readProtection).not.toHaveBeenCalled();
});
