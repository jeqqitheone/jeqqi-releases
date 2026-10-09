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
  return <Card className="settings-appearance"><CardHeader>Appearance</CardHeader><div className="flex flex-wrap gap-2">{(["light", "dark", "system"] as AppearanceMode[]).map((mode) => <button type="button" key={mode} onClick={() => setAppearance(mode)} className={`quick-adjust ${store.appearance === mode ? "quick-adjust-selected" : ""}`}>{mode[0].toUpperCase() + mode.slice(1)}</button>)}</div></Card>;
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
  return <div className="timer-focus-settings"><label className="block text-sm mt-5">Daily focus goal (minutes)<Input type="number" value={String(store.dailyGoalMinutes)} onChange={(value) => updateStore((previous) => ({ ...previous, dailyGoalMinutes: Math.max(0, Number(value)) }))} /></label><div className="mt-5"><div className="text-sm font-semibold mb-2">Focus checkpoints</div><div className="flex flex-wrap gap-2">{[15, 30, 45, 60, 90].map((minutes) => <label key={minutes} className="text-sm"><input type="checkbox" checked={store.checkpointMinutes.includes(minutes)} onChange={() => toggleCheckpoint(minutes)} /> {minutes}m</label>)}</div><div className="flex gap-2 mt-2"><Input type="number" value={customCheckpoint} onChange={setCustomCheckpoint} placeholder="Custom minutes" /><Button type="button" size="sm" onClick={addCustomCheckpoint}>Add</Button></div><p className="text-xs text-gray-500 mt-1">Informational only; checkpoints never change timer state.</p></div></div>;
}
