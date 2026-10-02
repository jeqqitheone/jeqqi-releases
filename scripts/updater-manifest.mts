import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface ManifestInput {
  version: string;
  artifactPath: string;
  releaseUrl: string;
  notes?: string;
  pubDate?: string;
}
// Reads an already signed NSIS artifact; never builds, signs, uploads, or executes it.
export function createManifest({ version, artifactPath, releaseUrl, notes, pubDate }: ManifestInput) {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/, "Expected a semantic version.");
  const release = new URL(releaseUrl);
  assert.equal(release.protocol, "https:");
  assert.ok(!release.username && !release.password && !release.search && !release.hash);
  assert.ok(pubDate === undefined || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(pubDate) && Number.isFinite(Date.parse(pubDate))
    && new Date(`${pubDate.slice(0, 10)}T00:00:00Z`).toISOString().slice(0, 10) === pubDate.slice(0, 10), "Expected RFC3339 publication date.");
  const name = basename(artifactPath);
  assert.ok(name.endsWith(`_${version}_x64-setup.exe`), "Expected the Windows x86_64 NSIS installer for this version.");
  const bytes = readFileSync(artifactPath);
  assert.equal(bytes.subarray(0, 2).toString("ascii"), "MZ", "Expected a Windows executable artifact.");
  const signature = readFileSync(`${artifactPath}.sig`, "utf8").replace(/\r?\n$/, "");
  assert.ok(signature.length > 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(signature), "Expected signature content, not a path or URL.");
  const decoded = Buffer.from(signature, "base64");
  assert.equal(decoded.toString("base64"), signature, "Expected canonical base64 signature content.");
  assert.ok(decoded.toString("utf8").startsWith("untrusted comment: "), "Expected Tauri/minisign signature format.");
  return {
    version,
    ...(notes === undefined ? {} : { notes }),
    ...(pubDate === undefined ? {} : { pub_date: pubDate }),
    platforms: { "windows-x86_64": {
      url: `${releaseUrl.replace(/\/$/, "")}/${encodeURIComponent(name)}`,
      signature,
    } },
  };
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.ok(process.argv.length >= 5 && process.argv.length <= 7,
    "Usage: node scripts/updater-manifest.mts <HTTPS release asset base URL> <NSIS installer path> <output latest.json> [notes file] [RFC3339 date]");
  const [, , releaseUrl, artifactPath, outputPath, notesPath, pubDate] = process.argv;
  const config = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  assert.equal(config.identifier, "com.jeqqi.desktop");
  assert.equal(config.productName, "J.E.Q.Q.I.");
  assert.equal(config.bundle.createUpdaterArtifacts, true);
  const manifest = createManifest({ version: config.version, releaseUrl, artifactPath,
    notes: notesPath === undefined ? undefined : readFileSync(notesPath, "utf8"), pubDate });
  assert.notEqual(resolve(outputPath), resolve(artifactPath));
  assert.notEqual(resolve(outputPath), resolve(`${artifactPath}.sig`));
  assert.equal(basename(outputPath), "latest.json");
  writeFileSync(outputPath, JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
}
