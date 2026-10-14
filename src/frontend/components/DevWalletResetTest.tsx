import { useState } from "react";
import "./dev-wallet-reset.css";
import { simulateWalletReset, simulateCarryover, CARRYOVER_SCENARIOS } from "../utils/dev-wallet-reset.ts";
import { RESET_PRESETS, type ResetPreset } from "../utils/wallet-reset.ts";
export function DevWalletResetTest({requireAccess}:{requireAccess:()=>void}) {
  const [balance,setBalance]=useState(30),[result,setResult]=useState<ReturnType<typeof simulateWalletReset>|null>(null);
  const [carryover,setCarryover]=useState<ReturnType<typeof simulateCarryover>|null>(null);
  const simulate=(preset:ResetPreset,missed=false)=>setResult(simulateWalletReset(requireAccess,preset,balance,missed));
  // TODO: human review of specification-provided synthetic qualification labels.
  return <section className="dev-wallet-reset-test"><h3>Break Wallet Auto-Reset Test</h3>
    <span>Set synthetic wallet:</span><div className="dev-feature-actions">{[30,0,-30].map(value=><button type="button" key={value} aria-pressed={balance===value} onClick={()=>{requireAccess();setBalance(value);setResult(null);}}>{value>0?"+":""}{value}m</button>)}</div>
    <div className="dev-feature-actions">{(["daily","weekly","biweekly","monthly","custom"] as const).map(preset=><button type="button" key={preset} onClick={()=>simulate(preset)}>{RESET_PRESETS[preset]} reset boundary</button>)}<button type="button" onClick={()=>simulate("daily",true)}>Restart after missed reset</button></div>
    <h4>Carryover Bonus</h4><div className="dev-feature-actions">{CARRYOVER_SCENARIOS.map(scenario=><button type="button" key={scenario} onClick={()=>setCarryover(simulateCarryover(requireAccess,scenario))}>{scenario}</button>)}</div>
    {carryover&&<dl className="dev-feature-breakdown">{[["Before",carryover.before],["Carryover",carryover.carried],["Expired",carryover.expired],["After",carryover.after]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}m</dd></div>)}<div><dt>Mode</dt><dd>{carryover.state.mode}</dd></div></dl>}
    {result&&<dl className="dev-feature-breakdown">{[["Before",`${result.before}m`],["Scheduled reset",new Date(result.boundary!).toLocaleString("en-US",{hour12:true})],["After",`${result.after}m`],["History event generated/not generated",String(result.eventGenerated)],["Next reset",new Date(result.next!).toLocaleString("en-US",{hour12:true})]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
  </section>;
}
