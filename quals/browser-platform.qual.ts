import {expect,test,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {workspaceStorage,workspacePrefix,quietWorkspace} from '../src/frontend/browser/workspace.ts';
import {backupPath,validateManifest,digest,CHUNK_SIZE,SNAPSHOT_LIMIT} from '../src/frontend/browser/snapshots.ts';
import {browserSnapshot,reviewBrowserRestore,restoreBrowserSnapshot} from '../src/frontend/browser/transfer.ts';
import {invoke,isTauri} from '../src/frontend/browser/desktop-boundary.ts';
import {productivity,timer,T0} from './fixtures.ts';

test('browser storage isolates every account, guest, Firebase state and unscoped records including clear',()=>{
 const raw=localStorage;raw.setItem('untouched-desktop-fixture','original');raw.setItem('firebase:authUser','SDK-owned');
 const a=workspaceStorage(raw,'alice'),b=workspaceStorage(raw,'bob'),guest=workspaceStorage(raw,null);
 for(const [store,value] of [[a,'A'],[b,'B'],[guest,'G']] as const)store.setItem('jeqqi.timerState',value);
 expect(a.getItem('jeqqi.timerState')).toBe('A');expect(b.getItem('jeqqi.timerState')).toBe('B');expect(guest.getItem('jeqqi.timerState')).toBe('G');expect(a.length).toBe(1);expect(a.key(0)).toBe('jeqqi.timerState');
 a.clear();expect(a.length).toBe(0);expect(b.length).toBe(1);expect(guest.length).toBe(1);expect(raw.getItem('firebase:authUser')).toBe('SDK-owned');expect(raw.getItem('untouched-desktop-fixture')).toBe('original');
 expect(workspacePrefix('a/b')).not.toBe(workspacePrefix('a%2Fb'));
});
test.each(['working','breaking'])('browser account transfer cannot switch during %s',mode=>{localStorage.setItem('jeqqi.timerState',JSON.stringify({mode}));expect(quietWorkspace(localStorage)).toBe(false);expect(()=>browserSnapshot()).toThrow();});
test('pending accounting journal or active Salah blocks transfer without altering it',()=>{
 localStorage.setItem('jeqqi.accountingTransaction','pending');expect(quietWorkspace(localStorage)).toBe(false);localStorage.removeItem('jeqqi.accountingTransaction');localStorage.setItem('jeqqi.salah',JSON.stringify({active:{}}));expect(quietWorkspace(localStorage)).toBe(false);
});
function seed(){vi.stubGlobal('window',new EventTarget());localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(productivity()));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer({mode:'off_duty',savedBreakMinutes:42})));localStorage.setItem('thirdtimer_local_profile_v1',JSON.stringify({id:'browser-fixture',displayName:'Synthetic browser',createdAt:new Date(T0).toISOString(),google:{subject:'synthetic-account',name:'Synthetic user',email:'synthetic@example.invalid'}}));}
test('browser snapshot strips account binding and preserves exact synthetic accounting',()=>{seed();const snapshot=JSON.parse(browserSnapshot());expect(snapshot.productivity).toEqual(productivity());expect(snapshot.timerState.savedBreakMinutes).toBe(42);expect(JSON.parse(snapshot.localStorage.thirdtimer_local_profile_v1)).not.toHaveProperty('google');expect(snapshot.devLayouts).toBeUndefined();});
test('reviewed restore retains the current browser identity and a recoverable local rollback',()=>{
 seed();const before=browserSnapshot(),remote=JSON.parse(before);remote.productivity.tasks[0].title='Synthetic remote task';
 restoreBrowserSnapshot(JSON.stringify(remote),before);expect(JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!).tasks[0].title).toBe('Synthetic remote task');expect(JSON.parse(localStorage.getItem('thirdtimer_local_profile_v1')!).google.subject).toBe('synthetic-account');
 const key=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)!).find(k=>k.startsWith('jeqqi.web.rollback.'))!;expect(JSON.parse(localStorage.getItem(key)!).productivity.tasks[0].title).toBe('Opus');expect(JSON.parse(localStorage.getItem('jeqqi.timerState')!).savedBreakMinutes).toBe(42);
});
test('changed local records, malformed or active remote snapshots fail before writing',()=>{
 seed();const before=browserSnapshot();localStorage.setItem('thirdtimer_help_seen','1');const writes=vi.spyOn(localStorage,'setItem');expect(()=>restoreBrowserSnapshot(before,before)).toThrow('changed since review');expect(writes).not.toHaveBeenCalled();
 expect(()=>reviewBrowserRestore('{}')).toThrow();const remote=JSON.parse(before);remote.timerState.mode='working';remote.timerState.workStartTime=T0;expect(()=>reviewBrowserRestore(JSON.stringify(remote))).toThrow();expect(writes).not.toHaveBeenCalled();
});
test.each([0,16000001,NaN])('manifest rejects invalid application byte limit %s',bytes=>{expect(()=>validateManifest({version:1,sha256:'a'.repeat(64),bytes,parts:Math.ceil(bytes/CHUNK_SIZE)},'a'.repeat(64))).toThrow();});
test('snapshot sizes account for UTF-8 and retain the same desktop chunk limits',async()=>{
 expect(CHUNK_SIZE).toBe(350000);expect(SNAPSHOT_LIMIT).toBe(16000000);const id=await digest(new TextEncoder().encode('synthetic'));expect(id).toMatch(/^[a-f0-9]{64}$/);validateManifest({version:1,sha256:id,bytes:SNAPSHOT_LIMIT,parts:46},id);expect(()=>validateManifest({version:1,sha256:id,bytes:1,parts:1,token:'forbidden'},id)).toThrow();expect(new TextEncoder().encode('é').length).toBe(2);
});
test.each([['alice/other','a'.repeat(64)],['','a'.repeat(64)],['alice','../head']])('untrusted cloud path components are rejected: %s', (uid,id)=>expect(()=>backupPath(uid,id)).toThrow());
test('browser native API boundary rejects operations instead of simulating successful Windows protection',async()=>{expect(isTauri()).toBe(false);await expect(invoke('cold_turkey_request')).rejects.toThrow('only in the installed Windows');});
test('hosting configuration targets only the approved site and never deploys Firestore rules',()=>{
 const config=JSON.parse(readFileSync('firebase.web.json','utf8'));expect(Object.keys(config)).toEqual(['hosting']);expect(config.hosting.site).toBe('jeqqi-c81e4');expect(config.hosting.public).toBe('web-dist');expect(config.hosting.headers[0].headers.find((h:{key:string})=>h.key==='Content-Security-Policy').value).toContain("object-src 'none'");expect(readFileSync('vite.web.config.mts','utf8')).toContain("outDir:path('./web-dist/')");
});
