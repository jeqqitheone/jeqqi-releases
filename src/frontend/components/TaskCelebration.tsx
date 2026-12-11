import {notificationSoundUrl} from '../utils/cosmetic-sounds.ts';
import {usePersonalization} from '../hooks/usePersonalization.ts';
import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

import { useCallback, useEffect, useRef, useState } from "react";
import gif from "../assets/celebrations/goku-good-job.gif?url";
import { loadPersonalization, type ToastEvent } from "../utils/personalization.ts";
import { assetUrl } from "../utils/personalization-assets.ts";
import { defaultSounds, releaseUrl, resolveAudio, subscribePresentation } from "../utils/presentation-events.ts";

interface CelebrationEvent { id: string; summary: string; kind?: ToastEvent; visual?: string | null; text?: string; heading?: string }
// TODO: human review of specification-provided event labels and existing Goku copy.
const headings: Record<ToastEvent, string> = { allTasksComplete: "All tasks complete", taskComplete: "Task Complete", streakLogged: "Streak logged", sessionStarted: "Session Started", walletEmpty: "Break Wallet Empty" };
const subtitles: Record<ToastEvent, string> = { allTasksComplete: "You’re incredible. You did really well, all on your own.", taskComplete: "", streakLogged: "", sessionStarted: "", walletEmpty: "" };

export function useTaskCelebration(listen = true) {
  const [event, setEvent] = useState<CelebrationEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const consumed = useRef(new Set<string>());
  const active = useRef(false);
  const activeKind = useRef<ToastEvent | null>(null);
  const close = useCallback(() => { active.current = false; setVisible(false); setEvent(null); }, []);
  const show = useCallback((summary: string, id: string, kind: ToastEvent = "allTasksComplete") => {
    const duplicate = consumed.current.has(id);
    consumed.current.add(id);
    if (duplicate || (active.current && (kind !== "allTasksComplete" || activeKind.current === "allTasksComplete"))) return false;
    active.current = true;
    activeKind.current = kind;
    setEvent({ id, summary, kind });
    return true;
  }, []);
  useEffect(() => listen ? subscribePresentation(e => show(e.summary, e.id, e.kind)) : undefined, [listen, show]);

  useEffect(() => {
    if (!event) return;
    let audio: HTMLAudioElement | null = null;
    let disposed = false;
    const urls: string[] = [];
    let watchdog: ReturnType<typeof setTimeout>;
    const schedule = (milliseconds: number) => { clearTimeout(watchdog); watchdog = setTimeout(close, event.kind === "streakLogged" ? 2000 : milliseconds); };
    // The watchdog handles missing metadata or stalled playback; normal dismissal is driven by ended.
    const playing = () => {
      setVisible(true);
      schedule(Number.isFinite(audio!.duration) && audio!.duration > 0 ? Math.min(120000, audio!.duration * 1000 + 5000) : 10000);
    };
    // Audio failure resolves locally to a readable, briefly visible text celebration.
    const failed = () => { !disposed && (setVisible(true), schedule(4000)); };
    const listeners = { playing, ...(event.kind !== "streakLogged" && { ended: close }), error: failed, abort: failed };
    schedule(10000);
    const prepare = async () => {
      const kind = event.kind ?? "allTasksComplete", config = loadPersonalization(), toast = config.toasts[kind];
      const visual = toast.visual.mode === "custom" ? await assetUrl(toast.visual.asset) : toast.visual.mode === "default" && kind === "allTasksComplete" ? gif : null;
      visual?.startsWith("blob:") && urls.push(visual);
      const audioChoice = config.sounds[kind];
      const sound = audioChoice.mode === 'custom' ? await resolveAudio(kind, audioChoice) : audioChoice.mode === 'none' ? null : notificationSoundUrl(config.cosmetics?.sound??'Default') ?? defaultSounds[kind] ?? null;
      sound?.startsWith("blob:") && urls.push(sound);
      if (disposed) { urls.forEach(releaseUrl); return; }
      setEvent(current => current?.id === event.id ? { ...current, visual, text: toast.text.mode === "custom" ? toast.text.value : subtitles[kind], heading: headings[kind] } : current);
      if (sound === null) { setVisible(true); schedule(3000); return; }
      audio = new Audio(sound);
      audio.volume = config.cosmetics?.volume??0.25;
      audio.loop = false;
      Object.entries(listeners).forEach(([name, listener]) => audio!.addEventListener(name, listener));
      try { await audio.play(); } catch { failed(); }
    };
    void prepare().catch(() => { !disposed && setEvent(current => current?.id === event.id ? { ...current, visual: null, text: "Unavailable", heading: headings[event.kind ?? "allTasksComplete"] } : current); failed(); });
    return () => {
      disposed = true;
      clearTimeout(watchdog);
      Object.entries(listeners).forEach(([name, listener]) => audio?.removeEventListener(name, listener));
      audio?.pause();
      audio?.removeAttribute("src");
      audio?.load();
      urls.forEach(releaseUrl);
    };
  }, [event?.id, close]);

  return { event: visible ? event : null, show, close };
}

export function TaskCelebration({ summary, onClose, presentation }: { summary: string; onClose: () => void; presentation?: CelebrationEvent }) {
  return <PresentationToast summary={summary} onClose={onClose} presentation={presentation} />;
}

export function PresentationToast({ summary, onClose, presentation }: { summary: string; onClose: () => void; presentation?: CelebrationEvent }) {
  const config=usePersonalization();
  const visual = presentation?.visual === undefined ? gif : presentation.visual;
  const kind = presentation?.kind ?? "allTasksComplete";
  const compact: Partial<Record<ToastEvent, string>> = { streakLogged: " streak-toast" };
  return <div className={`notification task-celebration${compact[kind] ?? ""}`} data-kind={kind} data-media={visual !== null} data-effects={config.toasts[kind].visual.mode!=="none"&&config.motion!=="Off"} role="status" aria-live="polite" data-layout-id={layoutEditingBuild ? "presentation-to-div-2b53c4" : undefined}>
    {visual !== null && <img className="task-celebration-gif" src={visual} alt=""  data-layout-id={layoutEditingBuild ? "presentation-to-task-celebration-4907a0" : undefined}/>}
    <div className="task-celebration-copy" data-layout-id={layoutEditingBuild ? "presentation-to-task-celebration-aaac52" : undefined}>
      <strong data-layout-id={layoutEditingBuild ? "presentation-to-strong-cb4af1" : undefined}>{presentation?.heading ?? "All tasks complete"}</strong>
      <p data-layout-id={layoutEditingBuild ? "presentation-to-p-7f9238" : undefined}>{presentation?.text ?? "You’re incredible. You did really well, all on your own."}</p>
      <p className="task-celebration-summary" data-layout-id={layoutEditingBuild ? "presentation-to-task-celebration-db644e" : undefined}>{summary}</p>
    </div>
    <button type="button" className="task-celebration-close" aria-label="Close" onClick={onClose} data-layout-id={layoutEditingBuild ? "presentation-to-close-c458d4" : undefined}>×</button>
  </div>;
}
