import {useEffect} from "react";
import {applyAppearance} from "../utils/appearance.ts";
import {currentSalahAppearance} from "../utils/salah-appearance.ts";

export function useSalahAppearance():void {
 useEffect(()=>{
  const apply=()=>applyAppearance(currentSalahAppearance());
  const preference=window.matchMedia?.("(prefers-color-scheme: dark)");
  apply();preference?.addEventListener?.("change",apply);
  window.addEventListener?.("storage",apply);window.addEventListener?.("focus",apply);
  return()=>{preference?.removeEventListener?.("change",apply);window.removeEventListener?.("storage",apply);window.removeEventListener?.("focus",apply);};
 },[]);
}
