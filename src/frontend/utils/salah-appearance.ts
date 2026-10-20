import type {AppearanceMode,TimerState} from "../../shared/types.ts";
import {DEFAULT_STORE,type ProductivityStore} from "./productivity.ts";
import {assertLocal,readProductivityData} from "./local-records.ts";
import {persistAccounting} from "./accounting-persistence.ts";

export function currentSalahAppearance():AppearanceMode {
 const appearance=readProductivityData().appearance??DEFAULT_STORE.appearance;
 assertLocal(appearance==="light"||appearance==="dark"||appearance==="system");
 return appearance;
}
// Appearance is a current preference; the frozen accounting snapshot owns only session/accounting restoration.
export const persistSalahAccounting=(store:ProductivityStore,state:TimerState)=>persistAccounting({...store,appearance:currentSalahAppearance()},state);
