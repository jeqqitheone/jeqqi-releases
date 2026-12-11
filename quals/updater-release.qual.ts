import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test, vi } from "vitest";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Update } from "@tauri-apps/plugin-updater";
import { tauriUpdater } from "../src/frontend/utils/updater.ts";
import { createManifest } from "../scripts/updater-manifest.mts";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), isTauri: vi.fn(() => false) }));
vi.mock("@tauri-apps/plugin-updater", () => ({ Update: vi.fn(function(metadata) { return { ...metadata, close: vi.fn(async () => {}) }; }) }));
const directories = new Set<string>();
afterEach(() => { for (const directory of directories) rmSync(directory, { recursive: true }); directories.clear(); });
function artifacts(version = "0.2.0") {
  const directory = mkdtempSync(join(tmpdir(), "jeqqi-updater-qual-")); directories.add(directory);
  const name = `J.E.Q.Q.I._${version}_x64-setup.exe`;
  const artifactPath = join(directory, name);
  writeFileSync(artifactPath, Buffer.from("MZinstaller-fixture"));
  const record = Buffer.alloc(74); record.write("ED");
  const signature = Buffer.from(`untrusted comment: signature fixture for format qual only\n${record.toString("base64")}\ntrusted comment: timestamp:0\tfile:${name}\tversion:${version}\n${Buffer.alloc(64).toString("base64")}\n`).toString("base64");
  writeFileSync(`${artifactPath}.sig`, signature + "\n");
  return { artifactPath, signature, version, releaseUrl: `https://github.com/jeqqitheone/jeqqi-releases/releases/download/v${version}` };
}

