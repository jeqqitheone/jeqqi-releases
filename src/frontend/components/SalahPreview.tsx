import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect,useRef,useState } from "react";
import { beginSalah,salahDefaults,type SalahLock } from "../utils/salah.ts";
import { DEFAULT_STORE } from "../utils/productivity.ts";
import { initialTimerState } from "../utils/local-startup.ts";
import { nextPrayer,type PrayerSettings } from "../utils/prayer-times.ts";
import { WorkspaceOverlay } from "./WorkspaceOverlay.tsx";
import { SalahPanel } from "./SalahGate.tsx";

function Preview({lock,onClose}:{lock:SalahLock;onClose:()=>void}) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  // TODO: human review of the English preview-only notice and specification-provided test label.
  return <WorkspaceOverlay layoutId={layoutEditingBuild ? "preview-workspace-overla-f1cb0e" : undefined} title="Test Salah block" onClose={onClose}><p data-layout-id={layoutEditingBuild ? "preview-preview-only-you-3e649e" : undefined}>Preview only. Your session stays unchanged.</p><SalahPanel lock={lock} now={now} reminder={lock.reminder!} onAcknowledge={onClose}/></WorkspaceOverlay>;
}
export function SalahPreview({settings}:{settings:PrayerSettings}) {
  const [lock,setLock]=useState<SalahLock|null>(null);
  const recentReminders=useRef<string[]>([]);
  // TODO: human review of the specification-provided Salah block test label.
  return <><button type="button" onClick={()=>{const at=Date.now(),occurrence={...nextPrayer(settings,at),at},next=beginSalah({...salahDefaults(),settings,recentReminders:recentReminders.current},structuredClone(DEFAULT_STORE),initialTimerState(),occurrence,at);recentReminders.current=next.recentReminders!;setLock(next.active!);}} data-layout-id={layoutEditingBuild ? "salah-preview-test-salah-block-2ccc3d" : undefined}>Test Salah block</button>{lock!==null&&<Preview lock={lock} onClose={()=>setLock(null)}/>}</>;
}
