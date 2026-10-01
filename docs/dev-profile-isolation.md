# J.E.Q.Q.I. Dev

| Identity | Production | Dev |
| --- | --- | --- |
| App name | J.E.Q.Q.I. | J.E.Q.Q.I. Dev |
| Tauri identifier | com.jeqqi.desktop | com.jeqqi.desktop.dev |
| Release executable | jeqqi.exe | jeqqi-dev.exe |
| Windows profile | `%LOCALAPPDATA%\com.jeqqi.desktop` | `%LOCALAPPDATA%\com.jeqqi.desktop.dev` |

Run these commands from the repository root:

The commands use Node's native `.mts` support (validated with Node 22.19.0) and the installed `cargo tauri` CLI.

```powershell
npm.cmd run tauri:dev:isolated
npm.cmd run tauri:build:isolated
npm.cmd run tauri:build
```

The first command launches current development source with Vite on port 1421 and the Dev identity. Production development retains port 1420. The second builds the isolated Dev release executable and NSIS installer. The third remains the production release build. The isolated commands accept no extra flags and reject identity collisions or shared profile overrides before invoking Tauri.

Dev artifacts live under `src-tauri/target/isolated-dev/release/`: `jeqqi-dev.exe` and `bundle/nsis/J.E.Q.Q.I. Dev_0.1.3_x64-setup.exe` at the current version. Production artifacts remain under `src-tauri/target/release/`. Dev uses `src-tauri/tauri.dev.conf.json` as a limited identity/window-title/development-server override of the unchanged production configuration. Its version, release CSP, and application behavior are inherited from production.

On Windows, [Tauri assigns the default WebView2 data directory to the application local-data directory](https://github.com/tauri-apps/tauri/blob/tauri-v2.12.0/crates/tauri/src/manager/webview.rs), which is [namespaced by the application identifier](https://v2.tauri.app/reference/javascript/api/namespacepath/#applocaldatadir). Neither configuration sets a custom WebView2 data directory or application-directory override. The different identifiers therefore select different WebView2 profiles, including localStorage and browser caches. Identical localStorage keys do not share data across these directories.

The isolated wrapper discards inherited `TAURI_CONFIG` and overrides `CARGO_TARGET_DIR`, preventing accidental reuse of production configuration or build artifacts. No production profile is inspected, copied, imported, migrated, or cleared. First use creates independent empty Dev data. Dev data persists between Dev launches, is disposable, and receives production data only through a backup you explicitly restore into Dev. Vite development and bundled release origins can retain separate data within the Dev profile.

The NSIS installer inherits current-user installation settings but uses the distinct Dev product name and executable. Its default installation directory, shortcuts, and product registration differ from production. Keep the Dev install destination separate when manually choosing an installation directory. Building the installer does not install it.

Before interacting with a native window, verify its title is **J.E.Q.Q.I. Dev**. Production retains its existing title. No frontend redesign or persistence logic is involved.
