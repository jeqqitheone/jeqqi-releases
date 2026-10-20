import {useEffect,useState,type ReactNode} from "react";
import {devWalletBuild} from "../utils/accounting-storage.ts";
import {nativeSalahBegin,nativeSalahGet} from "../utils/salah-native.ts";
import {loadSalah,saveSalah,validateSalah} from "../utils/salah.ts";
import {cancelPendingStateSave} from "../utils/state-persistence.ts";
import {persistSalahAccounting as persistAccounting} from "../utils/salah-appearance.ts";

export function NativeSalahBootstrap({children}:{children:ReactNode}) {
 const [ready,setReady]=useState(false),[diagnostic,setDiagnostic]=useState<string|null>(null);
 useEffect(()=>{
  let mounted=true;
  void nativeSalahGet().then(async view=>{
   mounted&&setDiagnostic(view.recovery);
   if(devWalletBuild())return;
   const saved=view.record?.salah;
   saved&&validateSalah(saved);
   const local=saved?.active? saved:loadSalah();
   const completed=saved!==undefined&&local.active!==null&&saved.history.some(event=>event.key===local.active!.occurrence.key);
   const chosen=completed?saved:local;
   const active=chosen.active;
   if(active!==null){
    await nativeSalahBegin(chosen);
    cancelPendingStateSave();persistAccounting(active.store,active.frozen);saveSalah(chosen);
   } else if(completed)saveSalah(chosen);
  }).then(()=>mounted&&setReady(true)).catch(error=>mounted&&setDiagnostic(String(error)));
  return()=>{mounted=false;};
 },[]);
 // TODO: human review of Latin native-recovery diagnostic copy.
 return <>{diagnostic&&<p className="native-salah-recovery" role="status">Status tutelae Salah inspiciendus est: {diagnostic}</p>}{ready&&children}</>;
}
