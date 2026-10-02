import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const releaseRepository = "jeqqitheone/jeqqi-releases";
export const releaseEndpoint = `https://github.com/${releaseRepository}/releases/latest/download/latest.json`;
export const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const projectRoot = fileURLToPath(new URL("../", import.meta.url));

// Read the project's explicit TOML scalars; reject missing, duplicate, or unsupported declarations.
function scalar(table: string, field: string): string {
  const matches = [...table.matchAll(new RegExp(`^${field}\\s*=\\s*"([^"\\r\\n]+)"[ \\t]*(?:#.*)?$`, "gm"))];
  assert.equal(matches.length, 1, `Expected exactly one explicit Cargo ${field}.`);
  return matches[0][1];
}

// npm's package version is independent metadata; Tauri and the root Rust crate define the app release.
export function releaseVersion(root = projectRoot): string {
  const read = (path: string) => readFileSync(resolve(root, path), "utf8").replaceAll("\r\n", "\n");
  const version: unknown = JSON.parse(read("src-tauri/tauri.conf.json")).version;
  assert.ok(typeof version === "string", "Expected an explicit Tauri application version.");
  assert.match(version, semver, "Expected a semantic application version.");
  const sections = read("src-tauri/Cargo.toml").split(/^\[package\][ \t]*$/m);
  assert.equal(sections.length, 2, "Expected one Cargo package table.");
  const table = sections[1].split(/^\[/m)[0];
  const name = scalar(table, "name");
  assert.equal(name, "app", "Expected the J.E.Q.Q.I. app crate.");
  assert.equal(scalar(table, "version"), version, "Cargo and Tauri application versions disagree.");
  const locked = read("src-tauri/Cargo.lock").split(/^\[\[package\]\][ \t]*$/m).slice(1)
    .filter(block => scalar(block.split(/^\[/m)[0], "name") === name);
  assert.equal(locked.length, 1, "Expected one app package in Cargo.lock.");
  assert.equal(scalar(locked[0], "version"), version, "Cargo.lock and Tauri application versions disagree.");
  return version;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.ok(process.argv.length >= 2 && process.argv.length <= 3, "Usage: node scripts/release-version.mts [v<application-version>]");
  const version = releaseVersion();
  assert.equal(process.argv[2] ?? `v${version}`, `v${version}`, "GitHub release tag must match the application version.");
  console.log(version);
}
