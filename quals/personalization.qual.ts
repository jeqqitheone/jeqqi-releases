import {beforeEach} from 'vitest';
import {installCosmeticProfile} from './cosmetic-fixture.ts';
import { describe, expect, it } from "vitest";
import { assetReferences, COLOR_KEYS, contrast, defaults, effectiveMotion, foreground, loadPersonalization, PERSONALIZATION_KEY, PRESETS, savePersonalization, selectPreset, setColor, SOUND_EVENTS, TOAST_EVENTS, validatePersonalization } from "../src/frontend/utils/personalization.ts";
import { importAsset, inspectAsset, manageAssets, pruneAssets, validateAudioDuration, validateMediaDimensions, type AssetRepository } from "../src/frontend/utils/personalization-assets.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";

describe("personalization model", () => {
  it.each(Object.keys(PRESETS))("preset %s is independent and readable", name => {
    const next = selectPreset(defaults(), name);
    expect(next.theme.colors).toEqual(PRESETS[name]);
    const custom = setColor(next, "accent", "#123456");
    expect(custom.theme.preset).toBe("Custom"); expect(next.theme.colors).toEqual(PRESETS[name]);
    COLOR_KEYS.forEach(key => expect(contrast(next.theme.colors[key], foreground(next.theme.colors[key]))).toBeGreaterThanOrEqual(4.5));
  });
  it("chooses accessible black/white text throughout the luminance range", () => {
    for (let n = 0; n < 256; n++) { const c = `#${n.toString(16).padStart(2, "0").repeat(3)}`; expect(contrast(c, foreground(c))).toBeGreaterThanOrEqual(4.5); }
  });
  it("persists all independent selections and defaults without touching accounting", () => {
    const state = selectPreset(defaults(), "Ocean"); state.motion = "Off"; state.timerSize = "Compact"; state.panelStyle = "Square";
    SOUND_EVENTS.forEach(key => state.sounds[key] = { mode: "none" });
    TOAST_EVENTS.forEach(key => state.toasts[key].text = { mode: "custom", value: "<script>literal</script>" });
    localStorage.setItem("sentinel", "accounting"); savePersonalization(state); expect(loadPersonalization()).toEqual(state);
    expect(localStorage.length).toBe(3); expect(localStorage.getItem("sentinel")).toBe("accounting");
    savePersonalization(defaults()); expect(loadPersonalization().toasts.allTasksComplete.visual.mode).toBe("default");
    expect(loadPersonalization().sounds.allTasksComplete.mode).toBe("default");
  });
  it.each(["#bad", "red", "url(script)"])("rejects invalid colors %s rather than normalizing", color => expect(() => setColor(defaults(), "panel", color)).toThrow());
  it("rejects unsupported settings and excessive plain text", () => { const state = defaults(); state.toasts.taskComplete.text.value = "x".repeat(501); expect(() => validatePersonalization(state)).toThrow(); });
  it.each(["Full", "Reduced", "Off"] as const)("motion %s preserves explicit choice and respects the OS", value => { expect(effectiveMotion(value, false)).toBe(value); expect(effectiveMotion(value, true)).toBe(value === "Full" ? "Reduced" : value); });
  it("backs up settings and references, without claiming binary portability", () => {
    const state = selectPreset(defaults(), "Forest"); state.collapsed.debt = true; savePersonalization(state);
    const backup = createFullBackup(); expect(backup.localStorage[PERSONALIZATION_KEY]).toBe(JSON.stringify(state));
    savePersonalization(defaults()); restoreFullBackup(JSON.stringify(backup)); expect(loadPersonalization()).toEqual(state);
  });
});
function repository(): AssetRepository { const blobs = new Map<string, Blob>(); return { get: async id => blobs.get(id), has: async id => blobs.has(id), put: async (id, blob) => { blobs.set(id, blob); }, keys: async () => [...blobs.keys()], remove: async id => { blobs.delete(id); } }; }
function file(bytes: string, name: string): File { const b = new Blob([bytes]); return { name, size: b.size, arrayBuffer: () => b.arrayBuffer() } as File; }
describe("managed local media", () => {
  it.each([["GIF89a payload", "a.gif", "image"], ["RIFF1234WAVEdata", "a.wav", "audio"], ["ID3data", "a.mp3", "audio"], ["RIFF1234WEBPdata", "a.webp", "image"]] as const)("validates and hashes %s", async (bytes, name, kind) => { const { ref } = await inspectAsset(file(bytes, name), kind); expect(ref.id).toMatch(/^[a-f0-9]{64}$/); });
  it.each(["payload.exe", "payload.svg", "payload.html", "fake.png"])("rejects unsupported/forged %s", async name => await expect(inspectAsset(file("<script>", name), "image")).rejects.toThrow());
  it("deduplicates, replaces and retains shared references", async () => {
    const repo = repository(), a = await importAsset(file("GIF89a data", "a.gif"), "image", repo, async () => {}), b = await importAsset(file("GIF89a data", "b.gif"), "image", repo, async () => {});
    expect(a.id).toBe(b.id); expect(await repo.keys()).toHaveLength(1);
    const state = defaults(); state.toasts.taskComplete.visual = { mode: "custom", asset: a }; state.toasts.allTasksComplete.visual = { mode: "custom", asset: b };
    state.toasts.taskComplete.visual = { mode: "none" }; await pruneAssets(assetReferences(state), repo); expect(await repo.keys()).toHaveLength(1);
    state.toasts.allTasksComplete.visual = { mode: "default" }; await pruneAssets(assetReferences(state), repo); expect(await repo.keys()).toHaveLength(0);
  });
  it("rejects oversized files before reading", async () => { const f = { name: "huge.gif", size: 8 * 1024 * 1024 + 1, arrayBuffer: () => { throw Error("should not read"); } } as File; await expect(inspectAsset(f, "image")).rejects.toThrow("Invalid local data"); });
  it("rejects unreasonable decoded dimensions and durations", () => {
    expect(() => validateMediaDimensions(4000, 4000)).not.toThrow(); expect(() => validateMediaDimensions(8193, 1)).toThrow(); expect(() => validateMediaDimensions(4001, 4000)).toThrow();
    expect(() => validateAudioDuration(120)).not.toThrow(); [0, 121, Infinity, NaN].forEach(n => expect(() => validateAudioDuration(n)).toThrow());
  });
  it("does not store a file when media decoding fails", async () => {
    const repo = repository(); await expect(importAsset(file("GIF89a broken", "broken.gif"), "image", repo, async () => { throw Error("Decode failed"); })).rejects.toThrow("Decode failed"); expect(await repo.keys()).toHaveLength(0);
  });
  it("serializes replace/remove work and remains usable after a failed import", async () => {
    const order: string[] = [];
    const a = manageAssets(async () => { order.push("start-a"); await Promise.resolve(); order.push("end-a"); });
    const b = manageAssets(async () => { order.push("b"); throw Error("Rejected"); });
    const c = manageAssets(async () => { order.push("c"); });
    await a; await expect(b).rejects.toThrow("Rejected"); await c; expect(order).toEqual(["start-a", "end-a", "b", "c"]);
  });
});

beforeEach(()=>installCosmeticProfile(188));
