import {SETTINGS_ANCESTRY} from "../utils/settings-ancestry.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import { useEffect, useState } from "react";
import type { AppearanceMode } from "../../shared/types.ts";
import { loadProductivity, saveProductivity, type ProductivityStore } from "../utils/productivity.ts";
import { Card, CardHeader } from "./Card.tsx";
import { Button } from "./Button.tsx";
import { Input } from "./ui/index.ts";
import { defaults, loadPersonalization, savePersonalization } from "../utils/personalization.ts";
import { applyAppearance } from "../utils/appearance.ts";

function useProductivitySettings() {
  const [store, setStore] = useState(loadProductivity);
  useEffect(() => { applyAppearance(store.appearance); }, [store.appearance]);
  const updateStore = (update: (store: ProductivityStore) => ProductivityStore) => {
    const next = update(loadProductivity());
    saveProductivity(next);
    setStore(next);
  };
  return { store, updateStore };
}

export function AppearanceSettings() {
  const { store, updateStore } = useProductivitySettings();
  const setAppearance = (appearance: AppearanceMode) => {
    const personal = loadPersonalization(); savePersonalization({ ...personal, theme: defaults().theme });
    updateStore((previous) => ({ ...previous, appearance }));
  };
  return <Card className="settings-appearance" layoutId={layoutEditingBuild ? "appearance-sett-settings-appeara-fa3afd" : undefined}><CardHeader layoutId={layoutEditingBuild ? "appearance-sett-appearance-8b66ae" : undefined}>Appearance</CardHeader><div className="flex flex-wrap gap-2" data-layout-id={layoutEditingBuild ? "appearance-sett-flex-wrap-0c7eb1" : undefined}>{(["light", "dark", "system"] as AppearanceMode[]).map((mode) => <button type="button" key={mode} onClick={() => setAppearance(mode)} className={`quick-adjust ${store.appearance === mode ? "quick-adjust-selected" : ""}`} data-layout-context={layoutEditingBuild ? mode : undefined} data-layout-id={layoutEditingBuild ? "appearance-sett-button-6d146d" : undefined}>{mode[0].toUpperCase() + mode.slice(1)}</button>)}</div></Card>;
}

export function TimerFocusSettings() {
  const { store, updateStore } = useProductivitySettings();
  const [customCheckpoint, setCustomCheckpoint] = useState("");
  const toggleCheckpoint = (minutes: number) => updateStore((previous) => ({ ...previous, checkpointMinutes: previous.checkpointMinutes.includes(minutes) ? previous.checkpointMinutes.filter((value) => value !== minutes) : [...previous.checkpointMinutes, minutes].sort((a, b) => a - b) }));
  const addCustomCheckpoint = () => {
    const minutes = Number(customCheckpoint);
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    updateStore((previous) => ({ ...previous, checkpointMinutes: Array.from(new Set([...previous.checkpointMinutes, minutes])).sort((a, b) => a - b) }));
    setCustomCheckpoint("");
  };
  return <div data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.timer:undefined} className="timer-focus-settings" data-layout-id={layoutEditingBuild ? "timer-focus-set-timer-focus-sett-fed441" : undefined}><label className="block text-sm mt-5" data-layout-id={layoutEditingBuild ? "timer-focus-set-daily-focus-goal-5b3f3f" : undefined}>Daily focus goal (minutes)<Input type="number" value={String(store.dailyGoalMinutes)} onChange={(value) => updateStore((previous) => ({ ...previous, dailyGoalMinutes: Math.max(0, Number(value)) }))}  layoutId={layoutEditingBuild ? "timer-focus-set-input-bb4050" : undefined}/></label><div className="mt-5" data-layout-id={layoutEditingBuild ? "timer-focus-set-div-b640e3" : undefined}><div className="text-sm font-semibold mb-2" data-layout-id={layoutEditingBuild ? "timer-focus-set-focus-checkpoint-99372b" : undefined}>Focus checkpoints</div><div className="flex flex-wrap gap-2" data-layout-id={layoutEditingBuild ? "timer-focus-set-flex-wrap-8c62df" : undefined}>{[15, 30, 45, 60, 90].map((minutes) => <label key={minutes} className="text-sm" data-layout-context={layoutEditingBuild ? minutes : undefined} data-layout-id={layoutEditingBuild ? "timer-focus-set-m-d98ff0" : undefined}><input type="checkbox" checked={store.checkpointMinutes.includes(minutes)} onChange={() => toggleCheckpoint(minutes)}  data-layout-id={layoutEditingBuild ? "timer-focus-set-input-a6e422" : undefined}/> {minutes}m</label>)}</div><div className="flex gap-2 mt-2" data-layout-id={layoutEditingBuild ? "timer-focus-set-div-611547" : undefined}><Input type="number" value={customCheckpoint} onChange={setCustomCheckpoint} placeholder="Custom minutes"  layoutId={layoutEditingBuild ? "timer-focus-set-input-859feb" : undefined}/><Button type="button" size="sm" onClick={addCustomCheckpoint} layoutId={layoutEditingBuild ? "timer-focus-set-add-c08e67" : undefined}>Add</Button></div><p className="text-xs text-gray-500 mt-1" data-layout-id={layoutEditingBuild ? "timer-focus-set-informational-on-eb6856" : undefined}>Informational only; checkpoints never change timer state.</p></div></div>;
}
