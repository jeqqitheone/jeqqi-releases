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
  return <div className="mt-3"><label className="settings-form-row text-sm"><span>Break Debt Grace Period</span>
    <span className="settings-field"><input type="number" aria-label="Break Debt Grace Period" min="0" step="1" value={seconds} disabled={!loaded}
      onChange={event => { void change(event.target.value); }} /> seconds</span></label>
    <p className="text-xs text-gray-500">0 seconds = immediate debt</p>
    {error !== null && <p role="alert">{error}</p>}
  </div>;
}
