import {nativeSalahDev} from "../utils/salah-native.ts";
import "./dev-salah.css";

export function DevSalahNativeControls({onError}:{onError:()=>void}) {
 // TODO: human review of specification-provided isolated Dev control labels.
 return <div className="dev-salah-native-controls">
  <button type="button" onClick={()=>void nativeSalahDev("close").catch(onError)}>Attempt window closing</button>
  <button type="button" onClick={()=>void nativeSalahDev("quit").catch(onError)}>Application Quit</button>
  <button type="button" onClick={()=>void nativeSalahDev("tray-exit").catch(onError)}>Tray Exit</button>
  <button type="button" onClick={()=>void nativeSalahDev("minimum").catch(onError)}>Simulate minimum elapsed</button>
  <button type="button" onClick={()=>void nativeSalahDev("reset").catch(onError)}>Reset Dev Salah State</button>
 </div>;
}
