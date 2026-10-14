import {devWalletBuild} from "./accounting-storage.ts";
import {assertLocal} from "./local-records.ts";
import {defaults,selectPreset,setDailyPalette,refreshDailyPalette,effectiveTheme,type Personalization} from "./personalization.ts";
export function dailyPaletteScenario(requireAccess:()=>void,state?:Personalization,nextDay=false) {
  assertLocal(devWalletBuild());requireAccess();
  const current=state?setDailyPalette(state,true,+new Date(`${state.dailyPalette!.date}T12:00`)):setDailyPalette(selectPreset(defaults(),"Forest"),true,Date.now());
  const at=+new Date(`${current.dailyPalette!.date}T12:00`),next=new Date(at);next.setDate(next.getDate()+Number(nextDay));
  const result=refreshDailyPalette(current,+next);
  const reloaded=refreshDailyPalette(JSON.parse(JSON.stringify(result)),+next);
  assertLocal(JSON.stringify(result)===JSON.stringify(reloaded));
  assertLocal(JSON.stringify(effectiveTheme(setDailyPalette(result,false,+next)))===JSON.stringify(result.theme));
  return result;
}
export function restoreDailyPaletteScenario(requireAccess:()=>void,state:Personalization) {
  assertLocal(devWalletBuild());requireAccess();
  return setDailyPalette(state,false,+new Date(`${state.dailyPalette!.date}T12:00`));
}
