import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {initializeTestEnvironment,assertFails,assertSucceeds} from "@firebase/rules-unit-testing";
import {doc,collection,collectionGroup,setDoc,getDoc,getDocs,updateDoc,deleteDoc,Bytes} from "firebase/firestore";

let env;
const google={email_verified:true,firebase:{sign_in_provider:"google.com",identities:{"google.com":["synthetic-google-subject"]}}};
const hash="c".repeat(64),other="d".repeat(64),path=`users/alice/backups/${hash}`;
const manifest={sha256:hash,bytes:12,parts:1,version:1};
const chunk=(index=0,size=12)=>{const bytes=new Uint8Array(size);return {payload:Bytes.fromUint8Array(bytes),sha256:createHash("sha256").update(bytes).digest("hex"),snapshot:hash,index};};
const owner=uid=>env.authenticatedContext(uid,google).firestore();
const finish=async db=>{await setDoc(doc(db,`${path}/chunks/0`),chunk());await setDoc(doc(db,path),manifest);};
before(async()=>{env=await initializeTestEnvironment({projectId:"demo-jeqqi-cloud",firestore:{host:"127.0.0.1",port:8188,rules:readFileSync(new URL("./firestore.rules",import.meta.url),"utf8")}});});
after(async()=>env?.cleanup());

test("Google Firebase owners can complete, list and recover only their immutable snapshots",async()=>{
 await env.clearFirestore();const db=owner("alice");await finish(db);
 await assertSucceeds(getDoc(doc(db,path)));await assertSucceeds(getDocs(collection(db,"users/alice/backups")));
 await assertSucceeds(getDoc(doc(db,`${path}/chunks/0`)));await assertSucceeds(getDocs(collection(db,`${path}/chunks`)));
 await assertFails(updateDoc(doc(db,path),{bytes:13}));await assertFails(deleteDoc(doc(db,path)));
 await assertFails(updateDoc(doc(db,`${path}/chunks/0`),{sha256:other}));await assertFails(deleteDoc(doc(db,`${path}/chunks/0`)));
 await assertFails(setDoc(doc(db,`${path}/chunks/1`),chunk(1)));
});

test("a synthetic multi-chunk backup follows the native upload order and recovers identical UTF-8 bytes",async()=>{
 await env.clearFirestore();const db=owner("alice"),bytes=Buffer.from(JSON.stringify({version:1,productivity:{tasks:[],synthetic:"é".repeat(200000)},timerState:null,localStorage:{}}),"utf8"),snapshot=createHash("sha256").update(bytes).digest("hex"),root=`users/alice/backups/${snapshot}`;
 const parts=Math.ceil(bytes.length/350000);assert.equal(parts,2);
 for(let index=0;index<parts;index++){const data=bytes.subarray(index*350000,(index+1)*350000);await assertSucceeds(setDoc(doc(db,`${root}/chunks/${index}`),{payload:Bytes.fromUint8Array(data),sha256:createHash("sha256").update(data).digest("hex"),snapshot,index}));}
 await assertSucceeds(setDoc(doc(db,root),{sha256:snapshot,bytes:bytes.length,parts,version:1}));
 const restored=[];for(let index=0;index<parts;index++){const value=(await getDoc(doc(db,`${root}/chunks/${index}`))).data(),data=value.payload.toUint8Array();assert.equal(createHash("sha256").update(data).digest("hex"),value.sha256);restored.push(data);}
 assert.deepEqual(Buffer.concat(restored),bytes);assert.equal(createHash("sha256").update(Buffer.concat(restored)).digest("hex"),snapshot);
});

test("unauthenticated and cross-account clients cannot get, list, create, update or delete owner records",async()=>{
 await env.clearFirestore();await finish(owner("alice"));await setDoc(doc(owner("alice"),"users/alice/sync/main"),{snapshot:hash,revision:1,version:1});
 for(const db of [env.unauthenticatedContext().firestore(),owner("bob")]){
  for(const p of [path,`${path}/chunks/0`,"users/alice/sync/main"]){await assertFails(getDoc(doc(db,p)));await assertFails(setDoc(doc(db,p),{}));await assertFails(updateDoc(doc(db,p),{}));await assertFails(deleteDoc(doc(db,p)));}
  await assertFails(setDoc(doc(db,`users/alice/backups/${other}`),{...manifest,sha256:other}));
  await assertFails(getDocs(collection(db,"users/alice/backups")));await assertFails(getDocs(collection(db,`${path}/chunks`)));
 }
 await assertFails(getDocs(collectionGroup(owner("alice"),"backups")));
});

test("Firebase anonymous, password, custom, unverified and missing-provider identities cannot use even their own paths",async()=>{
 await env.clearFirestore();await finish(owner("alice"));
 for(const claims of [{},...['anonymous','password','custom'].map(provider=>({...google,firebase:{sign_in_provider:provider}})),{...google,email_verified:false}]){
  const db=env.authenticatedContext("alice",claims).firestore();
  await assertFails(getDoc(doc(db,path)));await assertFails(setDoc(doc(db,`users/alice/backups/${other}/chunks/0`),{...chunk(),snapshot:other}));
  await assertFails(getDocs(collection(db,"users/alice/backups")));await assertFails(setDoc(doc(db,"users/alice/sync/main"),{snapshot:hash,revision:1,version:1}));
 }
});

