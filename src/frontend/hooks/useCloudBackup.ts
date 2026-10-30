import {useEffect} from "react";
import {isTauri} from "@tauri-apps/api/core";
import {cloudReady,loadCloudState,saveCloudState,uploadCloud} from "../utils/cloud-sync.ts";
import {getLocalProfile} from "../utils/local-profile.ts";
export function useCloudBackup() {
 useEffect(()=>{let busy=false,cancelled=false;
  const tick=async()=>{const p=loadCloudState();
   if(!isTauri()||p===null||!p.auto||!p.consent||!cloudReady()||busy||cancelled||Date.now()-(p.lastBackupAt??0)<30*60000)return;
   const profile=getLocalProfile();
   if(profile.google?.subject!==p.subject||profile.id!==p.profileId)return;
   busy=true;try{await uploadCloud(p.subject);}catch(e){const current=loadCloudState();current?.subject===p.subject&&!cancelled&&saveCloudState({...current,error:String(e)});}finally{busy=false;}};
  const timer=setInterval(()=>void tick(),60000);return()=>{cancelled=true;clearInterval(timer);};
 },[]);
}
