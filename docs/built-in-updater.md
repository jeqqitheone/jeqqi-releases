# Built-in updater

This implementation adds manual signed updates inside Settings. Production remains at **0.1.3**. No release, signing key, production installer, version bump, GitHub secret, or remote push was created during this pass. The initial branch was `master` and the worktree was clean. No Git remote or `.github` workflow existed.

## Architecture and Settings

`src/frontend/utils/updater.ts` owns the updater state and one official update resource. `UpdatesSection.tsx` renders that state after Data Management in Settings. The updater does not import timer, task, productivity, wallet, history, backup, or persistence modules and does not read or write app storage. No data schema or migration changed.

Settings reads the installed application's version through `updater_info`, which returns Tauri's `app.package_info().version`, together with the native updater policy. No frontend version literal is used. Browser previews display an unavailable version and disabled controls.

Only **Check for Updates** performs an update check. Mounting Settings reads version/policy only. Checking disables repeated actions. A newer release shows its version and optional notes as ordinary React text, plus **Update Now** and **Later**. It never downloads before Update Now. The warning is exactly: “J.E.Q.Q.I. will close while the update is installed.” Progress is a real integer percentage when a positive content length is supplied; otherwise the progress element is indeterminate. Progress updates are limited to changed percentages or 100 ms intervals. Invalid progress is recorded as a local download failure and cannot proceed to installation.

Check, download/signature verification, install, version, and cleanup errors remain in the Updates section, with Retry. Retry after an update error first retries resource cleanup and then checks again; it does not blindly reuse a failed download. Retry after version detection failure retries version/policy discovery. Diagnostics retain the operation and sanitized exception text; URLs and long opaque signing/signature-like values are redacted. No raw manifest is logged.

The specification's exact English phrases are retained. New labels and diagnostics are Latin with a TODO, following AGENTS.md rule 13; the human must vet and translate those strings before release.

The boundary is injectable for deterministic quals. The production boundary uses the official Rust `UpdaterExt` check API through `updater_check`. Its reqwest client is configured with `https_only(true)`, including redirects and subsequent downloads. The resulting native `Update` resource is wrapped with the official JavaScript `Update` class; its `download`, `install`, and `close` methods perform the remaining operations. This small native check bridge exists because the JavaScript check function does not expose the HTTPS-only client configuration.

Only the local `main` window has permission for `updater_info`, `updater_check`, updater download/install, and resource close. The old idle permission is retained. Generic updater check, combined download/install, process, shell, filesystem, HTTP, and broad core permissions were not added. Requests use a 30-second check timeout and a 120-second download timeout. Only official Tauri code launches the installer.

## Resource ownership

Later closes the retained `Update` and clears the offer. A repeated check closes the previous resource before checking. Component unmount marks the service disposed, removes listeners, and closes the retained resource. When an operation is in flight, cleanup waits until it settles; a late check result is closed, and a completed download after disposal is closed without installation. `Update.close()` also releases any downloaded byte resource. A cleanup error remains visible while mounted and retains the handle for Retry. Cleanup failure after disposal is reported diagnostically. On Windows, successful install launches the installer and exits the process, so JavaScript may not run its post-install cleanup; process termination releases its resources.

## Windows installation

The production bundle still targets **NSIS**, with its established `currentUser` installation mode and offline WebView2 installer. Updater installation uses **passive** mode. The official 2.13.1 `install({ restartAfterInstall: true })` option adds NSIS restart behavior: the updater exits after launching the installer, and NSIS is asked to relaunch the installed application after success. No extra process plugin is needed. The restart request is supported by the inspected plugin/CLI sources, but actual signed installer execution and automatic return have not been exercised in this pass. This UI and release procedure target Windows x86_64; macOS/Linux would need their own release validation and relaunch handling.

## Production configuration and signing

`src-tauri/tauri.conf.json` contains:

```json
{
  "bundle": { "createUpdaterArtifacts": true },
  "plugins": {
    "updater": {
      "pubkey": "",
      "endpoints": [],
      "requireSignedVersion": true,
      "windows": { "installMode": "passive" }
    }
  }
}
```

The empty public key and endpoint list are deliberate pending values, not fabricated credentials or a live release destination. A production release registers the updater only when both are nonempty. Pending configuration leaves the app usable and update controls disabled. The native check command also rejects unavailable policy before accessing plugin state.

