import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { releaseVersion } from "../scripts/release-version.mts";

const directories = new Set<string>();
afterEach(() => { for (const directory of directories) rmSync(directory, { recursive: true }); directories.clear(); });
function project() {
  const root = mkdtempSync(join(tmpdir(), "jeqqi-version-qual-")); directories.add(root);
  mkdirSync(join(root, "src-tauri"));
  writeFileSync(join(root, "src-tauri/tauri.conf.json"), JSON.stringify({ version: "0.1.3" }));
  writeFileSync(join(root, "src-tauri/Cargo.toml"), '[package]\nname = "app"\nversion = "0.1.3"\n\n[dependencies]\nother = "9.9.9"\n');
  writeFileSync(join(root, "src-tauri/Cargo.lock"), 'version = 4\n\n[[package]]\nname = "other"\nversion = "9.9.9"\n\n[[package]]\nname = "app"\nversion = "0.1.3"\n');
  writeFileSync(join(root, "package.json"), '{"version":"1.0.0"}');
  return root;
}
test("Tauri is authoritative; matching Cargo versions permit independent npm metadata", () => {
  expect(releaseVersion(project())).toBe("0.1.3");
});
test.each(["Cargo.toml", "Cargo.lock"])("a mismatched %s app version fails", file => {
  const root = project(); const path = join(root, "src-tauri", file);
  writeFileSync(path, readFileSync(path, "utf8").replace('version = "0.1.3"', 'version = "0.1.4"'));
  expect(() => releaseVersion(root)).toThrow(/version/i);
});
test.each(["0.01.3", "1.3", "", 13, null])("invalid Tauri version %j fails", version => {
  const root = project(); writeFileSync(join(root, "src-tauri/tauri.conf.json"), JSON.stringify({ version }));
  expect(() => releaseVersion(root)).toThrow();
});
test.each(["Cargo.toml", "Cargo.lock"])("missing or ambiguous app metadata in %s fails", file => {
  const root = project(); const path = join(root, "src-tauri", file); const text = readFileSync(path, "utf8");
  writeFileSync(path, text.replace('name = "app"', 'name = "different"'));
  expect(() => releaseVersion(root)).toThrow();
  writeFileSync(path, text + text);
  expect(() => releaseVersion(root)).toThrow();
});
test("version CLI validates the exact v<app-version> release tag", () => {
  const script = fileURLToPath(new URL("../scripts/release-version.mts", import.meta.url));
  const version = releaseVersion();
  const valid = spawnSync(process.execPath, [script, `v${version}`], { encoding: "utf8" });
  expect(valid.status, valid.stderr).toBe(0);
  expect(valid.stdout.trim()).toBe(version);
  for (const tag of [version, "v0.1.5", "v0.1.6", "v0.1.7", "v0.1.8", "v0.1.9", "v1.0.0", `v${version}-extra`]) {
    expect(spawnSync(process.execPath, [script, tag], { encoding: "utf8" }).status).not.toBe(0);
  }
});
test("production and direct Tauri builds run validation before frontend compilation", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const config = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  expect(config.build.beforeBuildCommand).toBe("npm.cmd run release:prepare");
  expect(pkg.scripts["release:prepare"]).toBe("npm run release:validate && npm run build");
  expect(pkg.scripts["release:validate"]).toBe("node scripts/release-version.mts");
});
test("the manifest CLI refuses inconsistent application versions before writing output", () => {
  const root = project(); mkdirSync(join(root, "scripts"));
  for (const file of ["release-version.mts", "updater-manifest.mts"]) {
    writeFileSync(join(root, "scripts", file), readFileSync(new URL(`../scripts/${file}`, import.meta.url)));
  }
  const config = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  writeFileSync(join(root, "src-tauri/tauri.conf.json"), JSON.stringify({ ...config, version: "0.1.4" }));
  const output = join(root, "latest.json");
  const result = spawnSync(process.execPath, [join(root, "scripts/updater-manifest.mts"),
    "https://github.com/jeqqitheone/jeqqi-releases/releases/download/v0.1.4", join(root, "J.E.Q.Q.I._0.1.4_x64-setup.exe"), output], { encoding: "utf8" });
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain("Cargo and Tauri application versions disagree");
  expect(() => readFileSync(output)).toThrow();
});
