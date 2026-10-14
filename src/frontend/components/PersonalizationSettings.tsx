import {DailyPaletteSettings} from "./DailyPaletteSettings.tsx";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Card, CardHeader } from "./Card.tsx";
import { AppearanceSettings } from "./ProductivitySettings.tsx";
import { NotificationLane } from "./Notification.tsx";
import { TaskCelebration, useTaskCelebration } from "./TaskCelebration.tsx";
import { usePersonalization, usePersonalizationAppearance } from "../hooks/usePersonalization.ts";
import { assetReferences, COLOR_KEYS, defaults, EVENT_LABELS, loadPersonalization, PRESETS, savePersonalization, selectPreset, setColor, SOUND_EVENTS, themeVariables, TOAST_EVENTS, type MediaChoice, type Personalization, type SoundEvent, type ToastEvent } from "../utils/personalization.ts";
import { assetRepository, importAsset, manageAssets, pruneAssets } from "../utils/personalization-assets.ts";
import { stopSoundPreview, testSound } from "../utils/presentation-events.ts";
import { DEFAULT_STORE, loadProductivity, saveProductivity } from "../utils/productivity.ts";
import { applyAppearance } from "../utils/appearance.ts";

function MediaPicker({ label, kind, choice, change }: { label: string; kind: "audio" | "image"; choice: MediaChoice; change: (choice: MediaChoice) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let disposed = false;
    setMissing(false);
    choice.mode === "custom" && void assetRepository.has(choice.asset.id).then(exists => !disposed && setMissing(!exists)).catch(() => !disposed && setMissing(true));
    return () => { disposed = true; };
  }, [choice]);
  const upload = async (file: File) => {
    setBusy(true); setError("");
    try { await manageAssets(async () => { const asset = await importAsset(file, kind); change({ mode: "custom", asset }); await pruneAssets(assetReferences(loadPersonalization())); }); }
    catch { setError("Unavailable"); }
    finally { setBusy(false); }
  };
  const update = (value: MediaChoice) => { setBusy(true); void manageAssets(async () => { change(value); await pruneAssets(assetReferences(loadPersonalization())); }).catch(() => setError("Unavailable")).finally(() => setBusy(false)); };
  // TODO: human review of specification-provided local picker labels and reused Unavailable status.
  return <div className="media-picker"><label>{label}<select aria-label={label} value={choice.mode} disabled={busy} onChange={event => event.currentTarget.value === "custom" ? input.current?.click() : update({ mode: event.currentTarget.value as "default" | "none" })}><option value="default">Default</option><option value="none">None</option><option value="custom">Custom {kind === "audio" ? "audio" : "image/GIF"}</option></select></label>
    <input ref={input} type="file" aria-label={`${label} local file`} accept={kind === "audio" ? ".wav,.mp3" : ".gif,.png,.jpg,.jpeg,.webp"} disabled={busy} onChange={event => { const file = event.currentTarget.files?.[0]; file && void upload(file); event.currentTarget.value = ""; }} />
    {choice.mode === "custom" && <><span className="asset-name">{choice.asset.name} · {Math.ceil(choice.asset.size / 1024)} KB {missing && "· Unavailable"}</span><button type="button" disabled={busy} onClick={() => input.current?.click()}>Replace</button><button type="button" disabled={busy} onClick={() => update({ mode: "none" })}>Remove</button></>}
    <button type="button" disabled={busy} onClick={() => update({ mode: "default" })}>Restore Default</button>{error && <span role="alert">{error}</span>}
  </div>;
}