test("manifest uses the exact adjacent signature contents and encoded artifact name, deterministically", () => {
  const input = artifacts(); const manifest = createManifest({ ...input, notes: "Notes\nSecond line", pubDate: "2026-10-02T12:00:00Z" });
  expect(manifest).toEqual({ version: "0.2.0", notes: "Notes\nSecond line", pub_date: "2026-10-02T12:00:00Z",
    platforms: { "windows-x86_64": { url: `${input.releaseUrl}/J.E.Q.Q.I._0.2.0_x64-setup.exe`, signature: input.signature } } });
  expect(createManifest({ ...input, notes: "Notes\nSecond line", pubDate: "2026-10-02T12:00:00Z" })).toEqual(manifest);
});
test("optional notes and publication date are absent when not supplied", () => {
  const manifest = createManifest(artifacts());
  expect(manifest).not.toHaveProperty("notes"); expect(manifest).not.toHaveProperty("pub_date");
});
test.each(["http://example.com/releases", "https://user:secret@example.com/releases", "https://example.com/releases?key=secret"])("manifest rejects unsafe release URL %s", releaseUrl => {
  expect(() => createManifest({ ...artifacts(), releaseUrl })).toThrow();
});
test.each(["sig-file-path.sig", "https://example.com/signature.sig", ""])("signature path, URL, or empty content %s is rejected", content => {
  const input = artifacts(); writeFileSync(`${input.artifactPath}.sig`, content);
  expect(() => createManifest(input)).toThrow();
});
test.each(["0.02.0", "2.0", "0.2.0-invalid!"])("invalid semantic version %s is rejected", version => {
  expect(() => createManifest({ ...artifacts(), version })).toThrow();
});
test("wrong version or target artifact is rejected", () => {
  expect(() => createManifest({ ...artifacts(), version: "0.3.0" })).toThrow();
});
test("missing installer or signature fails instead of generating incomplete JSON", () => {
  const input = artifacts(); rmSync(input.artifactPath); expect(() => createManifest(input)).toThrow();
});
test("publication date must be RFC3339", () => {
  expect(() => createManifest({ ...artifacts(), pubDate: "Friday" })).toThrow();
  expect(() => createManifest({ ...artifacts(), pubDate: "2026-02-30T12:00:00Z" })).toThrow();
});
test("browser boundary never invokes native updater or pretends to have an installed version", async () => {
  vi.mocked(isTauri).mockReturnValue(false);
  expect(await tauriUpdater.info()).toEqual({ version: null, availability: "browser" });
  expect(invoke).not.toHaveBeenCalled();
});
test("native version and policy come from the application command", async () => {
  vi.mocked(isTauri).mockReturnValue(true);
  const info = { version: "1.0.8", availability: "dev" };
  vi.mocked(invoke).mockResolvedValue(info);
  expect(await tauriUpdater.info()).toEqual(info); expect(invoke).toHaveBeenCalledWith("updater_info");
});
test("official check uses a bounded timeout and accepts no update", async () => {
  vi.mocked(invoke).mockResolvedValue(null); expect(await tauriUpdater.check()).toBeNull();
  expect(invoke).toHaveBeenCalledWith("updater_check");
  expect(readFileSync(new URL("../src-tauri/src/updater.rs", import.meta.url), "utf8")).toContain("Duration::from_secs(30)");
});
test.each([
  { platforms: { "windows-x86_64": { url: "https://github.com/example/project/releases/download/v1/app.exe" } } },
  { url: "https://example.com/app.exe" },
])("official metadata with HTTPS artifact URLs retains the official handle", async rawJson => {
  const update = { rawJson, close: vi.fn() } as unknown as Update;
  vi.mocked(invoke).mockResolvedValue({ rawJson });
  vi.mocked(Update).mockImplementationOnce(function() { return update; });
  expect(await tauriUpdater.check()).toBe(update);
  expect(update.close).not.toHaveBeenCalled();
});
test.each([{ url: "http://example.com/app.exe" }, { url: "https://user:secret@example.com/app.exe" }, { platforms: {} }, { platforms: { "windows-x86_64": {} } }])("unsafe or incomplete manifest %j closes its resource and reports an error", async rawJson => {
  const update = { rawJson, close: vi.fn(async () => {}) } as unknown as Update;
  vi.mocked(invoke).mockResolvedValue({ rawJson });
  vi.mocked(Update).mockImplementationOnce(function() { return update; });
  await expect(tauriUpdater.check()).rejects.toThrow();
  expect(update.close).toHaveBeenCalledOnce();
});
test("production has a valid public key and authoritative endpoint, and Dev disables artifact signing", () => {
  const production = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  const dev = JSON.parse(readFileSync(new URL("../src-tauri/tauri.dev.conf.json", import.meta.url), "utf8"));
  expect(production.version).toBe("0.1.16");
  expect(production.bundle.createUpdaterArtifacts).toBe(true);
  expect(production.plugins.updater).toEqual({ pubkey: expect.any(String), endpoints: ["https://github.com/jeqqitheone/jeqqi-releases/releases/latest/download/latest.json"], requireSignedVersion: true, windows: { installMode: "passive" } });
  const key = production.plugins.updater.pubkey;
  expect(key.length).toBeGreaterThan(0);
  const boxed = Buffer.from(key, "base64");
  expect(boxed.toString("base64")).toBe(key);
  const record = boxed.toString("utf8").match(/^untrusted comment: minisign public key: ([0-9A-F]{16})\n([A-Za-z0-9+/]+={0,2})\n$/);
  expect(record).not.toBeNull();
  const bytes = Buffer.from(record![2], "base64");
  expect(bytes.toString("base64")).toBe(record![2]);
  expect(bytes.length).toBe(42);
  expect(bytes.subarray(0, 2).toString("ascii")).toBe("Ed");
  expect(bytes.readBigUInt64LE(2).toString(16).toUpperCase().padStart(16, "0")).toBe(record![1]);
  expect(dev.bundle.createUpdaterArtifacts).toBe(false);
});
test("permissions expose only the chosen updater, idle, resource close, Cold Turkey and native Salah methods", () => {
  const capability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/default.json", import.meta.url), "utf8"));
  expect(capability.permissions).toEqual(["allow-scheduled-activity-surface", "notification:default", "allow-work-protection", "allow-prayer-notification-status", "core:window:allow-request-user-attention", "core:event:allow-listen", "core:event:allow-unlisten", "allow-system-idle", "allow-updater-info", "allow-updater-check", "updater:allow-download", "updater:allow-install", "core:resources:allow-close", "allow-cold-turkey-info", "allow-cold-turkey-dev-control", "allow-salah-guard-get", "allow-salah-guard-begin", "allow-salah-guard-request-ack", "allow-salah-guard-complete", "allow-salah-guard-quit", "allow-salah-guard-dev", "allow-connections-oauth", "allow-connections-status", "allow-connections-configure", "allow-connections-connect-token", "allow-connections-disconnect", "allow-canvas-read", "allow-notion-read", "allow-google-identity", "allow-google-connect", "allow-cloud-backups"]);
  expect(capability).not.toHaveProperty("remote");
});

