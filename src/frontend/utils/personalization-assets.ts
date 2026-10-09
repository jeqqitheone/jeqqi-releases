import { assertLocal } from "./local-records.ts";
import type { AssetRef } from "./personalization.ts";

export interface AssetRepository { get(id: string): Promise<Blob | undefined>; has(id: string): Promise<boolean>; put(id: string, blob: Blob): Promise<void>; keys(): Promise<string[]>; remove(id: string): Promise<void> }
const MAX_TOTAL = 64 * 1024 * 1024;
let database: Promise<IDBDatabase> | undefined;
function db(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("jeqqi-presentation-assets", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("media");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { database = undefined; reject(request.error); };
    request.onblocked = () => { database = undefined; reject(new Error("Unavailable")); };
  });
  return database;
}
async function operation<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("media", mode), request = action(transaction.objectStore("media"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request.error);
  });
}
export const assetRepository: AssetRepository = {
  get: id => operation("readonly", s => s.get(id)),
  has: async id => (await operation("readonly", s => s.count(id))) > 0,
  put: async (id, blob) => { await operation("readwrite", s => s.put(blob, id)); },
  keys: async () => (await operation("readonly", s => s.getAllKeys())).map(String),
  remove: async id => { await operation("readwrite", s => s.delete(id)); },
};
let management: Promise<unknown> = Promise.resolve();
export function manageAssets<T>(action: () => Promise<T>): Promise<T> {
  const result = management.then(action);
  management = result.then(() => undefined, () => undefined);
  return result;
}
const signature = (b: Uint8Array, text: string, start = 0) => [...text].every((c, i) => b[start + i] === c.charCodeAt(0));
export async function inspectAsset(file: File, kind: "image" | "audio"): Promise<{ ref: AssetRef; blob: Blob }> {
  assertLocal(file.size > 0 && file.size <= (kind === "image" ? 8 : 12) * 1024 * 1024 && file.name.length <= 255);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const formats = [
    { mime: "image/gif", ext: /\.gif$/i, valid: signature(bytes, "GIF87a") || signature(bytes, "GIF89a") },
    { mime: "image/png", ext: /\.png$/i, valid: bytes[0] === 137 && signature(bytes, "PNG\r\n\x1a\n", 1) },
    { mime: "image/jpeg", ext: /\.jpe?g$/i, valid: bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 },
    { mime: "image/webp", ext: /\.webp$/i, valid: signature(bytes, "RIFF") && signature(bytes, "WEBP", 8) },
    { mime: "audio/wav", ext: /\.wav$/i, valid: signature(bytes, "RIFF") && signature(bytes, "WAVE", 8) },
    { mime: "audio/mpeg", ext: /\.mp3$/i, valid: signature(bytes, "ID3") || (bytes[0] === 255 && (bytes[1] & 224) === 224) },
  ];
  const format = formats.find(f => f.mime.startsWith(`${kind}/`) && f.ext.test(file.name) && f.valid);
  assertLocal(format);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const id = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  return { ref: { id, name: file.name, mime: format.mime, size: file.size }, blob: new Blob([bytes], { type: format.mime }) };
}
export function validateMediaDimensions(width: number, height: number) { assertLocal(width > 0 && height > 0 && width <= 8192 && height <= 8192 && width * height <= 16000000); }
export function validateAudioDuration(seconds: number) { assertLocal(Number.isFinite(seconds) && seconds > 0 && seconds <= 120); }
export async function qualifyMedia(blob: Blob, kind: "image" | "audio"): Promise<void> {
  const url = URL.createObjectURL(blob);
  const media = kind === "image" ? new Image() : new Audio();
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Unavailable")), 10000);
      const done = () => {
        clearTimeout(timeout);
        try {
          kind === "image" ? validateMediaDimensions((media as HTMLImageElement).naturalWidth, (media as HTMLImageElement).naturalHeight) : validateAudioDuration((media as HTMLAudioElement).duration);
          resolve();
        } catch (error) { reject(error); }
      };
      media.addEventListener(kind === "image" ? "load" : "loadedmetadata", done, { once: true });
      media.addEventListener("error", () => { clearTimeout(timeout); reject(new Error("Unavailable")); }, { once: true });
      media.src = url;
      kind === "audio" && (media as HTMLAudioElement).load();
    });
  } finally { media.removeAttribute("src"); kind === "audio" && (media as HTMLAudioElement).load(); URL.revokeObjectURL(url); }
}
export async function importAsset(file: File, kind: "image" | "audio", repo = assetRepository, qualify = qualifyMedia): Promise<AssetRef> {
  const { ref, blob } = await inspectAsset(file, kind);
  const existing = await repo.get(ref.id);
  if (existing !== undefined) return ref;
  await qualify(blob, kind);
  const sizes = await Promise.all((await repo.keys()).map(async id => (await repo.get(id))!.size));
  assertLocal(sizes.reduce((a, b) => a + b, blob.size) <= MAX_TOTAL);
  await repo.put(ref.id, blob); return ref;
}
export async function pruneAssets(refs: AssetRef[], repo = assetRepository) {
  const keep = new Set(refs.map(a => a.id));
  await Promise.all((await repo.keys()).filter(id => !keep.has(id)).map(id => repo.remove(id)));
}
export async function assetUrl(ref: AssetRef, repo = assetRepository): Promise<string> {
  const blob = await repo.get(ref.id); assertLocal(blob && blob.size === ref.size && blob.type === ref.mime);
  return URL.createObjectURL(blob);
}