export function PersonalizationSettings() {
  usePersonalizationAppearance();
  useEffect(() => stopSoundPreview, []);
  const state = usePersonalization(), toast = useTaskCelebration(false);
  const [error, setError] = useState("");
  const update = (change: (state: Personalization) => Personalization) => savePersonalization(change(loadPersonalization()));
  const sound = (event: SoundEvent, choice: MediaChoice) => update(s => ({ ...s, sounds: { ...s.sounds, [event]: choice } }));
  const visual = (event: ToastEvent, choice: MediaChoice) => update(s => ({ ...s, toasts: { ...s.toasts, [event]: { ...s.toasts[event], visual: choice } } }));
  const previewSound = (event: SoundEvent) => { setError(""); void testSound(event).catch(() => setError("Unavailable")); };
  const restoreAppearance = () => {
    saveProductivity({ ...loadProductivity(), appearance: DEFAULT_STORE.appearance });
    applyAppearance(DEFAULT_STORE.appearance);
    update(s => ({ ...s, theme: defaults().theme, dailyPalette: undefined, panelStyle: "Rounded", timerSize: "Standard", motion: "Full" }));
  };
  const restoreMedia = () => { void manageAssets(async () => { update(s => ({ ...s, sounds: defaults().sounds, toasts: defaults().toasts })); await pruneAssets([]); }).catch(() => setError("Unavailable")); };
  const preview = (event: ToastEvent) => { toast.close(); toast.show(event === "allTasksComplete" ? "1 task · 4s focused" : "", `preview:${event}:${Date.now()}`, event); };
  // TODO: human review of specification-provided personalization labels; preview copy is the supplied example.
  return <Card className="settings-personalization"><CardHeader>Appearance &amp; Personalization</CardHeader>
    <details open><summary>Appearance</summary>
      <AppearanceSettings key={loadProductivity().appearance} />
      <DailyPaletteSettings state={state}/>
      <label>Theme<select aria-label="Theme preset" value={state.theme.preset} onChange={e => update(s => selectPreset(s, e.currentTarget.value))}>{Object.keys(PRESETS).map(name => <option key={name}>{name}</option>)}<option disabled>Custom</option></select></label>
      <div className="color-pickers">{COLOR_KEYS.map(key => <label key={key}>{key[0].toUpperCase() + key.slice(1)}<input type="color" aria-label={`${key} color`} value={state.theme.colors[key]} onChange={e => update(s => setColor(s, key, e.currentTarget.value))} /></label>)}</div>
      <button type="button" onClick={() => update(s => selectPreset(s, "JEQQI Default"))}>Restore JEQQI Default</button>
      <label>Panel style<select aria-label="Panel style" value={state.panelStyle} onChange={e => update(s => ({ ...s, panelStyle: e.currentTarget.value as Personalization["panelStyle"] }))}>{["Rounded", "Moderate", "Square"].map(v => <option key={v}>{v}</option>)}</select></label>
      <label>Timer size<select aria-label="Timer size" value={state.timerSize} onChange={e => update(s => ({ ...s, timerSize: e.currentTarget.value as Personalization["timerSize"] }))}>{["Compact", "Standard", "Large"].map(v => <option key={v}>{v}</option>)}</select></label>
      <div className="theme-preview" style={themeVariables(state.theme.colors) as CSSProperties} aria-label="Theme preview"><div><strong>J.E.Q.Q.I.</strong><p>Normal text</p><button type="button">Accent</button><span data-tone="success">Success</span><span data-tone="warning">Warning</span><span data-tone="danger">Danger</span></div></div>
      <button type="button" onClick={restoreAppearance}>Restore appearance defaults</button>
    </details>
    <details><summary>Sounds</summary><p className="text-xs">WAV / MP3 · 12 MB</p>{SOUND_EVENTS.map(event => <section className="personalization-event" key={event}><h4>{EVENT_LABELS[event]}</h4><MediaPicker label={`${EVENT_LABELS[event]} audio`} kind="audio" choice={state.sounds[event]} change={choice => sound(event, choice)} /><button type="button" onClick={() => previewSound(event)}>Test Sound</button></section>)}</details>
    <details><summary>Toasts &amp; Celebrations</summary><p className="text-xs">GIF / PNG / JPG / JPEG / WebP · 8 MB</p>{TOAST_EVENTS.map(event => <section className="personalization-event" key={event}><h4>{EVENT_LABELS[event]}</h4><MediaPicker label={`${EVENT_LABELS[event]} visual`} kind="image" choice={state.toasts[event].visual} change={choice => visual(event, choice)} /><MediaPicker label={`${EVENT_LABELS[event]} audio`} kind="audio" choice={state.sounds[event]} change={choice => sound(event, choice)} />
      <label>Text<select aria-label={`${EVENT_LABELS[event]} text`} value={state.toasts[event].text.mode} onChange={e => update(s => ({ ...s, toasts: { ...s.toasts, [event]: { ...s.toasts[event], text: { ...s.toasts[event].text, mode: e.currentTarget.value as "default" | "custom" } } } }))}><option value="default">Default</option><option value="custom">Custom text</option></select></label>
      <textarea aria-label={`${EVENT_LABELS[event]} custom text`} maxLength={500} disabled={state.toasts[event].text.mode !== "custom"} value={state.toasts[event].text.value} onChange={e => update(s => ({ ...s, toasts: { ...s.toasts, [event]: { ...s.toasts[event], text: { mode: "custom", value: e.currentTarget.value } } } }))} />
      <button type="button" onClick={() => preview(event)}>Preview Toast</button><button type="button" onClick={() => { void manageAssets(async () => { sound(event, { mode: "default" }); update(s => ({ ...s, toasts: { ...s.toasts, [event]: defaults().toasts[event] } })); await pruneAssets(assetReferences(loadPersonalization())); }).catch(() => setError("Unavailable")); }}>Restore Default</button>
    </section>)}</details>
    <details><summary>Motion</summary><label>Motion<select aria-label="Motion" value={state.motion} onChange={e => update(s => ({ ...s, motion: e.currentTarget.value as Personalization["motion"] }))}>{["Full", "Reduced", "Off"].map(v => <option key={v}>{v}</option>)}</select></label></details>
    <button type="button" onClick={restoreMedia}>Restore sound/toast defaults</button>
    <p className="text-xs">Backup / Restore: configuration only · Custom assets: Replace</p>
    {error && <p role="alert">{error}</p>}
    <NotificationLane>{toast.event && <TaskCelebration summary={toast.event.summary} presentation={toast.event} onClose={toast.close} />}</NotificationLane>
  </Card>;
}
