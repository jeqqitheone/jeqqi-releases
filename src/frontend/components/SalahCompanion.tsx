import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {SalahOverlay} from "./SalahGate.tsx";
import {nativeSalahAcknowledge,nativeSalahGet,nativeSalahListen,type NativeSalahView} from "../utils/salah-native.ts";
import {validateSalah} from "../utils/salah.ts";
declare const __JEQQI_DEV_WALLET__:boolean;
const DevControls=typeof __JEQQI_DEV_WALLET__!=="undefined"&&__JEQQI_DEV_WALLET__?lazy(()=>import("./DevSalahNativeControls.tsx").then(m=>({default:m.DevSalahNativeControls}))):null;

export function SalahCompanion() {
 const [view,setView]=useState<NativeSalahView|null>(null),[now,setNow]=useState(Date.now),[error,setError]=useState(false);
 const offset=useRef(0);
 const revision=useRef(0);
 useEffect(()=>{
  let mounted=true;
  const update=(value:NativeSalahView)=>{
   value.record&&validateSalah(value.record.salah);
   if(!mounted)return;
   if(value.revision<=revision.current)return;
   revision.current=value.revision;
   offset.current=value.now-Date.now();setNow(value.now);setView(value);
  };
  const unsubscribe=nativeSalahListen<NativeSalahView>("jeqqi-salah-view",update,()=>setError(true));
  void nativeSalahGet().then(update).catch(()=>setError(true));
  const timer=setInterval(()=>setNow(Date.now()+offset.current),1000);
  return()=>{mounted=false;unsubscribe();clearInterval(timer);};
 },[]);
 const lock=view?.record?.salah.active;
 // TODO: human review of Latin companion-loading diagnostic copy.
 return <>{lock&&<SalahOverlay lock={lock} now={now} closeBlocked={view!.closeBlocked} nativeError={error} onAcknowledge={()=>void nativeSalahAcknowledge().catch(()=>setError(true))}/>}<Suspense fallback={null}>{DevControls&&view?.dev&&view.record?.simulated&&<DevControls onError={()=>setError(true)}/>}</Suspense>{error&&!lock&&<p role="alert">Status Salah legi non potuit.</p>}</>;
}
