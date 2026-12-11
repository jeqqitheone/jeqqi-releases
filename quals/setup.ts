import { afterEach, beforeEach, vi } from "vitest";
import { T0 } from "./fixtures.ts";

class MemoryStorage implements Storage {
  private items = new Map<string, string>();
  get length(): number { return this.items.size; }
  clear(): void { this.items.clear(); }
  getItem(key: string): string | null { return this.items.get(key) ?? null; }
  key(index: number): string | null { return [...this.items.keys()][index] ?? null; }
  removeItem(key: string): void { this.items.delete(key); }
  setItem(key: string, value: string): void { this.items.set(key, value); }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  vi.stubGlobal("localStorage", new MemoryStorage());
  vi.stubGlobal("sessionStorage", new MemoryStorage());
  // Browser/native quals use real Web Locks; this per-qual queue models them on Node versions without that API.
  const locks=new Map<string,Promise<unknown>>();
  vi.stubGlobal("navigator",Object.defineProperties(Object.create(globalThis.navigator??null),{locks:{value:{request:(name:string,callback:()=>unknown)=>{const next=(locks.get(name)??Promise.resolve()).then(callback);locks.set(name,next.then(()=>undefined,()=>undefined));return next;}},configurable:true}}));
  vi.stubGlobal("fetch", () => { throw new Error("Unexpected network access in timer quals"); });
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
