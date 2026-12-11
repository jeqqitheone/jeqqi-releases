import {SETTINGS_ANCESTRY} from "../utils/settings-ancestry.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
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
  return <section data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.timer:undefined} className="bg-white rounded-lg border border-gray-200 p-6" data-layout-id={layoutEditingBuild ? "system-idle-set-p-6-de19cd" : undefined}>
    <h2 className="text-lg font-semibold mb-3" data-layout-id={layoutEditingBuild ? "system-idle-set-auto-off-duty-on-6f9101" : undefined}>Auto Off Duty on system idle</h2>
    <label className="flex items-center gap-2" data-layout-id={layoutEditingBuild ? "system-idle-set-label-2f6a6f" : undefined}><input type="checkbox" checked={settings.enabled} disabled={!available || !loaded || saving}
      onChange={event => { void change({ ...settings, enabled: event.target.checked }); }}  data-layout-id={layoutEditingBuild ? "system-idle-set-input-e25ecf" : undefined}/>{settings.enabled ? "ON" : "OFF"}</label>
    <label className="block mt-3 text-sm" data-layout-id={layoutEditingBuild ? "system-idle-set-idle-threshold-b2d3af" : undefined}>Idle threshold <select className="ml-2" value={settings.minutes} disabled={!available || !loaded || saving || !settings.enabled}
      onChange={event => { void change({ ...settings, minutes: Number(event.target.value) }); }} data-layout-id={layoutEditingBuild ? "system-idle-set-ml-2-9fa3e0" : undefined}>{IDLE_THRESHOLDS.map(minutes => <option key={minutes} value={minutes}>{minutes} minutes</option>)}</select></label>
    <p className="text-xs text-gray-500 mt-3" data-layout-id={layoutEditingBuild ? "system-idle-set-windows-checks-k-099f5f" : undefined}>Windows checks keyboard and mouse activity across all applications in this session. Idle Work ends at the last input; Break and Away are unchanged.</p>
    {!available && <p className="text-xs text-gray-500 mt-1" data-layout-id={layoutEditingBuild ? "system-idle-set-available-only-i-34c44e" : undefined}>Available only in the Windows app.</p>}
    {error !== null && <p role="alert" className="text-sm text-red-600" data-layout-id={layoutEditingBuild ? "system-idle-set-could-not-load-o-d8d889" : undefined}>Could not load or save the setting: {error}</p>}
  </section>;
}
