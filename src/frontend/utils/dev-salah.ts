import { devWalletBuild } from "./accounting-storage.ts";
import { persistAccounting } from "./accounting-persistence.ts";
import { cancelPendingStateSave } from "./state-persistence.ts";
import { assertLocal } from "./local-records.ts";
import { loadSalah,resumeSalah,saveSalah } from "./salah.ts";

export const DEV_SALAH_RESET="jeqqi-dev-salah-reset";
export function resetDevSalahState(requireAccess:()=>void):void {
  assertLocal(devWalletBuild());requireAccess();
  const state=loadSalah(),lock=state.active;
  if(lock!==null){
    const resumed=resumeSalah(lock,Date.now());
    // Remove only the unfinished Dev occurrence; an unpaired start would exclude future analytics indefinitely.
    const store={...resumed.store,timelineEvents:resumed.store.timelineEvents.filter(event=>!(event.type==="salah_started"&&event.metadata?.occurrenceKey===lock.occurrence.key))};
    cancelPendingStateSave();persistAccounting(store,resumed.timer);saveSalah({...state,active:null});
  }
  globalThis.window?.dispatchEvent?.(new Event(DEV_SALAH_RESET));
}