Native assertions reject insecure transport, invalid TLS certificates/hostnames, downgrade configuration, missing signed-version binding, and endpoints containing credentials, query parameters, or fragments. Artifact metadata is also required to use HTTPS without credentials, query parameters, or fragments. Tauri's default semantic-version comparison is retained: only newer versions are offered. Mandatory signature verification occurs during download, before install. `requireSignedVersion` additionally binds the manifest version to the signed artifact's trusted version comment, preventing an older signed artifact from being announced under a higher version. Use the inspected **Tauri CLI 2.12.0** or a compatible newer CLI that embeds the version when bundling; old signatures without version binding will be rejected.

### Manual key setup — do not run until the owner is ready

Generate the real key **outside this repository**. The following are future human-run PowerShell commands, not actions taken in this pass:

```powershell
$keyPath = Join-Path $env:USERPROFILE '.tauri\jeqqi-updater.key'
New-Item -ItemType Directory -Force -Path (Split-Path $keyPath) | Out-Null
cargo tauri signer generate -w $keyPath
```

Keep the private `.key` and its password in owner-controlled secure storage, with a secure backup. Losing the private key prevents future updates trusted by existing installations. Never place it in this repo, `.env`, source, configuration, documentation, logs, or uploaded release assets. Ignore rules cover `*.key` and `*.key.pub` as additional protection; location and handling remain the primary protection.

Place only the **contents** of the generated public `.key.pub` in `plugins.updater.pubkey`. Do not put a file path there. The public key is intentionally distributed in the application. No signing key was generated by this implementation. The nonfunctional strings in qual fixtures are confined to quals and cannot sign or verify an installer.

## Endpoint and release automation

No remote identifies an authoritative GitHub owner/repository. The owner must choose the real release repository. Its intended static endpoint is:

```text
https://github.com/<owner>/<repo>/releases/latest/download/latest.json
```

Replace the placeholders with that repository and add the resulting HTTPS URL to `plugins.updater.endpoints`. Do not ship placeholder URLs. The release assets must be publicly reachable without authentication. Both the manifest and installer URL must use HTTPS.

GitHub Actions automation is **deferred**, because no repository or existing workflow was available to integrate and validate. The deterministic local manifest helper is implemented now. A later narrowly scoped Windows workflow can build after an intentional version bump, supply `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` from GitHub Actions Secrets, and upload the NSIS installer, its `.sig`, and `latest.json`. The owner must authorize secrets/authentication and publishing separately. This pass does none of those actions.

## Future local production release steps

1. Vet/translate the new Latin UI copy. Configure the real public key and repository endpoint. Keep `requireSignedVersion: true` and the established production identifier/name.
2. Intentionally bump the application version in `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml` together. No version was bumped here. Run all quals, typecheck, frontend build, and Rust compile checks again.
3. In a private PowerShell session, set the signing environment variables. A `.env` file does not supply Tauri CLI signing. Do not echo the password or put it in a checked-in script.

```powershell
$keyPath = Join-Path $env:USERPROFILE '.tauri\jeqqi-updater.key'
$env:TAURI_SIGNING_PRIVATE_KEY = $keyPath
# Set TAURI_SIGNING_PRIVATE_KEY_PASSWORD privately to the key's password before building.
npm.cmd run tauri:build
```

4. The modern Tauri 2 Windows NSIS artifacts will be in `src-tauri/target/release/bundle/nsis/`: `J.E.Q.Q.I._<version>_x64-setup.exe` and the adjacent `J.E.Q.Q.I._<version>_x64-setup.exe.sig`. This project's bundle targets do not generate MSI files. No legacy updater ZIP is needed. The standalone release binary is `src-tauri/target/release/jeqqi.exe`. Build failure is expected without real signing setup; no production build was attempted here.
5. Create `latest.json` from that installer and its adjacent signature using the helper below. The helper does not build, sign, execute, authenticate, or upload anything.

```powershell
node scripts/updater-manifest.mts 'https://github.com/<owner>/<repo>/releases/download/v<version>' 'src-tauri/target/release/bundle/nsis/J.E.Q.Q.I._<version>_x64-setup.exe' 'latest.json' 'release-notes.md' '2026-10-02T16:00:00Z'
```

