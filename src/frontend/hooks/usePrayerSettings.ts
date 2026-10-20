import { useEffect, useState } from "react";
import { loadSalah } from "../utils/salah.ts";

export function usePrayerSettings() {
  const [settings,setSettings]=useState(()=>loadSalah().settings);
  useEffect(()=>{
    const refresh=()=>setSettings(previous=>{const next=loadSalah().settings;return JSON.stringify(previous)===JSON.stringify(next)?previous:next;});
    globalThis.window?.addEventListener?.("storage",refresh);globalThis.window?.addEventListener?.("jeqqi-salah",refresh);
    return()=>{globalThis.window?.removeEventListener?.("storage",refresh);globalThis.window?.removeEventListener?.("jeqqi-salah",refresh);};
  },[]);
  return settings;
}
