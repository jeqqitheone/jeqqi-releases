import {installCosmeticProfile} from './cosmetic-fixture.ts';
import React from "react";
import { readFileSync } from "node:fs";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PersonalizationSettings } from "../src/frontend/components/PersonalizationSettings.tsx";
import { PresentationToast, TaskCelebration, useTaskCelebration } from "../src/frontend/components/TaskCelebration.tsx";
import { AnalyticsDetails } from "../src/frontend/components/AnalyticsDetails.tsx";
import { InfoHelp } from "../src/frontend/components/WalletResetHelp.tsx";
import { assetRepository, qualifyMedia } from "../src/frontend/utils/personalization-assets.ts";
import { defaults, loadPersonalization, savePersonalization, SOUND_EVENTS, TOAST_EVENTS } from "../src/frontend/utils/personalization.ts";
import { presentEvent, testSound } from "../src/frontend/utils/presentation-events.ts";
import { createFullBackup } from "../src/frontend/utils/data-backup.ts";
import { usePersonalizationAppearance } from "../src/frontend/hooks/usePersonalization.ts";
import { wipeAllData } from "../src/frontend/utils/data-management.ts";

class Clip extends EventTarget {
  static clips: Clip[] = [];
  static fail = false;
  static start = true;
  duration = 8; volume = 1; loop = true;
  pause = vi.fn(); removeAttribute = vi.fn(); load = vi.fn();
  constructor(readonly src = "") { super(); Clip.clips.push(this); }
  play = vi.fn(async () => { if (Clip.fail) throw Error("Denied"); Clip.start && this.dispatchEvent(new Event("playing")); });
}
const renderers: ReactTestRenderer[] = [];
beforeEach(() => {
  installCosmeticProfile(188);
  Clip.clips = []; Clip.fail = false; Clip.start = true;
  vi.stubGlobal("Audio", Clip);
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
  vi.stubGlobal("document", { documentElement: { setAttribute: vi.fn(), style: { setProperty: vi.fn() }, classList: { toggle: vi.fn() } } });
  vi.spyOn(assetRepository, "keys").mockResolvedValue([]);
});
afterEach(() => act(() => renderers.forEach(r => r.unmount())));
async function mount(ui: React.ReactElement) { let r!: ReactTestRenderer; await act(async () => { r = create(ui); }); renderers.push(r); return r; }
const text = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());
let runtime: ReturnType<typeof useTaskCelebration>;
function Harness() { runtime = useTaskCelebration(); return runtime.event && <TaskCelebration summary={runtime.event.summary} presentation={runtime.event} onClose={runtime.close} />; }

test("Settings exposes all event-level controls and independent previews", async () => {
  const r = await mount(<PersonalizationSettings />);
  expect(r.root.findAllByType("summary").map(n => n.children.join(""))).toEqual(["Theme & Colors", "Custom theme colors", "Contrast and readability", "Earned cosmetics", "Sounds", "Toasts & Celebrations", "Motion"]);
  expect(r.root.findAllByType("input").filter(n => n.props.type === "color")).toHaveLength(8);
  expect(r.root.findAllByType("button").filter(n => n.children.includes("Test Sound"))).toHaveLength(SOUND_EVENTS.length);
  expect(r.root.findAllByType("button").filter(n => n.children.includes("Preview Toast"))).toHaveLength(TOAST_EVENTS.length);
  const before = createFullBackup();
  await act(async () => { r.root.findAllByType("button").find(n => n.children.includes("Preview Toast"))!.props.onClick(); });
  expect(text(r)).toContain("Task Complete"); expect(createFullBackup()).toEqual(before);
  expect(r.root.findAllByType(PresentationToast)).toHaveLength(1);
});

