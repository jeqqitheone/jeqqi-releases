import {initializeApp} from 'firebase/app';
import {initializeAuth,browserSessionPersistence,browserPopupRedirectResolver,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,signOut,type User} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';
import {requireWeb,quietWorkspace} from './workspace.ts';

export const firebaseConfig={apiKey:import.meta.env.VITE_FIREBASE_API_KEY??'',projectId:'jeqqi-c81e4',authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN??'jeqqi-c81e4.firebaseapp.com',...(import.meta.env.VITE_FIREBASE_APP_ID?{appId:import.meta.env.VITE_FIREBASE_APP_ID}:{})};
export const firebaseConfigured=firebaseConfig.apiKey.startsWith('AIza');
export const webFirebase=firebaseConfigured?initializeApp(firebaseConfig,'jeqqi-browser'):null;
export const webAuth=webFirebase===null?null:initializeAuth(webFirebase,{persistence:browserSessionPersistence,popupRedirectResolver:browserPopupRedirectResolver});
export const webFirestore=webFirebase===null?null:getFirestore(webFirebase);
export const liveUploadsEnabled=import.meta.env.VITE_WEB_ALLOW_CLOUD_UPLOAD==='true';
export let workspaceUser: User|null=null;
export let workspaceUid:string|null=null;
export const initialUser:Promise<User|null>=webAuth===null?Promise.resolve(null):new Promise((resolve,reject)=>{
  const unsubscribe=onAuthStateChanged(webAuth,user=>{unsubscribe();workspaceUser=user;workspaceUid=user?.uid??null;resolve(user);},reject);
});
export async function verifiedUser(): Promise<User> {
  requireWeb(webAuth!==null&&webAuth.currentUser!==null,'Sign in with Google before accessing cloud backups.');
  const user=webAuth.currentUser;
  const token=await user.getIdTokenResult();
  requireWeb(user===webAuth.currentUser&&user.uid===workspaceUid&&user.emailVerified&&token.signInProvider==='google.com','The current workspace requires a verified Google account.');
  return user;
}
export async function webSignIn(redirect=false): Promise<void> {
  requireWeb(webAuth!==null,'Firebase Web API configuration is required.');
  requireWeb(quietWorkspace(localStorage),'Pause Work or Break before switching browser workspaces.');
  const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  if(redirect){await signInWithRedirect(webAuth,provider);return;}
  await signInWithPopup(webAuth,provider);location.reload();
}
export async function webSignOut(): Promise<void> {
  requireWeb(webAuth!==null&&quietWorkspace(localStorage),'Pause Work or Break before signing out.');
  await signOut(webAuth);location.reload();
}
export async function completeRedirect():Promise<void>{webAuth!==null&&await getRedirectResult(webAuth);}
export async function browserIdentity():Promise<User|null>{
  await completeRedirect();await initialUser;
  workspaceUser=webAuth?.currentUser??null;workspaceUid=workspaceUser?.uid??null;
  return workspaceUser;
}
