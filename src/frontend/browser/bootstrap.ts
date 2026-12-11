import {browserIdentity,webAuth,workspaceUid} from './firebase.ts';
import {workspaceStorage,workspacePrefix,requireWeb} from './workspace.ts';
import {onAuthStateChanged} from 'firebase/auth';
import './browser.css';

export async function startBrowser(load:()=>Promise<unknown>):Promise<void> {
  const physicalStorage=window.localStorage;
  const user=await browserIdentity();
  requireWeb(globalThis.isSecureContext,'J.E.Q.Q.I. Web requires HTTPS or localhost.');
  requireWeb(navigator.locks,'This browser does not support the single-tab accounting lock. Use a current browser.');
  document.documentElement.classList.add('jeqqi-browser');
  await navigator.locks.request(workspacePrefix(user?.uid??null),{ifAvailable:true},async lock=>{
    requireWeb(lock!==null,'This browser workspace is already open in another tab. Close that tab, then reload here.');
    Object.defineProperty(window,'localStorage',{value:workspaceStorage(physicalStorage,user?.uid??null),configurable:true});
    document.documentElement.dataset.webWorkspace=user===null?'guest':'account';
    webAuth!==null&&onAuthStateChanged(webAuth,next=>{
      if((next?.uid??null)!==workspaceUid) document.dispatchEvent(new Event('jeqqi-web-account-changed'));
    });
    await load();
    // The page owns its Web Lock until navigation or closure releases the document.
    await new Promise<void>(()=>{});
  });
}
export function browserFailure(error:unknown):void {
  document.documentElement.hidden=false;
  const message=document.createElement('p');message.setAttribute('role','alert');message.className='browser-startup-error';
  message.textContent=`J.E.Q.Q.I. Web could not open safely. ${error instanceof Error?error.message:'Unknown startup error.'}`;
  document.body.replaceChildren(message);
}
