import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface IdentityConfig {
  identifier: string;
  productName: string;
  mainBinaryName: string;
  bundle: { createUpdaterArtifacts: boolean };
  build: { devUrl: string; beforeDevCommand: string };
  app: {
    withGlobalTauri: boolean;
    windows: Array<Record<string, unknown>>;
    security: { devCsp: string };
    appDirectoriesOverride?: unknown;
  };
}

assert.equal(process.argv.length, 3, "Isolated commands accept only dev or build; extra flags are forbidden.");
const action = process.argv[2];
assert.ok(["dev", "build"].includes(action), "Expected dev or build.");
const root = fileURLToPath(new URL("../", import.meta.url));
const configPath = resolve(root, "src-tauri/tauri.dev.conf.json");
const production: IdentityConfig = JSON.parse(readFileSync(resolve(root, "src-tauri/tauri.conf.json"), "utf8"));
const dev: IdentityConfig = JSON.parse(readFileSync(configPath, "utf8"));

// Profile paths must retain Tauri's identifier-based defaults.
assert.deepEqual(Object.keys(dev).sort(), ["app", "build", "bundle", "identifier", "mainBinaryName", "productName"]);
assert.equal(dev.bundle.createUpdaterArtifacts, false, "Isolated builds must not produce signed production updater artifacts.");
assert.deepEqual(Object.keys(dev.app).sort(), ["security", "windows", "withGlobalTauri"]);
assert.equal(dev.app.withGlobalTauri,true);
assert.ok(!production.app.withGlobalTauri);
assert.deepEqual(dev.build, { devUrl: "http://127.0.0.1:1421", beforeDevCommand: "npm.cmd run dev -- --port 1421" });
assert.deepEqual(dev.app.security, { devCsp: production.app.security.devCsp.replaceAll(":1420", ":1421") });
for (const field of ["identifier", "productName", "mainBinaryName"] as const) {
  assert.equal(typeof dev[field], "string");
  assert.ok(dev[field].length > 0);
  assert.notEqual(dev[field], production[field], `Dev ${field} must differ from production.`);
}
assert.equal(dev.app.windows.length, 1);
assert.equal(production.app.windows.length, 1);
assert.equal(dev.app.windows[0].title, dev.productName);
assert.deepEqual({ ...dev.app.windows[0], title: production.app.windows[0].title }, production.app.windows[0]);
assert.ok(!Object.hasOwn(production.app, "appDirectoriesOverride"));
assert.ok(!Object.hasOwn(production.app.windows[0], "dataDirectory"));

// Ignore inherited config/artifact overrides so both commands always select the isolated identity and output directory.
const environment = Object.fromEntries(Object.entries(process.env)
  .filter(([key]) => !["TAURI_CONFIG", "CARGO_TARGET_DIR", "JEQQI_DEV_WALLET"].includes(key.toUpperCase())));
const result = spawnSync("cargo", ["tauri", action, "--config", configPath, "--", "--locked"], {
  cwd: root,
  stdio: "inherit",
  env: { ...environment, JEQQI_DEV_WALLET:"1", CARGO_TARGET_DIR: resolve(root, "src-tauri/target/isolated-dev") },
});
assert.ifError(result.error);
assert.notEqual(result.status, null, "Tauri ended without an exit status.");
process.exitCode = result.status!;
