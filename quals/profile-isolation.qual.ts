import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("node:child_process", () => ({ spawnSync: vi.fn(() => ({ status: 0 })) }));
vi.mock("node:fs", async importOriginal => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return { ...actual, readFileSync: vi.fn(actual.readFileSync) };
});
const root = fileURLToPath(new URL("../", import.meta.url));
const json = (path: string) => JSON.parse(readFileSync(resolve(root, path), "utf8"));
const production = json("src-tauri/tauri.conf.json");
const dev = () => json("src-tauri/tauri.dev.conf.json");
const originalArgv = process.argv;
const originalExitCode = process.exitCode;
beforeEach(() => { vi.resetModules(); vi.mocked(spawnSync).mockClear(); });
afterEach(() => { process.argv = originalArgv; process.exitCode = originalExitCode; vi.unstubAllEnvs(); });

test("production keeps its established app identity and profile defaults", () => {
  expect(production).toMatchObject({ identifier: "com.jeqqi.desktop", productName: "J.E.Q.Q.I.", mainBinaryName: "jeqqi",
    bundle: { active: true, targets: ["nsis"], windows: { nsis: { installMode: "currentUser" }, webviewInstallMode: { type: "offlineInstaller" } } },
    build: { frontendDist: "../src/frontend/dist", devUrl: "http://127.0.0.1:1420", beforeDevCommand: "npm.cmd run dev", beforeBuildCommand: "npm.cmd run release:prepare" },
  });
  expect(production.app).not.toHaveProperty("appDirectoriesOverride");
  expect(production.app.windows).toHaveLength(1);
  expect(production.app.windows[0]).not.toHaveProperty("dataDirectory");
});

test("Dev uses a different identifier, product name, and executable", () => {
  expect(dev()).toMatchObject({ identifier: "com.jeqqi.desktop.dev", productName: "J.E.Q.Q.I. Dev", mainBinaryName: "jeqqi-dev" });
  for (const field of ["identifier", "productName", "mainBinaryName"]) expect(dev()[field]).not.toBe(production[field]);
});

test("Dev overrides identity, title, development server and qualification SDK while retaining identifier-scoped storage", () => {
  const override = dev();
  expect(Object.keys(override).sort()).toEqual(["app", "build", "bundle", "identifier", "mainBinaryName", "productName"]);
  expect(override.bundle).toEqual({ createUpdaterArtifacts: false });
  expect(Object.keys(override.app).sort()).toEqual(["security", "windows", "withGlobalTauri"]);
  expect(override.app.withGlobalTauri).toBe(true);
  expect(production.app.withGlobalTauri ?? false).toBe(false);
  expect(override.app.windows).toHaveLength(1);
  expect(override.app.windows[0].title).toBe("J.E.Q.Q.I. Dev");
  expect({ ...override.app.windows[0], title: production.app.windows[0].title }).toEqual(production.app.windows[0]);
});

test("Dev serves current source on its own port with matching hot-reload CSP", () => {
  expect(dev().build).toEqual({ devUrl: "http://127.0.0.1:1421", beforeDevCommand: "npm.cmd run dev -- --port 1421" });
  expect(dev().app.security).toEqual({ devCsp: production.app.security.devCsp.replaceAll(":1420", ":1421") });
});

test("production commands continue using the base configuration", () => {
  const scripts = json("package.json").scripts;
  expect(scripts["tauri:dev"]).toBe("cargo tauri dev");
  expect(scripts["tauri:build"]).toBe("cargo tauri build");
  expect(scripts.build).toBe("npm run quals:language && vite build --config vite.config.mts");
});

test.each(["dev", "build"])("isolated %s uses the Dev config and a separate artifact directory", async action => {
  expect(json("package.json").scripts[`tauri:${action}:isolated`]).toBe(`node scripts/tauri-isolated.mts ${action}`);
  vi.stubEnv("TAURI_CONFIG", JSON.stringify({ identifier: production.identifier }));
  vi.stubEnv("CARGO_TARGET_DIR", resolve(root, "src-tauri/target"));
  vi.stubEnv("JEQQI_DEV_WALLET", "0");
  process.argv = ["node", "tauri-isolated.mts", action];
  await import("../scripts/tauri-isolated.mts");
  expect(spawnSync).toHaveBeenCalledExactlyOnceWith("cargo", ["tauri", action, "--config",
    resolve(root, "src-tauri/tauri.dev.conf.json"), "--", "--locked"], {
    cwd: root, stdio: "inherit", env: expect.objectContaining({ JEQQI_DEV_WALLET:"1", CARGO_TARGET_DIR: resolve(root, "src-tauri/target/isolated-dev") }),
  });
  expect(vi.mocked(spawnSync).mock.calls[0][2]!.env).not.toHaveProperty("TAURI_CONFIG");
});

test.each(["identifier", "productName", "mainBinaryName"])("a Dev %s collision fails before invoking Tauri", async field => {
  const override = { ...dev(), [field]: production[field] };
  vi.mocked(readFileSync).mockReturnValueOnce(JSON.stringify(production)).mockReturnValueOnce(JSON.stringify(override));
  process.argv = ["node", "tauri-isolated.mts", "dev"];
  await expect(import("../scripts/tauri-isolated.mts")).rejects.toThrow();
  expect(spawnSync).not.toHaveBeenCalled();
});

test("extra arguments cannot override the Dev config", async () => {
  process.argv = ["node", "tauri-isolated.mts", "dev", "--config", "src-tauri/tauri.conf.json"];
  await expect(import("../scripts/tauri-isolated.mts")).rejects.toThrow();
  expect(spawnSync).not.toHaveBeenCalled();
});

test.each(["dataDirectory", "appDirectoriesOverride"])("shared %s overrides are rejected before native launch", async field => {
  const override = structuredClone(dev());
  const destination = field === "dataDirectory" ? override.app.windows[0] : override.app;
  destination[field] = "shared-profile";
  vi.mocked(readFileSync).mockReturnValueOnce(JSON.stringify(production)).mockReturnValueOnce(JSON.stringify(override));
  process.argv = ["node", "tauri-isolated.mts", "dev"];
  await expect(import("../scripts/tauri-isolated.mts")).rejects.toThrow();
  expect(spawnSync).not.toHaveBeenCalled();
});
