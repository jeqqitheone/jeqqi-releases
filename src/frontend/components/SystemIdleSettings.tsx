/** @jsxImportSource react */
import { useEffect, useState } from "react";
import { DEFAULT_IDLE_SETTINGS, desktopIdleAvailable, IDLE_THRESHOLDS, loadIdleSettings, saveIdleSettings, type IdleSettings } from "../utils/system-idle.ts";

export function SystemIdleSettings({ available = desktopIdleAvailable() }: { available?: boolean }) {
  const [settings, setSettings] = useState<IdleSettings>(DEFAULT_IDLE_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void loadIdleSettings().then(value => { setSettings(value); setLoaded(true); }).catch(failure => setError(String(failure))); }, []);
  const change = async (next: IdleSettings) => {
    setSaving(true);
    try { await saveIdleSettings(next); setSettings(next); setError(null); }
    catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
    finally { setSaving(false); }
  };
  // TODO: human review of specification-provided setting copy and Latin explanatory copy.
  return <section className="bg-white rounded-lg border border-gray-200 p-6">
    <h2 className="text-lg font-semibold mb-3">Auto Off Duty on system idle</h2>
    <label className="flex items-center gap-2"><input type="checkbox" checked={settings.enabled} disabled={!available || !loaded || saving}
      onChange={event => { void change({ ...settings, enabled: event.target.checked }); }} />{settings.enabled ? "ON" : "OFF"}</label>
    <label className="block mt-3 text-sm">Limen inertiae <select className="ml-2" value={settings.minutes} disabled={!available || !loaded || saving || !settings.enabled}
      onChange={event => { void change({ ...settings, minutes: Number(event.target.value) }); }}>{IDLE_THRESHOLDS.map(minutes => <option key={minutes} value={minutes}>{minutes} minutes</option>)}</select></label>
    <p className="text-xs text-gray-500 mt-3">Windows actiones claviaturae et muris in omnibus applicationibus huius sessionis observat. Work ad ultimam actionem clauditur; Break et Away non mutantur.</p>
    {!available && <p className="text-xs text-gray-500 mt-1">In applicatione Windows tantum praesto est.</p>}
    {error !== null && <p role="alert" className="text-sm text-red-600">Praeferentia servari non potest: {error}</p>}
  </section>;
}