Replace every placeholder with the intentional release values. Notes file and RFC3339 publication date are optional; omit both to omit both fields. The helper reads the version from production Tauri configuration, asserts the artifact name matches that version and x64 NSIS, checks its executable header and adjacent signature format, and embeds the **signature content**, not the signature path. It preserves notes and rejects malformed/unsafe inputs instead of repairing them. The optional date is supplied explicitly, so output does not depend on the wall clock. It refuses to overwrite an existing `latest.json`. It does not cryptographically authenticate an arbitrary installer/signature pair; Tauri performs mandatory cryptographic verification when downloading.

The generated structure is:

```text
version
notes (optional)
pub_date (optional)
platforms.windows-x86_64.url
platforms.windows-x86_64.signature  ← contents of the adjacent .sig file
```

6. The owner publishes a GitHub Release with the NSIS `.exe`, adjacent `.sig`, and generated `latest.json`. The manifest's artifact URL must point to that release's exact installer asset. Verify the static endpoint and installer are accessible over HTTPS. Do not publish a manifest before its referenced asset is available.
7. Remove the signing environment variables from the shell after building:

```powershell
Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY
Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD
```

## Safe qualification and the first real in-app update

Production remains `J.E.Q.Q.I.` / `com.jeqqi.desktop`. Isolated Dev remains `J.E.Q.Q.I. Dev` / `com.jeqqi.desktop.dev` / `jeqqi-dev`, port 1421 and its separate identifier-scoped WebView2 profile. The wrapper retains its config/artifact override protections and additionally asserts that Dev disables updater artifact generation. Dev inherits the version and public production configuration, but **never registers the updater plugin**, even in a release-mode Dev build. Debug builds are also disabled regardless of identity. No frontend action can enable this native policy. Dev has no update-check/download/install option to enable. Direct native checks are rejected, and updater install commands are absent. Qual injection exercises update states without network access or native installation.

Use only `npm.cmd run tauri:dev:isolated` for routine runtime work. Do not change its identity to test a real update. A real installer qualification requires a **disposable Windows VM or Windows Sandbox**, without access to the host production profile or installation, after the owner authorizes the release/signing setup.

**The current installed production 0.1.3 has no updater.** It cannot discover its first updater-enabled release. Manually install an intentionally versioned updater-enabled baseline in the disposable environment first (for example a future 0.1.4), then publish a newer signed build (for example a future 0.1.5) with the same key and identifier. From the baseline, use Settings → Check for Updates → Update Now. Verify signature rejection with a corrupted artifact, no-update behavior, offline/retry behavior, passive installer progress, app closure, restart into the newer version, and retention of seeded tasks, timer state, wallet/manual ledger, history, Behavior Days, check-ins, settings, backup/import data. Stop the test if it targets the host installation or profile. No such two-version test was run here.

Rollback does not use the updater to install an older version. Keep downgrade behavior disabled. Ship a forward-version repair release signed with the original key. Any manual rollback should be an owner-controlled installer decision, with a backup and separate data-compatibility assessment. No rollback/migration logic was added.

## Validation record

Initial inspection covered branch, clean worktree, dependencies, both Tauri configurations, permissions/capabilities, Settings, isolated wrapper, remotes, and absent workflows. All 543 existing JavaScript quals remain present; only the expected Dev config key list was extended to assert signing is disabled. New quals exercise version rendering, manual-only behavior, no update, metadata/notes, Later, retry, duplicate prevention, real/indeterminate progress, error paths, unavailable policy, resource cleanup, manifest construction, and unsafe metadata rejection. Native quals cover policy and unavailable-command rejection.

Final results on 2026-10-02:

