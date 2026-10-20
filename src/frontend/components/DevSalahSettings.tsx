import { useDevFeatures } from "../utils/dev-presentation.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect,useRef,useState } from "react";
import { getDevFeatureAccess } from "../utils/dev-features.ts";
import { DevSalah } from "./DevSalah.tsx";
import { resetDevSalahState } from "../utils/dev-salah.ts";
export function DevSalahSettings() {
  const devVisible=useDevFeatures();
  const [access,setAccess]=useState<(()=>void)|null>(null),[error,setError]=useState<unknown>(null),[open,setOpen]=useState(false);
  const recentReminders=useRef<string[]>([]);
  useEffect(()=>{let mounted=true;void getDevFeatureAccess().then(value=>mounted&&setAccess(()=>value),error=>mounted&&setError(error));return()=>{mounted=false;};},[]);
  if(error)throw error;
  // TODO: human review of specification-provided simulation label.
  return devVisible && <><button data-layout-id={layoutEditingBuild ? "dev-salah-setti-test-salah-mode-964782" : undefined} type="button" disabled={!access} onClick={()=>setOpen(!open)}>Test Salah Mode</button><button data-layout-id={layoutEditingBuild ? "dev-salah-setti-reset-dev-salah-7d3a9b" : undefined} type="button" disabled={!access} onClick={()=>resetDevSalahState(access!)}>Reset Dev Salah State</button>{open&&access&&<DevSalah requireAccess={access} recentReminders={recentReminders}/>}</>;
}