test('appearance reset clears new cosmetic selections while retaining earned access',async()=>{const p=defaults();p.cosmetics!.accent='Aurora';p.cosmetics!.timer='Aurora';p.cosmetics!.frame='Laurel';savePersonalization(p);const r=await mount(<PersonalizationSettings/>);await act(async()=>r.root.findAllByType('button').find(n=>n.children.includes('Restore appearance defaults'))!.props.onClick());expect(loadPersonalization().cosmetics).toMatchObject({accent:null,timer:'Classic',frame:null});});
test("preset selection, editing, restart and separate appearance reset work through Settings", async () => {
  const r = await mount(<PersonalizationSettings />);
  await act(async () => r.root.findByProps({ "aria-label": "Theme preset" }).props.onChange({ currentTarget: { value: "Forest" } }));
  expect(loadPersonalization().theme.preset).toBe("Forest");
  await act(async () => r.root.findByProps({ "aria-label": "accent color" }).props.onChange({ currentTarget: { value: "#abcdef" } }));
  expect(loadPersonalization().theme.preset).toBe("Custom");
  const state = loadPersonalization(); state.toasts.taskComplete.text = { mode: "custom", value: "unchanged" }; savePersonalization(state);
  await act(async () => r.root.findAllByType("button").find(n => n.children.includes("Restore appearance defaults"))!.props.onClick());
  expect(loadPersonalization().theme).toEqual(defaults().theme); expect(loadPersonalization().toasts.taskComplete.text.value).toBe("unchanged");
  act(() => r.unmount()); const next = await mount(<PersonalizationSettings />);
  expect(next.root.findByProps({ "aria-label": "Theme preset" }).props.value).toBe("JEQQI Default");
});
test("sound None is silent; Test Sound plays once and rapid clicks stop the previous preview", async () => {
  const before = createFullBackup();
  await testSound("sessionStarted"); expect(Clip.clips[0].src).toContain("work-start"); expect(Clip.clips[0].play).toHaveBeenCalledOnce();
  await testSound("resumeWork"); expect(Clip.clips[0].pause).toHaveBeenCalledOnce(); expect(Clip.clips[1].play).toHaveBeenCalledOnce();
  expect(createFullBackup()).toEqual(before);
  const state = defaults(); state.sounds.sessionStarted = { mode: "none" }; savePersonalization(state);
  await testSound("sessionStarted"); expect(Clip.clips).toHaveLength(2);
});
test("all five toast kinds use their selected plain text with no preview accounting or native effect", async () => {
  const state = defaults(); TOAST_EVENTS.forEach(key => { state.sounds[key] = { mode: "none" }; state.toasts[key] = { visual: { mode: "none" }, text: { mode: "custom", value: "<img onerror=alert(1)> literal" } }; }); savePersonalization(state);
  const before = createFullBackup(), r = await mount(<Harness />);
  for (const kind of TOAST_EVENTS) {
    await act(async () => runtime.show("", `preview-${kind}`, kind));
    expect(text(r)).toContain("<img onerror=alert(1)> literal"); expect(r.root.findAllByType("img")).toHaveLength(0);
    expect(r.root.findAllByType("script")).toHaveLength(0);
    expect(createFullBackup()).toEqual(before);
    await act(async () => vi.advanceTimersByTimeAsync(3000)); expect(runtime.event).toBeNull();
  }
  expect(Clip.clips).toHaveLength(0);
});
test("custom image and audio load lazily by stable ID and release URLs after audio ends", async () => {
  const image = { id: "a".repeat(64), name: "local.gif", mime: "image/gif", size: 6 }, audio = { id: "b".repeat(64), name: "local.wav", mime: "audio/wav", size: 4 };
  const state = defaults(); state.toasts.allTasksComplete.visual = { mode: "custom", asset: image }; state.sounds.allTasksComplete = { mode: "custom", asset: audio }; savePersonalization(state);
  const get = vi.spyOn(assetRepository, "get").mockImplementation(async id => id === image.id ? new Blob(["GIF89a"], { type: image.mime }) : new Blob(["wave"], { type: audio.mime }));
  const revoke = vi.spyOn(URL, "revokeObjectURL"); const r = await mount(<Harness />); expect(get).not.toHaveBeenCalled();
  await act(async () => runtime.show("summary", "custom"));
  expect(get).toHaveBeenCalledTimes(2); expect(r.root.findByType("img").props.src).toMatch(/^blob:/); expect(Clip.clips[0].src).toMatch(/^blob:/);
  expect(Clip.clips[0].loop).toBe(false);
  await act(async () => Clip.clips[0].dispatchEvent(new Event("ended"))); expect(runtime.event).toBeNull(); expect(revoke).toHaveBeenCalledTimes(2);
});
test("audio-gated appearance and bounded fallback never leave a pending toast stuck", async () => {
  Clip.start = false; await mount(<Harness />);
  await act(async () => runtime.show("", "pending")); expect(runtime.event).toBeNull();
  await act(async () => Clip.clips[0].dispatchEvent(new Event("playing"))); expect(runtime.event).not.toBeNull();
  await act(async () => vi.advanceTimersByTimeAsync(13000)); expect(runtime.event).toBeNull();
});
test("missing restored custom asset is explicitly Unavailable and bounded", async () => {
  const state = defaults(); state.toasts.taskComplete.visual = { mode: "custom", asset: { id: "c".repeat(64), name: "missing.png", size: 3, mime: "image/png" } }; savePersonalization(state);
  vi.spyOn(assetRepository, "get").mockResolvedValue(undefined);
  const r = await mount(<Harness />); await act(async () => runtime.show("task", "missing", "taskComplete")); expect(text(r)).toContain("Unavailable");
  await act(async () => vi.advanceTimersByTimeAsync(4000)); expect(runtime.event).toBeNull();
});
test("restoring sound/toast defaults retains appearance and restores bundled Goku", async () => {
  const state = defaults(); state.theme.colors.accent = "#abcdef"; state.toasts.allTasksComplete.visual = { mode: "none" }; state.sounds.allTasksComplete = { mode: "none" }; savePersonalization(state);
  const r = await mount(<PersonalizationSettings />); const before = createFullBackup();
  await act(async () => r.root.findAllByType("button").find(n => n.children.includes("Restore sound/toast defaults"))!.props.onClick());
  expect(loadPersonalization().theme.colors.accent).toBe("#abcdef");
  const after = createFullBackup(); expect(after.productivity).toEqual(before.productivity); expect(after.timerState).toEqual(before.timerState);
  await act(async () => r.root.findAllByType("button").filter(n => n.children.includes("Preview Toast"))[1].props.onClick());
  expect(r.root.findByType("img").props.src).toContain("goku-good-job"); expect(Clip.clips[0].src).toContain("goku-good-job");
  expect(text(r)).toContain("You’re incredible. You did really well, all on your own.");
});
test("real event delivery is deduplicated and preserves standard sounds when a toast is occupied", async () => {
  await mount(<Harness />); await act(async () => presentEvent("sessionStarted", "unique-session"));
  await act(async () => presentEvent("sessionStarted", "unique-session")); expect(Clip.clips).toHaveLength(1);
  await act(async () => presentEvent("walletEmpty", "unique-wallet")); expect(Clip.clips[1].src).toContain("wallet-empty");
  await act(async () => runtime.show("final", "unique-final")); expect(Clip.clips[2].src).toContain("goku-good-job"); expect(Clip.clips[0].pause).toHaveBeenCalledOnce();
});
test("help has stable described tooltip with hover/focus CSS; collapse is a persisted UI preference", async () => {
  const r = await mount(<><InfoHelp label="Projected" text="When you're expected to finish based on your current pace." /><AnalyticsDetails id="debt" label="Debt"><p>metrics</p></AnalyticsDetails></>);
  const button = r.root.findByType("button"), tooltip = r.root.findByProps({ role: "tooltip" }); expect(button.props["aria-describedby"]).toBe(tooltip.props.id);
  const d = r.root.findByType("details"); expect(d.props.open).toBe(false);
  await act(async () => d.props.onToggle({ currentTarget: { open: true } })); expect(d.props.open).toBe(true); expect(loadPersonalization().collapsed.debt).toBe(false);
  const css = readFileSync("src/frontend/style.css", "utf8"); expect(css).toContain(".wallet-reset-help:focus-within"); expect(css).toContain(".wallet-reset-help:hover");
});
test.each(["Full", "Reduced", "Off"] as const)("motion %s applies without mutating any real data", async motion => {
  const s = defaults(); s.motion = motion; savePersonalization(s); const before = createFullBackup();
  function Appearance() { usePersonalizationAppearance(); return null; }
  await mount(<Appearance />); expect(document.documentElement.setAttribute).toHaveBeenCalledWith("data-jeqqi-motion", motion);
  expect(createFullBackup()).toEqual(before);
});
test("Wipe's existing keep-appearance choice retains only appearance, not sound/toast choices", async () => {
  const state = defaults(); state.theme.enabled = true; state.theme.colors.accent = "#abcdef"; state.motion = "Off"; state.sounds.warning = { mode: "none" }; savePersonalization(state);
  await wipeAllData({ keepAppearance: true }); expect(loadPersonalization().theme).toEqual(state.theme); expect(loadPersonalization().motion).toBe("Off"); expect(loadPersonalization().sounds).toEqual(defaults().sounds);
  await wipeAllData({ keepAppearance: false }); expect(loadPersonalization()).toEqual(defaults());
});
test("local decoder checks image dimensions and always releases its temporary URL", async () => {
  class ImageProbe extends EventTarget {
    naturalWidth = 4000; naturalHeight = 4000; removeAttribute = vi.fn();
    set src(_value: string) { queueMicrotask(() => this.dispatchEvent(new Event("load"))); }
  }
  vi.stubGlobal("Image", ImageProbe); const revoke = vi.spyOn(URL, "revokeObjectURL");
  await qualifyMedia(new Blob(["GIF89a"]), "image"); expect(revoke).toHaveBeenCalledOnce();
});
test("audio metadata validation rejects overlong audio and stalled decoding is bounded", async () => {
  class AudioProbe extends EventTarget {
    static stalled = false; duration = 121; src = ""; removeAttribute = vi.fn();
    load() { !AudioProbe.stalled && queueMicrotask(() => this.dispatchEvent(new Event("loadedmetadata"))); }
  }
  vi.stubGlobal("Audio", AudioProbe); const revoke = vi.spyOn(URL, "revokeObjectURL");
  await expect(qualifyMedia(new Blob(["RIFF"]), "audio")).rejects.toThrow(); expect(revoke).toHaveBeenCalledOnce();
  AudioProbe.stalled = true; const pending = qualifyMedia(new Blob(["RIFF"]), "audio"); const rejection = expect(pending).rejects.toThrow("Unavailable");
  await vi.advanceTimersByTimeAsync(10000); await rejection; expect(revoke).toHaveBeenCalledTimes(2);
});