| Check | Result |
| --- | --- |
| All JavaScript quals | 598 passed across 23 files: 543 existing + 55 new |
| All Rust quals | 10 passed: 3 existing + 7 new; binary/doc qual targets also passed |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run build` | Passed; frontend assets only |
| `cargo check --manifest-path src-tauri/Cargo.toml --locked` | Passed |
| `npm.cmd run tauri:dev:isolated` | Compiled and launched `target/isolated-dev/debug/app.exe`; exact executable path verified |
| `npm.cmd audit` | Zero vulnerabilities |
| Manifest CLI qualification | Actual Node 22 execution passed, configuration version read correctly, overwrite refused |
| `git diff --check` | Passed |
| Existing comment comparison | Content and spacing preserved; Git CRLF checkout conversion accounted for |

Signed installation and restart remain unverified because this task explicitly stops before keys, production installers, releases, and publication. Native visual inspection was attempted with the computer-use skill, but its native pipe was unavailable (`os error 2`). The isolated Dev compile/launch and deterministic rendered-component quals are available evidence; a native Settings screenshot is not. Native compilation reports the existing nonfatal home-path canonicalization warning; Dev logs also contain Twind warnings for existing CSS class names. These did not fail the requested checks and were outside this feature's scope.

## Files and remaining owner decisions

The final worktree contains 22 changed/new files, uncommitted:

```text
.gitignore
package.json
package-lock.json
quals/profile-isolation.qual.ts
quals/updater.qual.tsx                        (new)
quals/updater-release.qual.ts                 (new)
scripts/tauri-isolated.mts
scripts/updater-manifest.mts                  (new)
src-tauri/Cargo.toml
src-tauri/Cargo.lock
src-tauri/build.rs
src-tauri/capabilities/default.json
src-tauri/permissions/autogenerated/updater_info.toml   (new)
src-tauri/permissions/autogenerated/updater_check.toml  (new)
src-tauri/src/lib.rs
src-tauri/src/updater.rs                      (new)
src-tauri/tauri.conf.json
src-tauri/tauri.dev.conf.json
src/frontend/settings.tsx
src/frontend/components/UpdatesSection.tsx    (new)
src/frontend/utils/updater.ts                 (new)
docs/built-in-updater.md                      (new)
```

JavaScript and Rust updater dependencies are both pinned to **2.13.1**. The Rust plugin enables rustls TLS and system-proxy support, without legacy ZIP support. No companion plugin was added. No existing human-written comment content was changed. No main workspace, accounting, timer, wallet, task, analytics, history, or persistence source was edited.

Still manual: translate/vet copy; select the authoritative release repository; generate and securely retain the private key outside the repo; add its real public key and HTTPS endpoint; intentionally version/build/sign two release candidates; qualify the bootstrap and update in a disposable environment; authorize publication and any future CI secrets/workflow; then distribute the first updater-enabled baseline through a manual installer.

## Conditional branch inventory

The new source contains 16 explicit `if` statements. Each has a specific boundary or lifecycle purpose:

1. Frontend `invariant`: reject invalid metadata/progress assertions.
2. Boundary `info`: browser operation returns an unavailable policy without invoking native commands.
3. Boundary `check`: a null native result means no update resource exists.
4. Service `publish`: a disposed owner cannot publish into an unmounted UI.
5. Service `run`: duplicate or disposed operations cannot start.
6. Service `run` finally: a disposed owner closes a late resource after busy work settles.
7. Service `check`: unavailable native policy cannot start a check.
8. Service `check` result: a null update is the up-to-date state.
9. Service `install`: unavailable native policy cannot start a download/install.
10. Progress publication: publish only changed percentages or after 100 ms.
11. Download completion: a captured callback validation error prevents installation.
12. Download completion: disposal prevents installation after an in-flight download.
13. Service `dispose`: an idle owner closes immediately; busy work performs cleanup after settling.
14. Native `setup`: register the plugin only for a configured production release.
15. Native `require_ready`: reject unavailable checks before accessing absent plugin state.
16. Manifest helper entry: execute the CLI only when invoked directly, not imported by quals.

UI visibility/disabled states and the native policy table are expressed directly from the state rather than alternate pages or additional settings.

## Official references

- [Tauri 2 updater setup, signing, artifacts and passive installation](https://v2.tauri.app/plugin/updater/)
- [Updater 2.13.1 Rust API](https://docs.rs/tauri-plugin-updater/2.13.1/tauri_plugin_updater/)
- [Updater configuration, including signed-version binding](https://docs.rs/tauri-plugin-updater/2.13.1/tauri_plugin_updater/struct.Config.html)
- [Official JavaScript updater API](https://v2.tauri.app/reference/javascript/updater/)
