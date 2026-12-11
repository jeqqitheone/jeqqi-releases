import {upgradeAchievementSelection} from '../utils/achievement-cosmetics.ts';
import {CosmeticControls,CosmeticRequirement} from './CosmeticControls.tsx';
import {themeFeature,cosmeticAccess,currentCosmeticUnlocks,cosmeticDefaults} from '../utils/cosmetics.ts';
import {noteAchievementAction} from '../utils/achievement-actions.ts';
import {SETTINGS_ANCESTRY} from "../utils/settings-ancestry.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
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
import { SettingSaved } from "./SettingSaved.tsx";

function MediaPicker({ label, kind, choice, change,customAllowed=true }: { label: string; kind: "audio" | "image"; choice: MediaChoice; customAllowed?: boolean; change: (choice: MediaChoice) => void }) {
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
  return <div className="media-picker" data-layout-context={layoutEditingBuild ? label : undefined} data-layout-id={layoutEditingBuild ? "media-picker-media-picker-190541" : undefined}><label data-layout-id={layoutEditingBuild ? "media-picker-label-99317c" : undefined}>{label}<select aria-label={label} value={choice.mode} disabled={busy} onChange={event => event.currentTarget.value === "custom" ? input.current?.click() : update({ mode: event.currentTarget.value as "default" | "none" })} data-layout-id={layoutEditingBuild ? "media-picker-select-905c86" : undefined}><option value="default">Default</option><option value="none">None</option><option value="custom" disabled={!customAllowed}>Custom {kind === "audio" ? "audio" : "image/GIF"}</option></select></label>
    <input ref={input} type="file" aria-label={`${label} local file`} accept={kind === "audio" ? ".wav,.mp3" : ".gif,.png,.jpg,.jpeg,.webp"} disabled={busy||!customAllowed} onChange={event => { const file = event.currentTarget.files?.[0]; file && void upload(file); event.currentTarget.value = ""; }}  data-layout-id={layoutEditingBuild ? "media-picker-input-5b5b27" : undefined}/>
    {choice.mode === "custom" && <><span className="asset-name" data-layout-id={layoutEditingBuild ? "media-picker-asset-name-2eea50" : undefined}>{choice.asset.name} · {Math.ceil(choice.asset.size / 1024)} KB {missing && "· Unavailable"}</span><button type="button" disabled={busy||!customAllowed} onClick={() => input.current?.click()} data-layout-id={layoutEditingBuild ? "media-picker-replace-d1c85d" : undefined}>Replace</button><button type="button" disabled={busy} onClick={() => update({ mode: "none" })} data-layout-id={layoutEditingBuild ? "media-picker-remove-e4f873" : undefined}>Remove</button></>}
    <button type="button" disabled={busy} onClick={() => update({ mode: "default" })} data-layout-id={layoutEditingBuild ? "media-picker-restore-default-99f024" : undefined}>Restore Default</button>{error && <span role="alert" data-layout-id={layoutEditingBuild ? "media-picker-span-68a6b8" : undefined}>{error}</span>}
  </div>;
}