test("the documented manifest CLI runs in Node, reads the production version and refuses overwrite", () => {
  const input = artifacts("0.1.16");
  const directory = mkdtempSync(join(tmpdir(), "jeqqi-updater-cli-qual-")); directories.add(directory);
  const installer = join(directory, "J.E.Q.Q.I._0.1.16_x64-setup.exe");
  writeFileSync(installer, readFileSync(input.artifactPath));
  writeFileSync(`${installer}.sig`, input.signature);
  const output = join(directory, "latest.json");
  const args = [fileURLToPath(new URL("../scripts/updater-manifest.mts", import.meta.url)), "https://github.com/jeqqitheone/jeqqi-releases/releases/download/v0.1.16", installer, output];
  const result = spawnSync(process.execPath, args, { encoding: "utf8" });
  expect(result.status, result.stderr).toBe(0);
  const first = readFileSync(output, "utf8");
  expect(JSON.parse(first)).toMatchObject({ version: "0.1.16", platforms: { "windows-x86_64": { url: "https://github.com/jeqqitheone/jeqqi-releases/releases/download/v0.1.16/J.E.Q.Q.I._0.1.16_x64-setup.exe", signature: input.signature } } });
  expect(spawnSync(process.execPath, args, { encoding: "utf8" }).status).not.toBe(0);
  expect(readFileSync(output, "utf8")).toBe(first);
});

test.each([
  "https://github.com/other/repository/releases/download/v0.2.0",
  "https://github.com/jeqqitheone/jeqqi-releases/releases/download/v0.1.3",
  "https://github.com/jeqqitheone/jeqqi-releases/releases/latest/download",
  "https://example.com/releases/v0.2.0",
])("manifest rejects a wrong release repository or tag: %s", releaseUrl => {
  expect(() => createManifest({ ...artifacts(), releaseUrl })).toThrow();
});
test("manifest rejects another product's installer even with a matching version and target", () => {
  const input = artifacts();
  const artifactPath = join(input.artifactPath, "..", "Other_0.2.0_x64-setup.exe");
  writeFileSync(artifactPath, readFileSync(input.artifactPath));
  writeFileSync(`${artifactPath}.sig`, input.signature);
  expect(() => createManifest({ ...input, artifactPath })).toThrow();
});
test("missing adjacent signature fails without producing a manifest", () => {
  const input = artifacts(); rmSync(`${input.artifactPath}.sig`);
  expect(() => createManifest(input)).toThrow();
});
test.each([
  (text: string) => text.replace("version:0.2.0", "version:0.1.3"),
  (text: string) => text.replace("file:J.E.Q.Q.I._0.2.0_x64-setup.exe", "file:Other.exe"),
  (text: string) => text.replace("\tversion:0.2.0", ""),
  () => "untrusted comment: encrypted secret key\nPRIVATE-MATERIAL-QUAL-SENTINEL",
])("signature version, filename, and record structure are checked without echoing input", alter => {
  const input = artifacts();
  const content = alter(Buffer.from(input.signature, "base64").toString("utf8"));
  writeFileSync(`${input.artifactPath}.sig`, Buffer.from(content).toString("base64"));
  expect(() => createManifest(input)).toThrow();
  try { createManifest(input); } catch (error) {
    expect(String(error)).not.toContain(content);
    expect(String(error)).not.toContain("PRIVATE-MATERIAL-QUAL-SENTINEL");
  }
});
