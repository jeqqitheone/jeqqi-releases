import {Bytes,doc,getDocFromServer,setDoc} from 'firebase/firestore';
import {verifiedUser,webFirestore} from './firebase.ts';
import {digest,uploadSnapshot,downloadSnapshot} from './snapshots.ts';
import {requireWeb} from './workspace.ts';

export async function runSyntheticCloudQualification():Promise<Record<string,unknown>>{
  const user=await verifiedUser();requireWeb(webFirestore,'Firebase is not configured.');const db=webFirestore,run=crypto.randomUUID();
  const worker=new Worker(new URL('./synthetic-worker.ts',import.meta.url),{type:'module'});
  const call=<T>(action:string,value:unknown)=>new Promise<T>((resolve,reject)=>{
    const id=crypto.randomUUID();
    worker.onmessage=event=>{requireWeb(event.data.id===id,'Unexpected synthetic worker response.');event.data.error?reject(new Error(event.data.error)):resolve(event.data.result);};
    worker.onerror=()=>reject(new Error('The disposable synthetic worker failed.'));
    worker.postMessage({id,action,value});
  });
  try{
    const source=await call<{content:string;tasks:number}>('prepare',{run});
    requireWeb(source.tasks===300&&JSON.parse(source.content).productivity.tasks.every((task:{id:string})=>task.id.startsWith(`synthetic-${run}-`)),'Only worker-generated synthetic records may be uploaded.');
    await verifiedUser();const manifest=await uploadSnapshot(db,user.uid,source.content);
    requireWeb(manifest.parts>1&&manifest.sha256===await digest(new TextEncoder().encode(source.content)),'Synthetic source hash or chunk count is invalid.');
    const downloaded=await downloadSnapshot(db,user.uid,manifest.sha256);await verifiedUser();requireWeb(downloaded===source.content,'Synthetic cloud round-trip changed the payload.');
    const repeated=await uploadSnapshot(db,user.uid,source.content);requireWeb(JSON.stringify(repeated)===JSON.stringify(manifest),'Repeated synthetic upload changed the manifest.');
    const denied: string[]=[];
    const deny=async(name:string,operation:()=>Promise<unknown>)=>{let code='';try{await operation();}catch(error){code=(error as {code?:string}).code??'';}requireWeb(code==='permission-denied',`${name} did not return permission-denied.`);denied.push(name);};
    const foreign=`users/jeqqi-web-synthetic-isolation-${run}/backups/${manifest.sha256}`;
    await deny('cross-account read',()=>getDocFromServer(doc(db,foreign)));
    await deny('cross-account write',()=>setDoc(doc(db,`${foreign}/chunks/0`),{payload:Bytes.fromUint8Array(new Uint8Array([1])),sha256:'0'.repeat(64),snapshot:manifest.sha256,index:0}));
    await deny('unauthorized collection write',()=>setDoc(doc(db,`browserProfiles/jeqqi-web-synthetic-${run}`),{synthetic:true}));
    const restored=await call<{rollback:string;restoredTasks:number;restoredWallet:number;remindersPreserved:boolean}>('restore',{content:downloaded});
    const report={run,sha256:manifest.sha256,bytes:manifest.bytes,parts:manifest.parts,tasks:source.tasks,restoredTasks:restored.restoredTasks,restoredWallet:restored.restoredWallet,remindersPreserved:restored.remindersPreserved,denied,immutableRetryPassed:true,realDataUploaded:false,normalWorkspaceWritten:false,syncPointerWritten:false,completedAt:new Date().toISOString()};
    sessionStorage.setItem(`jeqqi.web.synthetic-qualification.${run}`,JSON.stringify({report,source:source.content,rollback:restored.rollback}));
    return report;
  }finally{worker.terminate();}
}
