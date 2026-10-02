import { invoke, isTauri } from "@tauri-apps/api/core";
import { Update, type DownloadEvent } from "@tauri-apps/plugin-updater";

export interface UpdaterInfo {
  version: string | null;
  availability: "ready" | "dev" | "pending" | "browser";
}
export interface UpdateHandle {
  version: string;
  body?: string | null;
  download: (events: (event: DownloadEvent) => void, options?: { timeout: number }) => Promise<void>;
  install: (options: { restartAfterInstall: boolean }) => Promise<void>;
  close: () => Promise<void>;
}
export interface UpdaterBoundary {
  info: () => Promise<UpdaterInfo>;
  check: () => Promise<UpdateHandle | null>;
}
type Phase = "version" | "check" | "download" | "install" | "cleanup";
export interface UpdaterState {
  status: "loading" | "idle" | "disabled" | "checking" | "current" | "available" | "downloading" | "installing" | "installed" | "error";
  info: UpdaterInfo | null;
  availableVersion: string | null;
  notes: string;
  percent: number | null;
  errorPhase: Phase | null;
}
export const initialUpdaterState: UpdaterState = {
  status: "loading", info: null, availableVersion: null, notes: "", percent: null, errorPhase: null,
};
function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function httpsArtifact(value: unknown): void {
  invariant(typeof value === "string", "Missing updater artifact URL");
  const url = new URL(value);
  invariant(url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash,
    "Updater artifact must use HTTPS without credentials, query or fragment");
}
export const tauriUpdater: UpdaterBoundary = {
  async info() {
    if (!isTauri()) return { version: null, availability: "browser" };
    return invoke<UpdaterInfo>("updater_info");
  },
  async check() {
    const metadata = await invoke<ConstructorParameters<typeof Update>[0] | null>("updater_check");
    if (metadata === null) return null;
    const update = new Update(metadata);
    try {
      const manifest = update.rawJson;
      const urls = Object.hasOwn(manifest, "platforms")
        ? Object.values(manifest.platforms as Record<string, { url: unknown }>).map(platform => platform.url)
        : [manifest.url];
      invariant(urls.length > 0, "Missing updater platforms");
      urls.forEach(httpsArtifact);
      return update;
    } catch (error) {
      await update.close();
      throw error;
    }
  },
};

// Diagnostics retain the operation and exception text, but never print URLs or opaque key/signature material.
function report(phase: Phase, error: unknown): void {
  const text = String(error).replace(/https?:\/\/[^\s"'<>]+/gi, "[URL]").replace(/[A-Za-z0-9+/=_-]{64,}/g, "[REDACTED]");
  console.error(`Updater ${phase}: ${text.slice(0, 2000)}`);
}

// One service owns one update resource. Busy work keeps ownership until it settles, including after unmount.
export class UpdaterService {
  snapshot: UpdaterState = initialUpdaterState;
  private listeners = new Set<(state: UpdaterState) => void>();
  private update: UpdateHandle | null = null;
  private busy = false;
  private disposed = false;
  constructor(private boundary: UpdaterBoundary) {}
  subscribe = (listener: (state: UpdaterState) => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private publish(patch: Partial<UpdaterState>): void {
    if (this.disposed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener(this.snapshot);
  }
  private async release(): Promise<void> {
    await this.update?.close();
    this.update = null;
  }
  private async run(phase: Phase, operation: (setPhase: (phase: Phase) => void) => Promise<void>): Promise<void> {
    if (this.busy || this.disposed) return;
    this.busy = true;
    let currentPhase = phase;
    try {
      await operation(next => { currentPhase = next; });
    } catch (error) {
      report(currentPhase, error);
      this.publish({ status: "error", errorPhase: currentPhase });
    } finally {
      this.busy = false;
      if (this.disposed) {
        try { await this.release(); } catch (error) { report("cleanup", error); }
      }
    }
  }
  initialize = (): Promise<void> => this.run("version", async () => {
    this.publish({ status: "loading", errorPhase: null });
    const info = await this.boundary.info();
    invariant(["ready", "dev", "pending", "browser"].includes(info.availability), "Invalid updater policy");
    invariant(info.availability === "browser" || typeof info.version === "string" && info.version.length > 0, "Missing installed version");
    this.publish({ info, status: info.availability === "ready" ? "idle" : "disabled" });
  });
  check = (): Promise<void> => {
    if (this.snapshot.info?.availability !== "ready") return Promise.resolve();
    return this.run("cleanup", async setPhase => {
      this.publish({ status: "checking", availableVersion: null, notes: "", percent: null, errorPhase: null });
      await this.release();
      setPhase("check");
      this.update = await this.boundary.check();
      if (this.update === null) { this.publish({ status: "current" }); return; }
      invariant(typeof this.update.version === "string" && this.update.version.length > 0, "Missing available version");
      invariant(this.update.body == null || typeof this.update.body === "string", "Invalid release notes");
      this.publish({ status: "available", availableVersion: this.update.version, notes: this.update.body ?? "" });
    });
  };
  later = (): Promise<void> => this.run("cleanup", async () => {
    await this.release();
    this.publish({ status: "idle", availableVersion: null, notes: "", percent: null, errorPhase: null });
  });
  install = (): Promise<void> => {
    if (this.snapshot.info?.availability !== "ready") return Promise.resolve();
    return this.run("download", async setPhase => {
      invariant(this.snapshot.status === "available" && this.update !== null, "No update selected");
      const update = this.update;
      let downloaded = 0;
      let total: number | null = null;
      let publishedAt = Date.now();
      let progressError: unknown = null;
      this.publish({ status: "downloading", percent: null, errorPhase: null });
      await update.download(event => {
        try {
        switch (event.event) {
          case "Started": {
            const length = event.data.contentLength;
            invariant(length === undefined || Number.isSafeInteger(length) && length >= 0, "Invalid update content length");
            total = length === undefined || length === 0 ? null : length;
            this.publish({ percent: total === null ? null : 0 });
            break;
          }
          case "Progress": {
            invariant(Number.isSafeInteger(event.data.chunkLength) && event.data.chunkLength >= 0, "Invalid update chunk length");
            downloaded += event.data.chunkLength;
            const percent = total === null ? null : Math.floor(downloaded / total * 100);
            invariant(percent === null || percent <= 100, "Download exceeds announced content length");
            if (percent !== this.snapshot.percent || Date.now() - publishedAt >= 100) {
              publishedAt = Date.now(); this.publish({ percent });
            }
            break;
          }
          case "Finished": break;
        }
        } catch (error) { progressError = error; }
      }, { timeout: 120_000 });
      if (progressError !== null) throw progressError;
      if (this.disposed) return;
      setPhase("install");
      this.publish({ status: "installing" });
      await update.install({ restartAfterInstall: true });
      setPhase("cleanup");
      await this.release();
      this.publish({ status: "installed", availableVersion: null, notes: "" });
    });
  };
  retry = (): Promise<void> => this.snapshot.errorPhase === "version" ? this.initialize() : this.check();
  dispose = async (): Promise<void> => {
    this.disposed = true;
    this.listeners.clear();
    if (!this.busy) {
      try { await this.release(); } catch (error) { report("cleanup", error); }
    }
  };
}
