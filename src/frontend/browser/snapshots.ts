import {Bytes,collection,doc,getDocFromServer,getDocsFromServer,runTransaction,type Firestore} from 'firebase/firestore';
import {requireWeb} from './workspace.ts';
export const SNAPSHOT_LIMIT=16000000,CHUNK_SIZE=350000;
export interface WebManifest {version:1;sha256:string;bytes:number;parts:number}
export const digest=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(bytes)))).map(n=>n.toString(16).padStart(2,'0')).join('');
const validHash=(hash:string)=>/^[a-f0-9]{64}$/.test(hash);
export function validateManifest(value:unknown,id:string):asserts value is WebManifest {
  const m=value as WebManifest;
  requireWeb(m!==null&&typeof m==='object'&&Object.keys(m).sort().join()==='bytes,parts,sha256,version'&&m.version===1&&m.sha256===id&&validHash(id)&&Number.isInteger(m.bytes)&&m.bytes>0&&m.bytes<=SNAPSHOT_LIMIT&&m.parts===Math.ceil(m.bytes/CHUNK_SIZE),'Invalid cloud snapshot manifest.');
}
export function backupPath(uid:string,id:string):string {
  requireWeb(uid.length>0&&!uid.includes('/')&&validHash(id),'Invalid cloud account or snapshot identifier.');
  return `users/${uid}/backups/${id}`;
}
const equalChunk=(a:Record<string,unknown>,b:Record<string,unknown>)=>a.sha256===b.sha256&&a.snapshot===b.snapshot&&a.index===b.index&&a.payload instanceof Bytes&&b.payload instanceof Bytes&&a.payload.isEqual(b.payload)&&Object.keys(a).sort().join()===Object.keys(b).sort().join();
async function immutable(db:Firestore,path:string,value:Record<string,unknown>,same:(a:Record<string,unknown>,b:Record<string,unknown>)=>boolean):Promise<void> {
  await runTransaction(db,async tx=>{
    const ref=doc(db,path),old=await tx.get(ref);
    if(old.exists()){requireWeb(same(old.data(),value),'An immutable backup record already exists with different content.');return;}
    tx.set(ref,value);
  });
}
export async function uploadSnapshot(db:Firestore,uid:string,content:string):Promise<WebManifest> {
  const bytes=new TextEncoder().encode(content);requireWeb(bytes.length>0&&bytes.length<=SNAPSHOT_LIMIT,'Snapshot exceeds the 16 MB application limit.');
  const sha256=await digest(bytes),root=backupPath(uid,sha256),parts=Math.ceil(bytes.length/CHUNK_SIZE);
  const manifest:WebManifest={version:1,sha256,bytes:bytes.length,parts};
  for(let i=0;i<parts;i++){
    const chunk=bytes.slice(i*CHUNK_SIZE,(i+1)*CHUNK_SIZE);
    await immutable(db,`${root}/chunks/${i}`,{payload:Bytes.fromUint8Array(chunk),sha256:await digest(chunk),snapshot:sha256,index:i},equalChunk);
  }
  await immutable(db,root,{...manifest},(a,b)=>Object.keys(a).sort().join()===Object.keys(b).sort().join()&&Object.entries(b).every(([k,v])=>a[k]===v));
  return manifest;
}
export async function listSnapshots(db:Firestore,uid:string):Promise<WebManifest[]> {
  backupPath(uid,'0'.repeat(64));
  const result=await getDocsFromServer(collection(db,`users/${uid}/backups`));
  return result.docs.map(row=>{const value=row.data();validateManifest(value,row.id);return value;});
}
export async function downloadSnapshot(db:Firestore,uid:string,id:string):Promise<string> {
  const root=backupPath(uid,id),document=await getDocFromServer(doc(db,root));
  requireWeb(document.exists(),'Cloud snapshot was not found.');const manifest=document.data();validateManifest(manifest,id);
  const bytes=new Uint8Array(manifest.bytes);let offset=0;
  for(let i=0;i<manifest.parts;i++){
    const document=await getDocFromServer(doc(db,`${root}/chunks/${i}`));requireWeb(document.exists(),'Cloud snapshot is incomplete.');
    const value=document.data();requireWeb(Object.keys(value).sort().join()==='index,payload,sha256,snapshot'&&value.payload instanceof Bytes&&value.index===i&&value.snapshot===id,'Invalid cloud chunk.');
    const chunk=value.payload.toUint8Array();requireWeb(chunk.length===Math.min(CHUNK_SIZE,manifest.bytes-offset)&&await digest(chunk)===value.sha256,'Cloud chunk size or hash does not match.');
    bytes.set(chunk,offset);offset+=chunk.length;
  }
  requireWeb(offset===manifest.bytes&&await digest(bytes)===id,'Cloud snapshot hash does not match.');
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
