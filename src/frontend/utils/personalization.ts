import { assertLocal } from "./local-records.ts";

export const PERSONALIZATION_KEY = "jeqqi.personalization.v1";
export const COLOR_KEYS = ["background", "panel", "accent", "success", "warning", "danger"] as const;
export type Colors = Record<typeof COLOR_KEYS[number], string>;
const palette = (...values: string[]): Colors => Object.fromEntries(COLOR_KEYS.map((key, i) => [key, values[i]])) as Colors;
export const PRESETS: Record<string, Colors> = {
  "JEQQI Default": palette("#111827", "#1f2937", "#93c5fd", "#86efac", "#fcd34d", "#fca5a5"),
  "Dark Crimson": palette("#180d13", "#2b1822", "#fb7185", "#a3e635", "#fbbf24", "#f87171"),
  Forest: palette("#101c16", "#1c3025", "#86efac", "#4ade80", "#fcd34d", "#fca5a5"),
  Ocean: palette("#0b1929", "#142c43", "#67e8f9", "#86efac", "#fde047", "#fda4af"),
  "Purple Night": palette("#191326", "#2b2040", "#c4b5fd", "#a7f3d0", "#fcd34d", "#fda4af"),
  Amber: palette("#20190e", "#362b19", "#fbbf24", "#bef264", "#fde68a", "#fca5a5"),
  Monochrome: palette("#141414", "#292929", "#e5e5e5", "#d4d4d4", "#bcbcbc", "#a3a3a3"),
  "Red + Black": palette("#080808", "#1b1414", "#f87171", "#86efac", "#fcd34d", "#fca5a5"),
  "Green + Black": palette("#080c09", "#172019", "#4ade80", "#86efac", "#fcd34d", "#fca5a5"),
  "Blue + White": palette("#f1f5f9", "#ffffff", "#1d4ed8", "#166534", "#854d0e", "#b91c1c"),
};
export const SOUND_EVENTS = ["sessionStarted", "resumeWork", "startBreak", "walletEmpty", "taskComplete", "allTasksComplete", "streakLogged", "warning"] as const;
export type SoundEvent = typeof SOUND_EVENTS[number];
export const TOAST_EVENTS = ["taskComplete", "allTasksComplete", "streakLogged", "sessionStarted", "walletEmpty"] as const;
export type ToastEvent = typeof TOAST_EVENTS[number];
// TODO: human review of specification-provided personalization labels.
export const EVENT_LABELS: Record<SoundEvent, string> = {
  sessionStarted: "Start Session / Start Work", resumeWork: "Resume Work", startBreak: "Start Break",
  walletEmpty: "Break Wallet Empty", taskComplete: "Task Complete", allTasksComplete: "All Tasks Complete",
  streakLogged: "Streak / Log Today", warning: "Warning / Error",
};
export interface AssetRef { id: string; name: string; mime: string; size: number }
export type MediaChoice = { mode: "default" | "none" } | { mode: "custom"; asset: AssetRef };
export interface ToastChoice { visual: MediaChoice; text: { mode: "default" | "custom"; value: string } }
export interface Personalization {
  schoolPanelVisible?: boolean;
  version: 1;
  theme: { enabled: boolean; preset: string; colors: Colors };
  panelStyle: "Rounded" | "Moderate" | "Square";
  timerSize: "Compact" | "Standard" | "Large";
  motion: "Full" | "Reduced" | "Off";
  sounds: Record<SoundEvent, MediaChoice>;
  toasts: Record<ToastEvent, ToastChoice>;
  collapsed: Record<string, boolean>;
}
export function defaults(): Personalization {
  return { version: 1, theme: { enabled: false, preset: "JEQQI Default", colors: { ...PRESETS["JEQQI Default"] } },
    panelStyle: "Rounded", timerSize: "Standard", motion: "Full",
    sounds: Object.fromEntries(SOUND_EVENTS.map(key => [key, { mode: "default" }])) as Personalization["sounds"],
    toasts: Object.fromEntries(TOAST_EVENTS.map(key => [key, { visual: { mode: "default" }, text: { mode: "default", value: "" } }])) as Personalization["toasts"], collapsed: {} };
}
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
function validateMedia(value: unknown, kind: "image" | "audio") {
  assertLocal(object(value) && ["default", "none", "custom"].includes(String(value.mode)));
  if (value.mode !== "custom") return;
  const a = value.asset;
  assertLocal(object(a) && typeof a.id === "string" && /^[a-f0-9]{64}$/.test(a.id) && typeof a.name === "string" && a.name.length <= 255);
  assertLocal(typeof a.mime === "string" && (kind === "image" ? ["image/gif", "image/png", "image/jpeg", "image/webp"] : ["audio/wav", "audio/mpeg"]).includes(a.mime));
  assertLocal(Number.isSafeInteger(a.size) && Number(a.size) > 0 && Number(a.size) <= (kind === "image" ? 8 : 12) * 1024 * 1024);
}
export function validatePersonalization(value: unknown): asserts value is Personalization {
  assertLocal(object(value) && value.version === 1 && object(value.theme));
  assertLocal(value.schoolPanelVisible === undefined || typeof value.schoolPanelVisible === "boolean");
  assertLocal(typeof value.theme.enabled === "boolean" && typeof value.theme.preset === "string" && (value.theme.preset === "Custom" || Object.hasOwn(PRESETS, value.theme.preset)));
  const colors = value.theme.colors;
  assertLocal(object(colors) && COLOR_KEYS.every(key => typeof colors[key] === "string" && /^#[a-fA-F0-9]{6}$/.test(colors[key] as string)));
  assertLocal(["Rounded", "Moderate", "Square"].includes(String(value.panelStyle)) && ["Compact", "Standard", "Large"].includes(String(value.timerSize)) && ["Full", "Reduced", "Off"].includes(String(value.motion)));
  assertLocal(object(value.sounds) && object(value.toasts) && object(value.collapsed));
  SOUND_EVENTS.forEach(key => validateMedia((value.sounds as Record<string, unknown>)[key], "audio"));
  TOAST_EVENTS.forEach(key => {
    const t = (value.toasts as Record<string, unknown>)[key];
    assertLocal(object(t) && object(t.text) && ["default", "custom"].includes(String(t.text.mode)) && typeof t.text.value === "string" && t.text.value.length <= 500);
    validateMedia(t.visual, "image");
  });
  assertLocal(Object.entries(value.collapsed).every(([key, v]) => /^[a-z-]{1,40}$/.test(key) && typeof v === "boolean"));
}
export function loadPersonalization(): Personalization {
  const raw = localStorage.getItem(PERSONALIZATION_KEY);
  const value: unknown = raw === null ? defaults() : JSON.parse(raw);
  validatePersonalization(value); return value;
}
const subscribers = new Set<() => void>();
export const subscribePersonalization = (f: () => void) => { subscribers.add(f); return () => { subscribers.delete(f); }; };
export function savePersonalization(value: Personalization) { validatePersonalization(value); localStorage.setItem(PERSONALIZATION_KEY, JSON.stringify(value)); subscribers.forEach(f => f()); }
export function selectPreset(state: Personalization, name: string): Personalization { assertLocal(Object.hasOwn(PRESETS, name)); return { ...state, theme: { enabled: true, preset: name, colors: { ...PRESETS[name] } } }; }
export function setColor(state: Personalization, key: keyof Colors, color: string): Personalization {
  const next = { ...state, theme: { enabled: true, preset: "Custom", colors: { ...state.theme.colors, [key]: color } } }; validatePersonalization(next); return next;
}
export function luminance(color: string): number {
  assertLocal(/^#[a-fA-F0-9]{6}$/.test(color));
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
}
export function contrast(a: string, b: string) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
export const foreground = (color: string) => contrast(color, "#000000") >= contrast(color, "#ffffff") ? "#000000" : "#ffffff";
export function themeVariables(colors: Colors): Record<string, string> {
  return Object.fromEntries(COLOR_KEYS.flatMap(key => [[`--jeqqi-${key}`, colors[key]], [`--jeqqi-${key}-text`, foreground(colors[key])]]));
}
export function headerThemeVariables(colors: Colors): Record<string, string> {
  const readable = (text: string, surface: string, minimum = 4.5) => contrast(text, surface) >= minimum ? text : foreground(surface);
  const existing = foreground(colors.background);
  const text = [
    ["panel-text", readable(existing, colors.panel)],
    ["accent-text", readable(existing, colors.accent)],
    ["success-text", readable("#000000", colors.success)],
    ...(["background", "panel", "accent", "success"] as const).map(surface => [`${surface}-ring`, readable(colors.accent, colors[surface], 3)]),
  ];
  return Object.fromEntries(text.map(([key, value]) => [`--jeqqi-header-${key}`, value]));
}
export const effectiveMotion = (motion: Personalization["motion"], reduced: boolean) => motion === "Full" && reduced ? "Reduced" : motion;
export function assetReferences(state: Personalization): AssetRef[] {
  return [...Object.values(state.sounds), ...Object.values(state.toasts).map(t => t.visual)].flatMap(c => c.mode === "custom" ? [c.asset] : []);
}