export function PersonalizationSettings({showLayout=true}:{showLayout?:boolean}={}) {
  usePersonalizationAppearance();
  useEffect(() => stopSoundPreview, []);
  const state = usePersonalization(), toast = useTaskCelebration(false),unlocks=currentCosmeticUnlocks(),allow=(feature:Parameters<typeof cosmeticAccess>[2])=>cosmeticAccess(state,unlocks,feature);
  const [error, setError] = useState("");
  const update = (change: (state: Personalization) => Personalization) => {const before=loadPersonalization(),next=change(before);savePersonalization(next);if(JSON.stringify(before.theme)!==JSON.stringify(next.theme)){noteAchievementAction('theme',next.theme.preset);noteAchievementAction('theme-preview',next.theme.preset);next.theme.preset==='Custom'&&noteAchievementAction('custom-appearance');}};
  const sound = (event: SoundEvent, choice: MediaChoice) => update(s => ({ ...s, sounds: { ...s.sounds, [event]: choice } }));
  const visual = (event: ToastEvent, choice: MediaChoice) => update(s => ({ ...s, toasts: { ...s.toasts, [event]: { ...s.toasts[event], visual: choice } } }));
  const previewSound = (event: SoundEvent) => { setError(""); void testSound(event).catch(() => setError("Unavailable")); };
  const restoreAppearance = () => {
    const current=loadProductivity();
    saveProductivity({ ...current, appearance: DEFAULT_STORE.appearance,achievements:current.achievements&&{...current.achievements,selection:{...upgradeAchievementSelection(current.achievements.selection),accent:null,border:null}} });
    applyAppearance(DEFAULT_STORE.appearance);
    update(s => ({ ...s, theme: defaults().theme,cosmetics:cosmeticDefaults(), dailyPalette: undefined, panelStyle: "Rounded", timerSize: "Standard", motion: "Full" }));
  };
  const restoreMedia = () => { void manageAssets(async () => { update(s => ({ ...s, sounds: defaults().sounds, toasts: defaults().toasts })); await pruneAssets([]); }).catch(() => setError("Unavailable")); };
  const preview = (event: ToastEvent) => { toast.close(); toast.show(event === "allTasksComplete" ? "1 task · 4s focused" : "", `preview:${event}:${Date.now()}`, event); };
  // TODO: human review of specification-provided personalization labels; preview copy is the supplied example.
  return <Card className="settings-personalization" layoutId={layoutEditingBuild ? "personalization-settings-persona-51b2e1" : undefined}><CardHeader layoutId={layoutEditingBuild ? "personalization-appearance-amp-p-ed3578" : undefined}>Theme &amp; Effects</CardHeader>
    <SettingSaved value={state}/>
    <details open data-layout-id={layoutEditingBuild ? "personalization-details-eabd08" : undefined}><summary data-layout-id={layoutEditingBuild ? "personalization-appearance-eab49b" : undefined}>Theme &amp; Colors</summary>
      <AppearanceSettings key={loadProductivity().appearance} />
      <DailyPaletteSettings state={state}/><CosmeticRequirement state={state} feature="themes"/>
      <label data-layout-id={layoutEditingBuild ? "personalization-theme-fbed15" : undefined}>Theme<select aria-label="Theme preset" value={state.theme.preset} onChange={e => update(s => selectPreset(s, e.currentTarget.value))} data-layout-id={layoutEditingBuild ? "personalization-theme-preset-6819b3" : undefined}>{Object.keys(PRESETS).map(name => <option key={name} disabled={themeFeature(name)!==null&&!allow(themeFeature(name)!)}>{name}</option>)}<option disabled>Custom</option></select></label>
      <details data-layout-id={layoutEditingBuild ? "personalizationsettings-details-b0693a91" : undefined} className="custom-colors"><summary data-layout-id={layoutEditingBuild ? "personalizationsettings-summary-5f15ce10" : undefined}>Custom theme colors</summary><CosmeticRequirement state={state} feature="colors"/><fieldset data-layout-id={layoutEditingBuild ? "personalizationsettings-fieldset-7f6c1d45" : undefined} disabled={!allow("colors")} aria-label="Custom theme colors"><div className="color-pickers" data-layout-id={layoutEditingBuild ? "personalization-color-pickers-4f37b4" : undefined}>{COLOR_KEYS.map(key => <label key={key} data-layout-context={layoutEditingBuild ? key : undefined} data-layout-id={layoutEditingBuild ? "personalization-label-704b77" : undefined}>{key[0].toUpperCase() + key.slice(1)}<input type="color" aria-label={`${key} color`} value={state.theme.colors[key]} onChange={e => update(s => setColor(s, key, e.currentTarget.value))}  data-layout-id={layoutEditingBuild ? "personalization-input-062889" : undefined}/></label>)}</div></fieldset>
</details>
      <button type="button" onClick={() => update(s => selectPreset(s, "JEQQI Default"))} data-layout-id={layoutEditingBuild ? "personalization-restore-jeqqi-de-9db500" : undefined}>Restore JEQQI Default</button>
      <details data-layout-id={layoutEditingBuild ? "personalizationsettings-details-6f6cca63" : undefined} className="contrast-controls"><summary data-layout-id={layoutEditingBuild ? "personalizationsettings-summary-ddb862d2" : undefined}>Contrast and readability</summary>{(["background","panel"] as const).map(key=><label data-layout-id={layoutEditingBuild ? "personalizationsettings-label-3978cb47" : undefined} key={key}>{key}<input data-layout-id={layoutEditingBuild ? "personalizationsettings-input-255c4c22" : undefined} type="color" aria-label={key+" contrast color"} value={state.theme.colors[key]} onChange={e=>update(s=>({...s,theme:{...s.theme,enabled:true,colors:{...s.theme.colors,[key]:e.target.value}}}))}/></label>)}</details><CosmeticControls state={state} update={update}/>
      {showLayout&&<PersonalizationLayoutSettings/>}
      <div className="theme-preview" style={themeVariables(state.theme.colors) as CSSProperties} aria-label="Theme preview" data-layout-id={layoutEditingBuild ? "personalization-theme-preview-dea738" : undefined}><div data-layout-id={layoutEditingBuild ? "personalization-div-38d91f" : undefined}><strong data-layout-id={layoutEditingBuild ? "personalization-j-e-q-q-i-557c9b" : undefined}>J.E.Q.Q.I.</strong><p data-layout-id={layoutEditingBuild ? "personalization-normal-text-b16055" : undefined}>Normal text</p><button type="button" data-layout-id={layoutEditingBuild ? "personalization-accent-a1ff1e" : undefined}>Accent</button><span data-tone="success" data-layout-id={layoutEditingBuild ? "personalization-success-a79484" : undefined}>Success</span><span data-tone="warning" data-layout-id={layoutEditingBuild ? "personalization-warning-3ee76a" : undefined}>Warning</span><span data-tone="danger" data-layout-id={layoutEditingBuild ? "personalization-danger-505c07" : undefined}>Danger</span></div></div>
      <button type="button" onClick={restoreAppearance} data-layout-id={layoutEditingBuild ? "personalization-restore-appearan-8ba7d4" : undefined}>Restore appearance defaults</button>
    </details>
    <details data-layout-id={layoutEditingBuild ? "personalization-details-b28a8c" : undefined}><summary data-layout-id={layoutEditingBuild ? "personalization-sounds-46cdee" : undefined}>Sounds</summary><p className="text-xs" data-layout-id={layoutEditingBuild ? "personalization-wav-mp3-12-mb-9a8636" : undefined}><CosmeticRequirement state={state} feature="sounds"/>WAV / MP3 · 12 MB</p>{SOUND_EVENTS.map(event => <section className="personalization-event" key={event} data-layout-context={layoutEditingBuild ? event : undefined} data-layout-id={layoutEditingBuild ? "personalization-personalization-94094f" : undefined}><h4 data-layout-id={layoutEditingBuild ? "personalization-h4-314f93" : undefined}>{EVENT_LABELS[event]}</h4><MediaPicker label={`${EVENT_LABELS[event]} audio`} kind="audio" customAllowed={allow("sounds")} choice={state.sounds[event]} change={choice => sound(event, choice)} /><button type="button" onClick={() => previewSound(event)} data-layout-id={layoutEditingBuild ? "personalization-test-sound-436f83" : undefined}>Test Sound</button></section>)}</details>
    <details data-layout-id={layoutEditingBuild ? "personalization-details-900bd1" : undefined}><summary data-layout-id={layoutEditingBuild ? "personalization-toasts-amp-celeb-ff2550" : undefined}>Toasts &amp; Celebrations</summary><p className="text-xs" data-layout-id={layoutEditingBuild ? "personalization-gif-png-jpg-jpeg-4de622" : undefined}><CosmeticRequirement state={state} feature="toasts"/><CosmeticRequirement state={state} feature="celebrations"/>GIF / PNG / JPG / JPEG / WebP · 8 MB</p>{TOAST_EVENTS.map(event => <section className="personalization-event" key={event} data-layout-context={layoutEditingBuild ? event : undefined} data-layout-id={layoutEditingBuild ? "personalization-personalization-4b6f6e" : undefined}><h4 data-layout-id={layoutEditingBuild ? "personalization-h4-314f93" : undefined}>{EVENT_LABELS[event]}</h4><MediaPicker label={`${EVENT_LABELS[event]} visual`} kind="image" customAllowed={allow(event==="allTasksComplete"?"celebrations":"toasts")} choice={state.toasts[event].visual} change={choice => visual(event, choice)} /><MediaPicker label={`${EVENT_LABELS[event]} audio`} kind="audio" customAllowed={allow("sounds")} choice={state.sounds[event]} change={choice => sound(event, choice)} />
      <label data-layout-id={layoutEditingBuild ? "personalization-text-92923f" : undefined}>Text<select aria-label={`${EVENT_LABELS[event]} text`} value={state.toasts[event].text.mode} onChange={e => update(s => ({ ...s, toasts: { ...s.toasts, [event]: { ...s.toasts[event], text: { ...s.toasts[event].text, mode: e.currentTarget.value as "default" | "custom" } } } }))} data-layout-id={layoutEditingBuild ? "personalization-select-d946ac" : undefined}><option value="default">Default</option><option value="custom" disabled={!allow("toasts")}>Custom text</option></select></label>
      <textarea aria-label={`${EVENT_LABELS[event]} custom text`} maxLength={500} disabled={!allow("toasts")||state.toasts[event].text.mode !== "custom"} value={state.toasts[event].text.value} onChange={e => update(s => ({ ...s, toasts: { ...s.toasts, [event]: { ...s.toasts[event], text: { mode: "custom", value: e.currentTarget.value } } } }))}  data-layout-id={layoutEditingBuild ? "personalization-textarea-b32fb4" : undefined}/>
      <button type="button" onClick={() => preview(event)} data-layout-id={layoutEditingBuild ? "personalization-preview-toast-3e57bd" : undefined}>Preview Toast</button><button type="button" onClick={() => { void manageAssets(async () => { sound(event, { mode: "default" }); update(s => ({ ...s, toasts: { ...s.toasts, [event]: defaults().toasts[event] } })); await pruneAssets(assetReferences(loadPersonalization())); }).catch(() => setError("Unavailable")); }} data-layout-id={layoutEditingBuild ? "personalization-restore-default-4b2370" : undefined}>Restore Default</button>
    </section>)}</details>
    <details data-layout-id={layoutEditingBuild ? "personalization-details-00d7a6" : undefined}><summary data-layout-id={layoutEditingBuild ? "personalization-motion-e40b39" : undefined}>Motion</summary><label data-layout-id={layoutEditingBuild ? "personalization-motion-4346ec" : undefined}>Motion<select aria-label="Motion" value={state.motion} onChange={e => update(s => ({ ...s, motion: e.currentTarget.value as Personalization["motion"] }))} data-layout-id={layoutEditingBuild ? "personalization-motion-803d3c" : undefined}>{["Full", "Reduced", "Off"].map(v => <option key={v}>{v}</option>)}</select></label></details>
    <button type="button" onClick={restoreMedia} data-layout-id={layoutEditingBuild ? "personalization-restore-sound-to-6fc6e5" : undefined}>Restore sound/toast defaults</button>
    <p className="text-xs" data-layout-id={layoutEditingBuild ? "personalization-backup-restore-c-db3f75" : undefined}>Backups include settings only · Custom assets: Replace</p>
    {error && <p role="alert" data-layout-id={layoutEditingBuild ? "personalization-p-99bd2f" : undefined}>{error}</p>}
    <NotificationLane>{toast.event && <TaskCelebration summary={toast.event.summary} presentation={toast.event} onClose={toast.close} />}</NotificationLane>
  </Card>;
}

export function PersonalizationLayoutSettings() {
 const state=usePersonalization();
 const update=(change:(state:Personalization)=>Personalization)=>savePersonalization(change(loadPersonalization()));
 return <>      <label data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.appearance:undefined} data-layout-id={layoutEditingBuild ? "personalization-panel-style-c18afe" : undefined}>Panel style<select aria-label="Panel style" value={state.panelStyle} onChange={e => update(s => ({ ...s, panelStyle: e.currentTarget.value as Personalization["panelStyle"] }))} data-layout-id={layoutEditingBuild ? "personalization-panel-style-c7cf3d" : undefined}>{["Rounded", "Moderate", "Square"].map(v => <option key={v}>{v}</option>)}</select></label>
      <label data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.appearance:undefined} data-layout-id={layoutEditingBuild ? "personalization-timer-size-bd4f79" : undefined}>Timer size<select aria-label="Timer size" value={state.timerSize} onChange={e => update(s => ({ ...s, timerSize: e.currentTarget.value as Personalization["timerSize"] }))} data-layout-id={layoutEditingBuild ? "personalization-timer-size-031cd2" : undefined}>{["Compact", "Standard", "Large"].map(v => <option key={v}>{v}</option>)}</select></label>
</>;
}
