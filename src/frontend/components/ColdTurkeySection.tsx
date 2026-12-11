import {ProtectionAccess} from "./ProtectionAccess.tsx";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {useEffect,useState} from "react";
import {devWalletBuild} from "../utils/accounting-storage.ts";
import {disconnected,loadProtectionSettings,protectionDefaults,readProtection,saveProtectionSettings,type ProtectionReply} from "../utils/work-protection.ts";
import {validBlockName} from "../utils/cold-turkey-policy.ts";
import {coldTurkeyInfo,type ColdTurkeyInfo} from "../utils/cold-turkey-adapter.ts";
import {InfoHelp} from "./WalletResetHelp.tsx";

export function ColdTurkeySection() {
  const [settings,setSettings]=useState(protectionDefaults),[reply,setReply]=useState<ProtectionReply>(disconnected),[error,setError]=useState<string|null>(null),[loaded,setLoaded]=useState(false);
  const [vendor,setVendor]=useState<ColdTurkeyInfo|null>(null);
  useEffect(()=>{
    let disposed=false,busy=false;
    void loadProtectionSettings().then(value=>{!disposed&&setSettings(value);!disposed&&setLoaded(true);}).catch(e=>!disposed&&setError(String(e)));
    void coldTurkeyInfo().then(value=>!disposed&&setVendor(value)).catch(e=>!disposed&&setError(String(e)));
    const poll=async()=>{
      if(busy)return;busy=true;
      try{
        const status=devWalletBuild()?await readProtection():disconnected;
        !disposed&&setReply(status);
      }catch(e){!disposed&&setError(String(e));}finally{busy=false;}
    };
    void poll();const timer=setInterval(()=>void poll(),2_000);return()=>{disposed=true;clearInterval(timer);};
  },[]);
  const connected=reply.available&&reply.state?.blockName===settings.blockName,enrolled=(reply.state?.sequence??0)>0;
  const save=async(next:typeof settings)=>{try{await saveProtectionSettings(next);setSettings(next);setError(null);}catch(e){setError(String(e));}};
  const enforcement=reply.state?.uncertain?"Unknown":reply.state?.applied===null||!connected||reply.state?.desired!==reply.state?.applied?"Pending":reply.state?.applied?"Blocked":"Unblocked";
  const detail:Record<string,string>={interface_open:"Pending: exit Cold Turkey from its tray when you have finished editing. Nothing will close automatically.",cli_unavailable:"Error: Cold Turkey CLI is unavailable.",privacy_review_required:"Error: process-command logging or its privacy review blocks password execution. No audit setting will be changed.",command_rejected:"Error: the protected credential was unavailable; no vendor command was dispatched.",external_outcome_unknown:"Error: the external outcome is unknown. Separate owner recovery is required."};
  return <section data-layout-id={layoutEditingBuild ? "coldturkeysection-section-67ba63ef" : undefined} id="cold-turkey" className="bg-white work-protection-settings">
    <h2 data-layout-id={layoutEditingBuild ? "coldturkeysection-h2-d41ef970" : undefined}>Cold Turkey Work Protection</h2>
    <p data-layout-id={layoutEditingBuild ? "coldturkeysection-p-15c52e40" : undefined}>Setup required. Live enforcement stays OFF until protected service setup, independent recovery verification and owner activation are complete.</p>
    <h3 data-layout-id={layoutEditingBuild ? "coldturkeysection-h3-3495e652" : undefined}>Connection</h3>
    <p data-layout-id={layoutEditingBuild ? "coldturkeysection-p-7d340b78" : undefined}>Cold Turkey: {vendor?.executable?'Detected; license and blocks unverified':vendor?.error??'Not detected or unavailable'}. Controller: {connected?(reply.mock?'mock connection':'protected service connection'):'setup required'}.</p>
    <label data-layout-id={layoutEditingBuild ? "coldturkeysection-label-29eccc6c" : undefined}><input data-layout-id={layoutEditingBuild ? "coldturkeysection-input-a02a6a6b" : undefined} type="checkbox" aria-label="Cold Turkey Work Protection" checked={settings.enabled} disabled={!loaded||!devWalletBuild()||enrolled||!validBlockName(settings.blockName)} onChange={e=>void save({...settings,enabled:e.target.checked})}/> Cold Turkey Work Protection
      <InfoHelp layoutId={layoutEditingBuild ? "coldturkeysection-span-9f632f22" : undefined} text="Initial configuration only. This switch sends observations to the mock controller or an administrator-enrolled service. Service installation and live activation are separate. After enrollment, ordinary controls cannot release protection." label="About Work Protection setup" />
    </label>
    <label data-layout-id={layoutEditingBuild ? "coldturkeysection-label-6f3261eb" : undefined}>Protected block <input data-layout-id={layoutEditingBuild ? "coldturkeysection-input-5e2be9c7" : undefined} aria-label="Protected block" value={settings.blockName} disabled={!loaded||settings.enabled||enrolled||!devWalletBuild()} maxLength={120} onChange={e=>setSettings({...settings,blockName:e.target.value})} onBlur={()=>void save(settings)}/></label>
    <ProtectionAccess settings={settings} reply={reply} disabled={!loaded||!devWalletBuild()||settings.enabled||enrolled} save={save}/>
    <details data-layout-id={layoutEditingBuild ? "coldturkeysection-details-4c35dd74" : undefined}><summary data-layout-id={layoutEditingBuild ? "coldturkeysection-summary-214e2141" : undefined}>Advanced protection diagnostics</summary>
    <dl data-layout-id={layoutEditingBuild ? "coldturkeysection-dl-8c6e697d" : undefined}>
      <dt data-layout-id={layoutEditingBuild ? "coldturkeysection-dt-1e2d9413" : undefined}>Controller status</dt><dd data-layout-id={layoutEditingBuild ? "coldturkeysection-dd-fbfe8f11" : undefined}>{connected?(reply.mock?"Connected · mock only":"Connected · protected service"):reply.error?"Disconnected":"Setup required"}</dd>
      <dt data-layout-id={layoutEditingBuild ? "coldturkeysection-dt-3d2a7498" : undefined}>Current enforcement</dt><dd data-layout-id={layoutEditingBuild ? "coldturkeysection-dd-f3b5db5d" : undefined}>{enforcement} · {reply.mock?"simulated receipt":"process receipt"}; actual Cold Turkey state unverified</dd>
      <dt data-layout-id={layoutEditingBuild ? "coldturkeysection-dt-d3838957" : undefined}>Next state</dt><dd data-layout-id={layoutEditingBuild ? "coldturkeysection-dd-12520a79" : undefined}>Work, Pause, Away and Salah: blocked. Release requires an authorized Break, configured Off Duty policy or eligible activity.</dd>
    </dl>
    <p data-layout-id={layoutEditingBuild ? "coldturkeysection-p-4a2001b1" : undefined}>Cold Turkey must be exited from its tray for CLI commands. An open interface defers transitions; it is never closed automatically. Command results never change accounting.</p>
    <p data-layout-id={layoutEditingBuild ? "coldturkeysection-p-491358e5" : undefined}>Emergency recovery is separate from Settings and requires deliberate administrator authorization and a delay. It targets only the designated managed blocks.
      <InfoHelp layoutId={layoutEditingBuild ? "coldturkeysection-span-b626e1be" : undefined} text="A separate recovery administrator and service identity protect credentials. Settings never displays the password. Windows administrators ultimately control the computer." label="About Work Protection recovery" />
    </p>
    <p data-layout-id={layoutEditingBuild ? "coldturkeysection-p-1724e629" : undefined} role="status">{error??reply.error??detail[reply.state?.code??""]??"Live activation requires separately verified recovery and owner approval."}</p>
    </details>
  </section>;
}
