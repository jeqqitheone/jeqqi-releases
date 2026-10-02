import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { releaseEndpoint, releaseRepository, releaseVersion, semver } from "./release-version.mts";

interface ManifestInput {
  version: string;
  artifactPath: string;
  releaseUrl: string;
  notes?: string;
  pubDate?: string;
}
// Reads an already signed NSIS artifact; never builds, signs, uploads, or executes it.
export function createManifest({ version, artifactPath, releaseUrl, notes, pubDate }: ManifestInput) {
  assert.match(version, semver, "Expected a semantic version.");
  const release = new URL(releaseUrl);
  assert.equal(release.protocol, "https:");
  assert.ok(!release.username && !release.password && !release.search && !release.hash);
  assert.ok(releaseUrl === `https://github.com/${releaseRepository}/releases/download/v${version}`,
    "Expected the authoritative release repository and matching v<application-version> tag.");
  assert.ok(pubDate === undefined || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(pubDate) && Number.isFinite(Date.parse(pubDate))
    && new Date(`${pubDate.slice(0, 10)}T00:00:00Z`).toISOString().slice(0, 10) === pubDate.slice(0, 10), "Expected RFC3339 publication date.");
  const name = basename(artifactPath);
  assert.equal(name, `J.E.Q.Q.I._${version}_x64-setup.exe`, "Expected the production Windows x86_64 NSIS installer for this version.");
  const bytes = readFileSync(artifactPath);
  assert.equal(bytes.subarray(0, 2).toString("ascii"), "MZ", "Expected a Windows executable artifact.");
  const signature = readFileSync(`${artifactPath}.sig`, "utf8").replace(/\r?\n$/, "");
  assert.ok(signature.length > 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(signature), "Expected signature content, not a path or URL.");
  const decoded = Buffer.from(signature, "base64");
  assert.ok(decoded.toString("base64") === signature, "Expected canonical base64 signature content.");
  assert.ok(decoded.toString("utf8").startsWith("untrusted comment: "), "Expected Tauri/minisign signature format.");
  const record = decoded.toString("utf8").match(/^untrusted comment: [^\r\n]*\r?\n([A-Za-z0-9+/]+={0,2})\r?\ntrusted comment: ([^\r\n]+)\r?\n([A-Za-z0-9+/]+={0,2})\r?\n?$/);
  assert.ok(record, "Expected a complete Tauri/minisign signature, never signing-key material.");
  const signed = Buffer.from(record[1], "base64");
  assert.ok(signed.length === 74 && /^E[Dd]$/.test(signed.subarray(0, 2).toString("ascii"))
    && Buffer.from(record[3], "base64").length === 64, "Expected minisign signature records.");
  const fields = record[2].split("\t");
  assert.ok(fields.length === 3 && /^timestamp:\d+$/.test(fields[0])
    && fields[1] === `file:${name}` && fields[2] === `version:${version}`,
    "Signature must bind the expected artifact filename and application version.");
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
  assert.ok(JSON.stringify(config.plugins.updater.endpoints) === JSON.stringify([releaseEndpoint]), "Expected the configured production release endpoint.");
  assert.equal(config.plugins.updater.requireSignedVersion, true);
  const manifest = createManifest({ version: releaseVersion(), releaseUrl, artifactPath,
    notes: notesPath === undefined ? undefined : readFileSync(notesPath, "utf8"), pubDate });
  assert.notEqual(resolve(outputPath), resolve(artifactPath));
  assert.notEqual(resolve(outputPath), resolve(`${artifactPath}.sig`));
  assert.equal(basename(outputPath), "latest.json");
  writeFileSync(outputPath, JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
}
