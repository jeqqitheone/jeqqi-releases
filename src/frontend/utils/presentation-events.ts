import {notificationSoundUrl,stopNotificationPreview} from './cosmetic-sounds.ts';
import work from "../sounds/work-start.wav?url";
import empty from "../sounds/wallet-empty.wav?url";
import goku from "../assets/celebrations/goku-good-job.wav?url";
import { assetUrl } from "./personalization-assets.ts";
import { loadPersonalization, type MediaChoice, type SoundEvent, TOAST_EVENTS, type ToastEvent } from "./personalization.ts";

export const defaultSounds: Partial<Record<SoundEvent, string>> = { sessionStarted: work, resumeWork: work, walletEmpty: empty, allTasksComplete: goku };
export async function resolveAudio(event: SoundEvent, choice = loadPersonalization().sounds[event]): Promise<string | null> {
  const resolvers = { default: async () => notificationSoundUrl(loadPersonalization().cosmetics?.sound??'Default') ?? defaultSounds[event] ?? null, none: async () => null, custom: () => assetUrl((choice as Extract<MediaChoice, { mode: "custom" }>).asset) };
  return resolvers[choice.mode]();
}
export function releaseUrl(url: string | null) { url?.startsWith("blob:") && URL.revokeObjectURL(url); }
let previewStop: (() => void) | undefined;
export const stopSoundPreview = () => { previewStop?.(); previewStop = undefined; stopNotificationPreview(); };
export async function testSound(event: SoundEvent): Promise<void> {
  previewStop?.();
  let cancelled = false, audio: HTMLAudioElement | undefined, url: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => { cancelled = true; clearTimeout(timer); audio?.pause(); audio?.removeAttribute("src"); audio?.load(); releaseUrl(url); };
  previewStop = stop;
  url = await resolveAudio(event);
  if (cancelled || url === null) { releaseUrl(url); return; }
  try {
    audio = new Audio(url); audio.volume = loadPersonalization().cosmetics?.volume??.25; audio.loop = false;
    audio.addEventListener("ended", stop, { once: true }); audio.addEventListener("error", stop, { once: true });
    timer = setTimeout(stop, 120000);
    await audio.play();
  } catch (error) { stop(); throw error; }
}
export interface PresentationEvent { kind: ToastEvent; id: string; summary: string }
const listeners = new Set<(event: PresentationEvent) => boolean>();
const consumed = new Set<string>();
export const subscribePresentation = (listener: (event: PresentationEvent) => boolean) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export async function presentEvent(kind: SoundEvent, id: string, summary = ""): Promise<void> {
  if (consumed.has(id)) return;
  consumed.add(id);
  if (TOAST_EVENTS.includes(kind as ToastEvent) && listeners.size > 0) {
    const accepted = [...listeners].some(f => f({ kind: kind as ToastEvent, id, summary }));
    if (accepted) return;
  }
  let url: string | null = null;
  // Autoplay denial has a local resolution: timer accounting continues and the visual state remains authoritative.
  try {
    url = await resolveAudio(kind);
    if (url === null || typeof Audio === "undefined") { releaseUrl(url); return; }
    const audio = new Audio(url); audio.volume = loadPersonalization().cosmetics?.volume??.25; audio.loop = false;
    const release = () => releaseUrl(url);
    audio.addEventListener("ended", release, { once: true }); audio.addEventListener("error", release, { once: true });
    setTimeout(release, 120000);
    await audio.play();
  } catch (error) { releaseUrl(url); console.warn("Timer sound could not be played.", error); }
}
