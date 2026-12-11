import {doc,getDocFromServer,runTransaction,type Firestore} from 'firebase/firestore';
import {backupPath,digest,downloadSnapshot,uploadSnapshot} from './snapshots.ts';
import {requireWeb} from './workspace.ts';
export interface SyncHead {version:1;snapshot:string;revision:number}
export interface WebSyncReview {uid:string;localContent:string;localHash:string;head:SyncHead|null;remoteContent:string|null;conflict:boolean}
function head(value:unknown):asserts value is SyncHead {
  const h=value as SyncHead;
  requireWeb(h!==null&&typeof h==='object'&&Object.keys(h).sort().join()==='revision,snapshot,version'&&h.version===1&&/^[a-f0-9]{64}$/.test(h.snapshot)&&Number.isSafeInteger(h.revision)&&h.revision>0,'Invalid cloud synchronization pointer.');
}
export async function prepareSyncReview(db:Firestore,uid:string,localContent:string):Promise<WebSyncReview>{
  backupPath(uid,'0'.repeat(64));const document=await getDocFromServer(doc(db,`users/${uid}/sync/main`));
  const current=document.exists()?document.data():null;current!==null&&head(current);
  const localHash=await digest(new TextEncoder().encode(localContent)),remoteContent=current===null?null:await downloadSnapshot(db,uid,(current as SyncHead).snapshot);
  return {uid,localContent,localHash,head:current as SyncHead|null,remoteContent,conflict:remoteContent!==null&&remoteContent!==localContent};
}
// This reviewed operation is not wired to automatic sync or the current browser UI.
export async function publishReviewedSync(db:Firestore,uid:string,review:WebSyncReview,currentContent:string):Promise<SyncHead>{
  requireWeb(uid===review.uid&&currentContent===review.localContent&&await digest(new TextEncoder().encode(currentContent))===review.localHash,'The account or local workspace changed after synchronization review.');
  await uploadSnapshot(db,uid,review.localContent);
  return runTransaction(db,async tx=>{
    const ref=doc(db,`users/${uid}/sync/main`),document=await tx.get(ref),current=document.exists()?document.data():null;current!==null&&head(current);
    requireWeb((current as SyncHead|null)?.revision===(review.head?.revision??undefined),'Another device changed the cloud workspace. Review it again; every uploaded snapshot is retained.');
    const next:SyncHead={version:1,snapshot:review.localHash,revision:(review.head?.revision??0)+1};tx.set(ref,next);return next;
  });
}
