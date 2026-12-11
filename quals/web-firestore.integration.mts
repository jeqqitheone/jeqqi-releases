import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc,getDocFromServer,setDoc,Bytes,collection,getDocsFromServer} from 'firebase/firestore';
import {uploadSnapshot,downloadSnapshot,listSnapshots,digest} from '../src/frontend/browser/snapshots.ts';
import {browserSnapshot,restoreBrowserSnapshot} from '../src/frontend/browser/transfer.ts';
import {prepareSyncReview,publishReviewedSync} from '../src/frontend/browser/sync-review.ts';
import {productivity,timer,T0} from './fixtures.ts';

let env:Awaited<ReturnType<typeof initializeTestEnvironment>>;
const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-jeqqi-cloud',firestore:{host:'127.0.0.1',port:8188,rules:readFileSync('cloud/firestore.rules','utf8')}});});
after(async()=>env?.cleanup());
class MemoryStorage {items=new Map<string,string>();get length(){return this.items.size;}key(i:number){return [...this.items.keys()][i]??null;}getItem(k:string){return this.items.get(k)??null;}setItem(k:string,v:string){this.items.set(k,String(v));}removeItem(k:string){this.items.delete(k);}clear(){this.items.clear();}}
function seed(){globalThis.localStorage=new MemoryStorage() as Storage;globalThis.window=new EventTarget() as unknown as Window&typeof globalThis;const store=productivity();store.tasks=Array.from({length:300},(_,i)=>({...store.tasks[0],id:`synthetic-${i}`,title:`Synthetic web round-trip task ${i}`,notes:'Synthetic fixture only. '.repeat(100)}));store.activeTaskId='synthetic-0';localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(store));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer({mode:'off_duty',savedBreakMinutes:-30})));localStorage.setItem('thirdtimer_local_profile_v1',JSON.stringify({id:'synthetic-source',displayName:'Synthetic source',createdAt:new Date(T0).toISOString()}));return browserSnapshot();}
test('browser SDK uploads immutable multi-chunk synthetic snapshots, verifies every hash and restores only a disposable workspace',async()=>{
 await env.clearFirestore();const db=env.authenticatedContext('alice',claims).firestore(),source=seed(),manifest=await uploadSnapshot(db,'alice',source);assert(manifest.parts>1);assert.equal(manifest.sha256,await digest(new TextEncoder().encode(source)));assert.equal(await downloadSnapshot(db,'alice',manifest.sha256),source);
 const rawBefore=await getDocFromServer(doc(db,`users/alice/backups/${manifest.sha256}`));assert.deepEqual(await uploadSnapshot(db,'alice',source),manifest);assert.deepEqual((await getDocFromServer(doc(db,`users/alice/backups/${manifest.sha256}`))).data(),rawBefore.data());assert.equal((await getDocsFromServer(collection(db,`users/alice/backups/${manifest.sha256}/chunks`))).size,manifest.parts);assert.equal((await listSnapshots(db,'alice')).length,1);
 const target=productivity();target.tasks[0].title='Synthetic destination rollback task';localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(target));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer({mode:'off_duty',savedBreakMinutes:42})));const local=browserSnapshot();restoreBrowserSnapshot(source,local);assert.deepEqual(JSON.parse(localStorage.getItem('thirdtimer_productivity_v1')!),JSON.parse(source).productivity);assert.equal(JSON.parse(localStorage.getItem('jeqqi.timerState')!).savedBreakMinutes,-30);const rollback=[...((localStorage as unknown as MemoryStorage).items.keys())].find(k=>k.startsWith('jeqqi.web.rollback.'))!;assert.equal(JSON.parse(localStorage.getItem(rollback)!).productivity.tasks[0].title,'Synthetic destination rollback task');assert.equal(JSON.parse(localStorage.getItem(rollback)!).timerState.savedBreakMinutes,42);
 assert.equal((await getDocFromServer(doc(db,'users/alice/sync/main'))).exists(),false);
});
test('unauthenticated and cross-account browser reads, lists and writes are denied',async()=>{
 await env.clearFirestore();const source=seed(),db=env.authenticatedContext('alice',claims).firestore(),manifest=await uploadSnapshot(db,'alice',source);
 for(const db of [env.unauthenticatedContext().firestore(),env.authenticatedContext('bob',claims).firestore()]){
  await assert.rejects(downloadSnapshot(db,'alice',manifest.sha256));await assert.rejects(listSnapshots(db,'alice'));await assert.rejects(uploadSnapshot(db,'alice',source+' '));
 }
 assert.deepEqual(await listSnapshots(env.authenticatedContext('bob',claims).firestore(),'bob'),[]);
});
test('unverified email and non-Google providers cannot publish browser snapshots',async()=>{
 await env.clearFirestore();for(const token of [{...claims,email_verified:false},{email_verified:true,firebase:{sign_in_provider:'password'}}])await assert.rejects(uploadSnapshot(env.authenticatedContext('alice',token).firestore(),'alice',seed()));
});
test('browser download rejects corrupt payloads even when the rules cannot compute SHA-256',async()=>{
 await env.clearFirestore();const db=env.authenticatedContext('alice',claims).firestore(),id='c'.repeat(64),bytes=new TextEncoder().encode('synthetic corrupt content');
 await setDoc(doc(db,`users/alice/backups/${id}/chunks/0`),{payload:Bytes.fromUint8Array(bytes),sha256:'d'.repeat(64),snapshot:id,index:0});await setDoc(doc(db,`users/alice/backups/${id}`),{version:1,sha256:id,bytes:bytes.length,parts:1});await assert.rejects(downloadSnapshot(db,'alice',id),/hash does not match/);
});
test('oversize snapshots fail before network writes and arbitrary collection paths remain denied',async()=>{
 await env.clearFirestore();const db=env.authenticatedContext('alice',claims).firestore();await assert.rejects(uploadSnapshot(db,'alice','x'.repeat(16000001)),/16 MB/);assert.equal((await listSnapshots(db,'alice')).length,0);await assert.rejects(setDoc(doc(db,'browserProfiles/unauthorized'),{synthetic:true}));await assert.rejects(setDoc(doc(db,'users/alice/sync/web'),{snapshot:'a'.repeat(64),revision:1,version:1}));
});
test('browser synchronization requires explicit review and stale device revisions cannot replace the cloud head',async()=>{
 await env.clearFirestore();const db=env.authenticatedContext('alice',claims).firestore(),first=seed(),second=first+' ';
 const a=await prepareSyncReview(db,'alice',first),b=await prepareSyncReview(db,'alice',second);assert.equal(a.head,null);
 const published=await publishReviewedSync(db,'alice',a,first);assert.equal(published.revision,1);
 await assert.rejects(publishReviewedSync(db,'alice',b,second),/Another device/);assert.equal((await getDocFromServer(doc(db,'users/alice/sync/main'))).data()!.snapshot,a.localHash);assert.equal((await listSnapshots(db,'alice')).length,2);
 const review=await prepareSyncReview(db,'alice',second);assert.equal(review.conflict,true);assert.equal(review.remoteContent,first);await assert.rejects(publishReviewedSync(db,'alice',review,first),/changed after/);await assert.rejects(publishReviewedSync(db,'bob',review,second),/changed after/);
});
