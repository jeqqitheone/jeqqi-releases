import {SETTINGS_ANCESTRY} from "../utils/settings-ancestry.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import { useEffect, useState } from "react";
import { graceSeconds, loadGraceSeconds, saveGraceSeconds } from "../utils/break-grace.ts";

export function BreakGraceSettings() {
  const [seconds, setSeconds] = useState(60);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void loadGraceSeconds().then(value => { setSeconds(value); setLoaded(true); }).catch(failure => setError(String(failure))); }, []);
  const change = async (raw: string) => {
    try { const value = graceSeconds({ break_debt_grace_seconds: raw }); await saveGraceSeconds(value); setSeconds(value); setError(null); }
    catch (failure) { setError(String(failure)); }
  };
  // TODO: human review of specification-provided grace-period label and existing setting units.
  return <div data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.timer:undefined} className="mt-3" data-layout-id={layoutEditingBuild ? "break-grace-set-div-eba538" : undefined}><label className="settings-form-row text-sm" data-layout-id={layoutEditingBuild ? "break-grace-set-settings-form-ro-45762f" : undefined}><span data-layout-id={layoutEditingBuild ? "break-grace-set-break-debt-grace-309a86" : undefined}>Break Debt Grace Period</span>
    <span className="settings-field" data-layout-id={layoutEditingBuild ? "break-grace-set-settings-field-80d4f2" : undefined}><input type="number" aria-label="Break Debt Grace Period" min="0" step="1" value={seconds} disabled={!loaded}
      onChange={event => { void change(event.target.value); }}  data-layout-id={layoutEditingBuild ? "break-grace-set-break-debt-grace-f4d710" : undefined}/> seconds</span></label>
    <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "break-grace-set-0-seconds-immedi-a419a4" : undefined}>0 seconds = immediate debt</p>
    {error !== null && <p role="alert" data-layout-id={layoutEditingBuild ? "break-grace-set-p-5657b7" : undefined}>{error}</p>}
  </div>;
}
