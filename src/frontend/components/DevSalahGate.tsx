import { useEffect,useState,type ReactNode } from "react";
import { getDevFeatureAccess } from "../utils/dev-features.ts";
import { assertLocal } from "../utils/local-records.ts";
import { resetDevSalahState } from "../utils/dev-salah.ts";
import {nativeSalahDev} from "../utils/salah-native.ts";

export function DevSalahGate({children}:{children:ReactNode}) {
  const [ready,setReady]=useState(false),[error,setError]=useState<unknown>(null);
  useEffect(()=>{
    let mounted=true;
    void getDevFeatureAccess().then(async access=>{assertLocal(access!==null);await nativeSalahDev("reset");mounted&&(resetDevSalahState(access),setReady(true));}).catch(error=>mounted&&setError(error));
    return()=>{mounted=false;};
  },[]);
  if(error!==null)throw error;
  return ready?children:null;
}
