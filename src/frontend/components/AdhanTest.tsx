import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect,useRef,useState } from "react";
import { adhanAudio } from "../utils/adhan-audio.ts";
import { devWalletBuild } from "../utils/accounting-storage.ts";
export function AdhanTest({volume}:{volume:number}) {
  const audio=useRef<HTMLAudioElement|null>(null),[playing,setPlaying]=useState(false),[error,setError]=useState(false);
  const epoch=useRef(0);
  const stop=()=>{epoch.current++;audio.current?.pause();audio.current=null;setPlaying(false);};
  useEffect(()=>{devWalletBuild()&&window.addEventListener?.("jeqqi-dev-salah-reset",stop);return()=>{devWalletBuild()&&window.removeEventListener?.("jeqqi-dev-salah-reset",stop);};},[]);
  useEffect(()=>()=>{epoch.current++;audio.current?.pause();},[]);
  useEffect(()=>{audio.current&&(audio.current.volume=volume/100);},[volume]);
  const start=async()=>{
    stop();const token=epoch.current;setError(false);
    try {const next=adhanAudio(volume);audio.current=next;next.onended=()=>{audio.current===next&&stop();};next.onerror=()=>{audio.current===next&&(stop(),setError(true));};await next.play();token===epoch.current&&setPlaying(true);}
    catch {token===epoch.current&&(stop(),setError(true));}
  };
  // TODO: human review of specification labels and Latin playback diagnostic.
  return <div data-layout-id={layoutEditingBuild ? "adhan-test-div-6328e6" : undefined}><button type="button" onClick={()=>playing?stop():void start()} data-layout-id={layoutEditingBuild ? "adhan-test-button-f259c0" : undefined}>{playing?"Stop Test":"Test Adhan"}</button>{error&&<p role="alert" data-layout-id={layoutEditingBuild ? "adhan-test-could-not-play-t-4922cd" : undefined}>Could not play the athan. Try again.</p>}</div>;
}
