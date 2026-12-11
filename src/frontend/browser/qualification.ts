import {browserIdentity,webSignIn,workspaceUser} from './firebase.ts';
import {runSyntheticCloudQualification} from './synthetic-cloud.ts';
const status=document.querySelector<HTMLElement>('#qualification-status')!,result=document.querySelector<HTMLElement>('#qualification-result')!;
const login=document.querySelector<HTMLButtonElement>('#qualification-login')!,run=document.querySelector<HTMLButtonElement>('#qualification-run')!;
async function action(operation:()=>Promise<unknown>){login.disabled=true;run.disabled=true;result.textContent='Working…';try{result.textContent=JSON.stringify(await operation(),null,2);}catch(error){result.textContent=error instanceof Error?error.message:'The synthetic qualification failed.';}finally{login.disabled=false;run.disabled=!workspaceUser;}}
login.addEventListener('click',()=>void action(()=>webSignIn()));
run.addEventListener('click',()=>void action(()=>runSyntheticCloudQualification()));
void browserIdentity().then(user=>{status.textContent=user?'Google account is ready. Only generated synthetic records will be used.':'Sign in with Google to qualify an isolated synthetic backup. No productivity workspace is loaded on this page.';run.disabled=!user;},error=>{status.textContent=String(error.message);});
