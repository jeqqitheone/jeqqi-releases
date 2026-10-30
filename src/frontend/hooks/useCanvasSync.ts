import {assertLocal} from "../utils/local-records.ts";
import {LOCAL_PROFILE_KEY} from "../utils/local-profile.ts";
import {useEffect} from "react";
import {isTauri} from "@tauri-apps/api/core";
import {loadCanvasSettings,saveCanvasSettings} from "../utils/canvas-settings.ts";
import {loadProductivity,saveProductivity,type ProductivityStore} from "../utils/productivity.ts";
import {readCanvas} from "../utils/native-connections.ts";
import {applyCanvas,canvasSnapshot,previewCanvas} from "../utils/canvas-sync.ts";
export function useCanvasSync(onSync:(store:ProductivityStore)=>void) {
 useEffect(()=>{let busy=false,cancelled=false;
  const poll=async()=>{const p=loadCanvasSettings();
   if(!isTauri()||!p.auto||p.lastSyncAt===null||busy||cancelled||Date.now()-p.lastSyncAt<p.intervalMinutes*60000)return;
   busy=true;const binding=localStorage.getItem(LOCAL_PROFILE_KEY);try{const snapshot=canvasSnapshot(await readCanvas(p.courses),Intl.DateTimeFormat().resolvedOptions().timeZone);
    if(cancelled)return;
    const current=loadCanvasSettings();assertLocal(current.auto&&JSON.stringify(current.courses)===JSON.stringify(p.courses)&&localStorage.getItem(LOCAL_PROFILE_KEY)===binding);
    const store=loadProductivity(),plan=previewCanvas(store,snapshot,Date.now()),next=applyCanvas(store,plan);saveProductivity(next);onSync(next);saveCanvasSettings({...p,lastSyncAt:plan.at,lastStatus:plan.rows.map(r=>`${r.identity}: ${r.status}`).join("\n")});
   }catch(e){!cancelled&&saveCanvasSettings({...loadCanvasSettings(),lastStatus:String(e)});}finally{busy=false;}};
  const timer=setInterval(()=>void poll(),60000);return()=>{cancelled=true;clearInterval(timer);};
 },[onSync]);
}