test("all clients are denied private OAuth documents, parent documents, unknown collections and nested paths",async()=>{
 await env.clearFirestore();
 for(const db of [owner("alice"),owner("bob"),env.unauthenticatedContext().firestore()])for(const p of ["privateOAuthSessions/synthetic","privateOAuthCredentials/synthetic","users/alice","users/alice/tasks/synthetic","users/alice/sync/other",`${path}/chunks/0/nested/synthetic`,"public/synthetic"]){
  await assertFails(getDoc(doc(db,p)));await assertFails(setDoc(doc(db,p),{uid:"alice"}));
 }
});

test("manifest publication requires upload boundaries and exact tail size before sealing the snapshot",async()=>{
 await env.clearFirestore();const db=owner("alice"),ref=doc(db,path);
 await assertFails(setDoc(ref,manifest));await setDoc(doc(db,`${path}/chunks/0`),chunk(0,11));await assertFails(setDoc(ref,manifest));
 await env.clearFirestore();await setDoc(doc(db,`${path}/chunks/1`),chunk(1,1));await assertFails(setDoc(ref,{...manifest,bytes:350001,parts:2}));
 await setDoc(doc(db,`${path}/chunks/0`),chunk(0,350000));await assertSucceeds(setDoc(ref,{...manifest,bytes:350001,parts:2}));
});

test("manifest fields reject malformed types, extra fields, invalid IDs, unsupported versions and inconsistent sizes",async()=>{
 await env.clearFirestore();const db=owner("alice");await setDoc(doc(db,`${path}/chunks/0`),chunk());
 for(const bad of [{...manifest,sha256:other},{...manifest,bytes:0},{...manifest,bytes:-1},{...manifest,bytes:12.5},{...manifest,bytes:"12"},{...manifest,bytes:16000001},{...manifest,parts:0},{...manifest,parts:47},{...manifest,parts:1.5},{...manifest,parts:2},{...manifest,version:2},{...manifest,token:"forbidden"},{sha256:hash,bytes:12,version:1}])await assertFails(setDoc(doc(db,path),bad));
 await assertFails(setDoc(doc(db,`users/alice/backups/${"C".repeat(64)}`),{...manifest,sha256:"C".repeat(64)}));
});

test("chunk payload bounds, hash shape, ownership binding and canonical part indices are enforced",async()=>{
 await env.clearFirestore();const db=owner("alice");
 for(const [part,bad] of [["0",chunk(0,0)],["0",chunk(0,350001)],["0",{...chunk(),payload:"not-bytes"}],["0",{...chunk(),sha256:"invalid"}],["0",{...chunk(),snapshot:other}],["0",{...chunk(),index:"0"}],["0",{...chunk(),index:-1}],["0",{...chunk(),index:.5}],["46",chunk(46)],["01",chunk(1)],["0",{...chunk(),secret:"forbidden"}]])await assertFails(setDoc(doc(db,`${path}/chunks/${part}`),bad));
 await assertSucceeds(setDoc(doc(db,`${path}/chunks/0`),chunk(0,350000)));await assertSucceeds(setDoc(doc(db,`${path}/chunks/45`),chunk(45,250000)));
 await assertSucceeds(setDoc(doc(db,path),{...manifest,bytes:16000000,parts:46}));
});

test("sync heads require owned committed snapshots, exact fields and sequential safe-integer revisions",async()=>{
 await env.clearFirestore();const db=owner("alice"),ref=doc(db,"users/alice/sync/main");
 await assertFails(setDoc(ref,{snapshot:hash,revision:1,version:1}));await finish(db);
 for(const revision of [0,-1,1.5,"1",2,9007199254740992])await assertFails(setDoc(ref,{snapshot:hash,revision,version:1}));
 await assertFails(setDoc(ref,{snapshot:hash,revision:1,version:1,uid:"alice"}));
 await assertSucceeds(setDoc(ref,{snapshot:hash,revision:1,version:1}));await assertSucceeds(updateDoc(ref,{revision:2}));
 for(const bad of [{revision:2},{revision:4},{revision:3,snapshot:other},{revision:3,version:2}])await assertFails(updateDoc(ref,bad));
 await assertFails(deleteDoc(ref));assert.equal((await getDoc(ref)).data().revision,2);
 const concurrent=await Promise.allSettled([updateDoc(ref,{revision:3}),updateDoc(doc(owner("alice"),"users/alice/sync/main"),{revision:3})]);assert.equal(concurrent.filter(r=>r.status==="fulfilled").length,1);assert.equal(concurrent.filter(r=>r.status==="rejected").length,1);
 await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),"users/alice/sync/main"),{snapshot:hash,revision:9007199254740991,version:1}));
 await assertFails(updateDoc(ref,{revision:9007199254740992}));
});
