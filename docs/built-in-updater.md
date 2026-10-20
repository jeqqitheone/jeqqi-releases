# Built-in updater

Current owner-local preparation: [v0.1.11](v0.1.11-local-preparation.md). The older candidate sections below are retained as historical records.

The installed local production candidate is **0.1.9**. Source is prepared as **0.1.10**, expected tag **v0.1.10**. The asset-only host is **jeqqitheone/jeqqi-releases**. Production identity, public key and endpoint remain unchanged. The owner-local signed candidate build is prepared separately; the agent does not execute it. Installation, tagging, pushing and publication are not authorized by this preparation step.

## Architecture and Settings

`src/frontend/utils/updater.ts` owns the updater state and one official update resource. `UpdatesSection.tsx` renders that state in the Updates card of the Settings workspace. The updater does not import timer, task, productivity, wallet, history, backup, or persistence modules and does not read or write app storage. No data schema or migration changed.

Settings reads the installed application's version through `updater_info`, which returns Tauri's `app.package_info().version`, together with the native updater policy. No frontend version literal is used. Browser previews display an unavailable version and disabled controls.

Only **Check for Updates** performs an update check. Mounting Settings reads version/policy only. Checking disables repeated actions. A newer release shows its version and optional notes as ordinary React text, plus **Update Now** and **Later**. It never downloads before Update Now. The warning is exactly: “J.E.Q.Q.I. will close while the update is installed.” Progress is a real integer percentage when a positive content length is supplied; otherwise the progress element is indeterminate. Progress updates are limited to changed percentages or 100 ms intervals. Invalid progress is recorded as a local download failure and cannot proceed to installation.

Check, download/signature verification, install, version, and cleanup errors remain in the Updates section, with Retry. Retry after an update error first retries resource cleanup and then checks again; it does not blindly reuse a failed download. Retry after version detection failure retries version/policy discovery. Diagnostics retain the operation and sanitized exception text; URLs and long opaque signing/signature-like values are redacted. No raw manifest is logged.

The specification's exact English phrases are retained. The owner explicitly authorized English translation of active Latin during the Settings/toast/language polish pass. Updater status, availability/error explanations, new-version label, and release-notes heading now use English. Existing human-written TODO comments remain verbatim; arbitrary release notes and persisted historical data are not translated or rewritten.

The boundary is injectable for deterministic quals. The production boundary uses the official Rust `UpdaterExt` check API through `updater_check`. Its reqwest client is configured with `https_only(true)`, including redirects and subsequent downloads. The resulting native `Update` resource is wrapped with the official JavaScript `Update` class; its `download`, `install`, and `close` methods perform the remaining operations. This small native check bridge exists because the JavaScript check function does not expose the HTTPS-only client configuration.

Only the local `main` window has permission for `updater_info`, `updater_check`, updater download/install, and resource close. The old idle permission is retained. Generic updater check, combined download/install, process, shell, filesystem, HTTP, and broad core permissions were not added. Requests use a 30-second check timeout and a 120-second download timeout. Only official Tauri code launches the installer.

## Resource ownership

Later closes the retained `Update` and clears the offer. A repeated check closes the previous resource before checking. Component unmount marks the service disposed, removes listeners, and closes the retained resource. When an operation is in flight, cleanup waits until it settles; a late check result is closed, and a completed download after disposal is closed without installation. `Update.close()` also releases any downloaded byte resource. A cleanup error remains visible while mounted and retains the handle for Retry. Cleanup failure after disposal is reported diagnostically. On Windows, successful install launches the installer and exits the process, so JavaScript may not run its post-install cleanup; process termination releases its resources.

## Windows installation

The production bundle still targets **NSIS**, with its established `currentUser` installation mode and offline WebView2 installer. Updater installation uses **passive** mode. The official 2.13.1 `install({ restartAfterInstall: true })` option adds NSIS restart behavior: the updater exits after launching the installer, and NSIS is asked to relaunch the installed application after success. No extra process plugin is needed. The owner reports successful signed 0.1.4 -> 0.1.5 installation and relaunch as 0.1.5. No installer was executed by the agent during this polish pass. This UI and release procedure target Windows x86_64; macOS/Linux would need their own release validation and relaunch handling.

## Release host and production configuration

The verified `releases` remote is `https://github.com/jeqqitheone/jeqqi-releases.git`. **This is an asset-only repository, not a source repository.** Never push this source tree, branches, or source tags to it. GitHub Release tags belong to the release host's own history. Only the installer, its signature, and the manifest are intended release assets.

Production now uses this endpoint:

```text
https://github.com/jeqqitheone/jeqqi-releases/releases/latest/download/latest.json
```

`src-tauri/tauri.conf.json` retains `createUpdaterArtifacts: true`, `requireSignedVersion: true`, and passive Windows installation. Its `plugins.updater.pubkey` contains the real public `.key.pub` contents configured in the earlier wiring pass and remains unchanged. Canonical base64, the minisign public-key box, Ed25519 record length/algorithm, and the public key ID were checked. The existing native policy permits configured non-debug production registration while still rejecting Dev and debug identities. Source preparation does not modify installed production 0.1.8. The owner reports that the public 0.1.5 release was discovered and installed through the configured Latest endpoint.

Native assertions retain HTTPS-only transport, valid TLS, no endpoint credentials/query/fragment, no downgrades, and signed-version binding. The official plugin verifies the downloaded artifact's signature before installation. Only a newer semantic version is offered. No updater service, Settings component, permissions, application storage, or native registration code was changed during release wiring.

## Signing boundary

Installed tooling was inspected: Tauri CLI **2.12.0**, JavaScript/Rust updater **2.13.1**, and local Rust **1.98.1**. The owner has already generated the real key externally. Retain that key; do not regenerate it for the bootstrap or subsequent updates. The original manual generation procedure is retained here for reference; the agent did not execute it:

```powershell
$keyPath = Join-Path $env:USERPROFILE '.tauri\jeqqi-updater.key'
New-Item -ItemType Directory -Force -Path (Split-Path $keyPath) | Out-Null
cargo tauri signer generate -w $keyPath
```

The private file's owner-supplied location is `C:\Users\jabib\.tauri\jeqqi-updater.key`. Store it and its password outside this repository, with a secure backup. The public file `C:\Users\jabib\.tauri\jeqqi-updater.key.pub` was found and read; only its CONTENT was copied into `plugins.updater.pubkey`. The private `.key` file was not opened, and the password was not read, displayed, or requested. Private locations were not searched. Future signing is an owner-run operation in a private local shell, not an agent action.

Do not use `--force` to overwrite an existing key. Do not omit `-w`, because the CLI's no-output-path mode prints private material. Never put the private key/password in frontend code, tracked `.env` files, command arguments, documentation, release assets, or logs. Retain the original key for 0.1.4, 0.1.5, and later updates: installed apps trust its public half.

The installed CLI's `src/bundle.rs` and `src/signer/generate.rs` confirm these build variables:

| Variable | Local build shell | GitHub Actions |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | Path to the external private file; key contents also supported by the CLI | Secret containing the private key contents, never a local-machine path |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Password supplied privately in that temporary shell; optional for an unencrypted key | Secret containing the matching password |

`.env` does not supply Tauri build signing. `TAURI_SIGNING_PRIVATE_KEY_PATH` is for the separate `signer sign` command, not the build procedure here. The inspected build signs with a trusted application-version comment automatically. Updater signatures are separate from Windows Authenticode; they do not promise a SmartScreen-trusted publisher.

## Application version rules

Tauri's application version is authoritative: source is prepared as **0.1.10**, while the installed local production candidate is **0.1.9**. The automatic check-in/calendar-week batch is committed locally and has not been released. `src-tauri/Cargo.toml` and the `app` entry in `src-tauri/Cargo.lock` must match the source version. `package.json` and the root entries of `package-lock.json` intentionally remain **1.0.0**: they are npm package metadata, not the installed application's version. The frontend obtains its installed version from native package metadata, not npm.

`scripts/release-version.mts` rejects missing, duplicate, unsupported, malformed, or mismatched explicit application-version declarations. It ignores dependency versions and npm's independent version. It prints only the validated application version. Its optional argument must be exactly `v<application-version>`:

```powershell
npm.cmd run release:validate
npm.cmd run release:validate -- v0.1.10
```

Tauri's `beforeBuildCommand` is now `npm.cmd run release:prepare`, which validates before invoking the unchanged Vite build. This hook also applies to direct `cargo tauri build` and isolated Dev builds. The manifest CLI calls the same validator. The prepared workflow validates its requested release tag before building. Do not bypass the hook or override release configuration with `--config`, `TAURI_CONFIG`, `--no-sign`, a different target, or a different output directory in the production procedure below.

The 0.1.10 version preparation changes the three application-version sources: the top-level version in `src-tauri/tauri.conf.json`, `[package].version` in `src-tauri/Cargo.toml`, and only the `app` package version in `src-tauri/Cargo.lock`. Current-release quals and the manifest CLI fixture follow 0.1.10; the exact tag is **v0.1.10**. Node metadata remains **1.0.0** and dependency versions are unchanged. Feature commit `387721bd472b92bf0a81cdb7810f30747d4540e6` freezes the approved 25-file automatic check-in/calendar-week batch, preserving earlier v0.1.9 functionality. Version preparation is a separate local commit. The ignored owner helper is `src-tauri/target/build-v0.1.10-owner.ps1`; it requires the exact clean preparation commit, rejects stale candidate outputs, prompts privately, clears signing variables in finally, and performs the locked production build. The agent does not run the helper. Artifact verification must precede manifest generation, installation or publication; those later steps are not authorized. Frozen v0.1.9 artifacts and the separate owner-local streak-repair helper remain untouched.

### Historical v0.1.9 preparation record

The 0.1.9 version preparation changes the three application-version sources: the top-level version in `src-tauri/tauri.conf.json`, `[package].version` in `src-tauri/Cargo.toml`, and only the `app` package version in `src-tauri/Cargo.lock`. Current-release quals and the manifest CLI fixture follow 0.1.9; the exact tag is **v0.1.9**. Node metadata remains **1.0.0** and dependency versions are unchanged. Feature commit `6b8df8106b029295c98708013f1fcc01c7ea34f2` freezes the approved 126-file post-v0.1.8 batch, including the accepted transparent logo. Version preparation is a separate local commit. The ignored owner helper is `src-tauri/target/build-v0.1.9-owner.ps1`; it requires the exact clean preparation commit, rejects stale candidate outputs, prompts privately, clears signing variables in finally, and performs the locked production build. The agent does not run the helper. Artifact verification must precede manifest generation, installation or publication; those later steps are not authorized. Frozen v0.1.8 artifacts remain untouched.

### Historical v0.1.8 preparation record

The intentional 0.1.8 bump changes exactly these application-version sources: `src-tauri/tauri.conf.json`'s top-level `version`, `src-tauri/Cargo.toml`'s `[package].version`, and the `app` package's version in `src-tauri/Cargo.lock`. Current-release expectations and the manifest CLI fixture in `quals/updater-release.qual.ts` follow 0.1.8; `quals/release-version.qual.ts` also rejects the previous `v0.1.7` tag. Unrelated fixture/dependency versions and Node metadata remain unchanged. The exact release tag is **v0.1.8**. Feature commit `009fe0a97d6339bb869bcc284004dcfb3efe56f4` freezes the approved 150-file workflow, rewards, personalization, focus and native School YouTube Delay-break batch, including the Goku celebration and accepted opaque logo. Versioning is a separate local commit. The feature/audit documents retain historical 0.1.7 development-version and artifact records; they do not describe the current candidate metadata. Signed artifact generation needs separate owner authorization and private owner-shell password entry; stale signatures must not be reused. No current manifest is generated during version preparation, and published v0.1.7 artifacts remain untouched. Installation, tagging, pushing and publication are not authorized. The historical 0.1.5 procedure below is retained as a record of that release.

## Windows artifacts and manifest

The inspected CLI 2.12.0 uses Tauri bundler 2.10.0. Its NSIS source constructs `<productName>_<version>_<arch>-setup.exe` under `bundle/nsis`; Windows x86_64 maps to `x64`. With this project's existing NSIS-only configuration and default target directory:

| Purpose | Expected path after a signed production build |
| --- | --- |
| Normal installer AND modern updater artifact | `src-tauri/target/release/bundle/nsis/J.E.Q.Q.I._<version>_x64-setup.exe` |
| Signature | Same installer path plus `.sig` |
| Generated manifest, using the procedure below | `src-tauri/target/release/bundle/nsis/latest.json` |
| Standalone application binary | `src-tauri/target/release/jeqqi.exe` |

For bootstrap 0.1.4 the installer is `J.E.Q.Q.I._0.1.4_x64-setup.exe`; for the updater qualification it is `J.E.Q.Q.I._0.1.5_x64-setup.exe`. No MSI or legacy NSIS ZIP is configured. The `.exe` is reused directly by modern Tauri 2 updates. These paths were derived from the installed bundler and configuration; no signed production bundle was created to verify the outputs in this pass.

The manifest helper accepts an explicit installer path and locates its adjacent `.sig`. It validates the production identity/artifact mode, Tauri/Cargo/lock versions, exact product/version/x64 filename, executable header, canonical base64 signature, complete minisign signature records, and trusted filename/version fields. It requires the exact canonical HTTPS asset base URL for `jeqqitheone/jeqqi-releases` and the matching `v<version>` tag. A wrong repository, old tag, public-key/private-key file substituted for a signature, or unbound signature is rejected. Signature-input assertions do not echo the supplied contents.

It embeds the `.sig` CONTENT under `platforms.windows-x86_64.signature`, alongside the exact encoded installer asset URL. Optional notes are read from a file; optional `pub_date` must be RFC3339. No clock-dependent fields are invented. It does not build, sign, execute, authenticate, upload, or publish. It uses exclusive creation and refuses to overwrite `latest.json` or either artifact. An existing manifest must be inspected and intentionally removed before regenerating it.

Format and trusted-comment checks are not cryptographic proof. Fixture quals use fabricated signature records that cannot authenticate an installer. Tauri's mandatory cryptographic verification is still the installation boundary; the first real signed qualification below remains necessary.

## Historical 0.1.5 local signed build - owner-controlled

The 0.1.5 commands below are historical release-procedure reference; that release was published and installed by the owner. They are not the current 0.1.10 candidate commands. The current candidate requires the exact clean reviewed 0.1.10 preparation commit, exact-tag validation, owner-shell password entry, fresh artifacts/signature and cryptographic verification before it can be declared ready. The agent is not authorized to execute a signed build, installation or remote action for this candidate.

1. Securely back up the existing external key and password. Its public contents are already configured. Vet/translate the existing Latin updater copy before shipping it.
2. The source is already prepared as 0.1.5; the 0.1.4 bootstrap is installed. Keep production name, identifier, and storage defaults unchanged. Do not manually install the 0.1.5 installer: it is reserved for the built-in updater qualification.
3. Run all JavaScript/Rust quals, typecheck, cargo check, npm audit, and diff checks. Validate the intended tag.
4. With source prepared as 0.1.5 and passing quals, the next step is an owner-run private, temporary PowerShell session from the project root. Neither signing variable was present in the agent session; per the request, signing stops at this boundary. Enter the password privately when `Read-Host` waits; it will not echo the password. Do not paste it into chat or put a literal in shell history. Record the build start for the freshness check below. The following commands have not been executed with the real key/password:

```powershell
$keyPath = Join-Path $env:USERPROFILE '.tauri\jeqqi-updater.key'
# Set TAURI_SIGNING_PRIVATE_KEY_PASSWORD privately to the key's password before building.
$signingPassword = Read-Host -AsSecureString
$buildStarted = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$env:TAURI_SIGNING_PRIVATE_KEY = $keyPath
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = [System.Net.NetworkCredential]::new('', $signingPassword).Password
try {
  cmd.exe /d /c "npm.cmd run release:validate -- v0.1.5 && npm.cmd run tauri:build -- --ci -- --locked"
} finally {
  Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY
  Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD
  $signingPassword.Dispose()
  Remove-Variable signingPassword
}
```

`cmd.exe` is used only for the guarded command sequence, so this works in Windows PowerShell 5.1 as well as PowerShell 7: the build does not run if `v0.1.5` validation fails. Signing values travel only through the temporary process environment, not command arguments. Cleanup runs after success or failure. This environment approach was confirmed in the installed CLI's bundling source; no secret was accessed to verify it. Check `$LASTEXITCODE` immediately after this block and stop unless it is zero. No installer is launched by these commands.

5. Check every command's exit code and stop on any failure. Inspect the expected 0.1.5 installer and adjacent `.sig`; never reuse a retained 0.1.0-0.1.4 artifact. After a successful signed build, generate the real 0.1.5 manifest:

```powershell
node scripts/updater-manifest.mts 'https://github.com/jeqqitheone/jeqqi-releases/releases/download/v0.1.5' 'src-tauri/target/release/bundle/nsis/J.E.Q.Q.I._0.1.5_x64-setup.exe' 'src-tauri/target/release/bundle/nsis/latest.json'
```

Notes and publication date are optional, so this command omits both rather than inventing a publication time or claiming the first real update has already been qualified. To include reviewed notes and the intended publication time, append a notes-file path and RFC3339 date. The suggested phrase "First J.E.Q.Q.I. release qualified for the built-in updater" must wait until the real qualification succeeds. The remaining owner-supplied feature sentence can be used after review. This command refuses an existing `latest.json`; inspect any existing output rather than automatically overwriting it. No real 0.1.5 assets existed during source preparation.

6. Remove signing variables and close the temporary shell after building, including after failure:

```powershell
Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY
Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD
```

7. Publication is a separate explicit owner action in the GitHub web UI: create a draft Release in `jeqqitheone/jeqqi-releases` with the exact `v<version>` tag belonging to that repository, attach the `.exe`, `.exe.sig`, and `latest.json`, review, then publish as a normal release and mark it Latest. Do not push source history to make this tag. If the asset-only repository has no commit to tag, the owner must initialize its own minimal history separately; this source tree is never the seed. Do not publish the manifest without its referenced installer. Use exactly the asset names the manifest references.

8. Manually fetch the configured `latest.json` endpoint without credentials; inspect its version/notes/platform/HTTPS URL. Fetch the referenced installer and compare its bytes/hash with the reviewed build. Drafts/prereleases do not serve the intended public Latest endpoint. No publication, authentication, or installation was performed here.

## 0.1.5 artifact review and manual publication plan

This section preserves the earlier pre-publication plan for reference. The owner has since reported successful public 0.1.5 discovery, installation, and relaunch; the statements about pending artifacts below describe that earlier preparation boundary, not the current release status.

After the private signed build and manifest generation succeed, run this metadata/freshness qualification from the same project-root PowerShell session. It reads only the installer, public signature, and manifest, and prints only the version and public URL. It checks the helper's complete expected manifest against the generated JSON, including exact adjacent signature CONTENT, production filename/version, HTTPS repository/tag, and the sole Windows platform. With the command above, notes/date are absent. This is format/metadata qualification; actual built-in cryptographic verification and install/relaunch remain the next real qualification.

```powershell
@'
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createManifest } from './scripts/updater-manifest.mts';
const artifactPath = 'src-tauri/target/release/bundle/nsis/J.E.Q.Q.I._0.1.5_x64-setup.exe';
const outputPath = 'src-tauri/target/release/bundle/nsis/latest.json';
const releaseUrl = 'https://github.com/jeqqitheone/jeqqi-releases/releases/download/v0.1.5';
const manifest = JSON.parse(readFileSync(outputPath, 'utf8'));
assert.deepEqual(manifest, createManifest({ version: '0.1.5', artifactPath, releaseUrl }));
assert.equal(manifest.platforms['windows-x86_64'].url, `${releaseUrl}/J.E.Q.Q.I._0.1.5_x64-setup.exe`);
const started = Number(process.argv[2]);
assert.ok(Number.isFinite(started) && started > 0);
for (const path of [artifactPath, `${artifactPath}.sig`, outputPath]) {
  const stat = statSync(path);
  assert.ok(stat.isFile() && stat.size > 0 && stat.mtimeMs >= started);
}
console.log(manifest.version, manifest.platforms['windows-x86_64'].url);
'@ | node --input-type=module - $buildStarted
```

Stop on any nonzero exit. Review and retain SHA-256 hashes with `Get-FileHash -Algorithm SHA256` for the three paths below, then compare downloaded assets after publication. The 0.1.5 files are not yet generated; these are their exact intended paths:

| Asset | Local path |
| --- | --- |
| Installer | `src-tauri/target/release/bundle/nsis/J.E.Q.Q.I._0.1.5_x64-setup.exe` |
| Adjacent public signature | `src-tauri/target/release/bundle/nsis/J.E.Q.Q.I._0.1.5_x64-setup.exe.sig` |
| Explicitly generated manifest | `src-tauri/target/release/bundle/nsis/latest.json` |

Publication is a later manual owner action, using the existing GitHub web session; no new credential or token is needed for this procedure. Open [the asset repository's Releases page](https://github.com/jeqqitheone/jeqqi-releases/releases), select **Draft a new release**, and choose/create tag **v0.1.5** on that repository's own existing history. Do not push this source tree or its tags to `releases`. Set the title to **J.E.Q.Q.I. 0.1.5**. Attach exactly the three custom assets above; GitHub's automatic source archives are not updater assets. Save a draft, review the names, JSON metadata, hashes, and release description, then, only when authorized to publish, leave **This is a pre-release** unchecked, select **Set as latest release**, and select **Publish release**. The final release must be published, non-draft, non-prerelease, and Latest for this endpoint. These steps follow [GitHub's release instructions](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository). No draft or upload was performed during preparation.

After publication, verify these public URLs without credentials; neither is assumed live during preparation:

- [Latest manifest](https://github.com/jeqqitheone/jeqqi-releases/releases/latest/download/latest.json): version 0.1.5, only `windows-x86_64`, exact installer URL below, and the reviewed adjacent signature contents; no 0.1.4 or Dev metadata, unexpected fields, or signing-key material.
- [0.1.5 installer](https://github.com/jeqqitheone/jeqqi-releases/releases/download/v0.1.5/J.E.Q.Q.I._0.1.5_x64-setup.exe): downloaded bytes/hash match the reviewed signed installer. Download for comparison only; do not launch it manually.

Production must remain installed at 0.1.4 until Settings -> Check for Updates -> 0.1.5 -> Update Now performs the real built-in update qualification below.

## Prepared GitHub Actions workflow and deferred publication

`.github/workflows/windows-release.yml` is a **manual-trigger-only candidate build**, intended for a separate source repository chosen by the owner later. No source remote currently exists. It must not be placed in the asset-only repository; its first step rejects that repository before checkout. The workflow has read-only source permissions and disables persisted checkout credentials.

It checks out the triggering source revision, installs Node 22.19.0, Rust 1.98.1 and Tauri CLI 2.12.0, validates the supplied tag, runs quals/checks, builds the signed production candidate, generates the manifest, and stages exactly the `.exe`, `.exe.sig`, and `latest.json` as an Actions artifact for human review. Notes/date are omitted in this initial workflow. Signing Secrets are supplied only to its signed-build step. It has no GitHub Release creation/upload step, Git push command, or publishing token.

Before any future run, the owner must select/authorize a separate source host, review the workflow there, and create a `release-signing` environment with appropriate required reviewers and permitted branches. The real public key is now configured. The YAML names an environment; that alone does not configure approval rules. Add `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` as environment Secrets there, never in YAML. Signed building still requires those private owner-supplied Secrets. No workflow was run or uploaded in this task.

Cross-repository publication is intentionally deferred at the credential boundary. The source workflow's `GITHUB_TOKEN` does not confer write access to the separate release host. A future publisher needs an owner-approved fine-grained personal access token restricted to **`jeqqitheone/jeqqi-releases` only**, with **Contents: read and write**, or a GitHub App installation token with equivalent permissions on that repository. It does not need source push or Workflows write permission for asset-only release operations. Store an approved publishing token as `RELEASE_ASSETS_TOKEN` in a separately protected publishing environment and expose it only to a future explicit publish step. It must target the Releases API/`--repo jeqqitheone/jeqqi-releases`, never Git push. No token was created, requested, or used. The manual web publication procedure remains available without introducing CI publishing credentials.

## First real qualification: 0.1.3 -> 0.1.4 -> 0.1.5

The owner reports that both the manual 0.1.3 -> 0.1.4 bootstrap and the first built-in 0.1.4 -> 0.1.5 update succeeded. The verified built-in path was public release detection, signed installation, relaunch as 0.1.5, and retained production data. The detailed checklist below is retained for future qualifications; it does not establish that every individual data/control or negative scenario was separately exercised. Isolated Dev is not a production-updater test host. Rehearse future installer failures and negative cases in a disposable Windows VM isolated from the host installation/profile.

### Phase A - backup

- Export the existing production app's full backup if that version supports it, and retain it outside the installation directory. Retain a readable inventory of the data to compare afterward.
- Put production Off Duty and close it completely. Copy the closed identifier-scoped WebView2 profile as a second backup, preserving all files. With the inspected current defaults its directory is `%LOCALAPPDATA%\com.jeqqi.desktop`; verify the actual 0.1.4 profile location before copying. Do not copy a running WebView2 database. Do not use the Dev profile as a production backup.
- Retain the known-good 0.1.4 installer, any retained 0.1.3 installer, and the pre-upgrade profile/exports. Preserve each later known-good installer too.

### Phase B - manual bootstrap 0.1.4, completed by the owner

- The owner built and signed 0.1.4, then manually installed it over production 0.1.3.
- The owner verified installed version/behavior 0.1.4, retained production data and Break Wallet, tasks/history, manual accounting, imported Focus, settings/check-in data, main timer behavior, and the updater Settings section.
- This is owner-reported manual evidence, not an agent-observed installation. Built-in download/signature verification, installation, and relaunch are still unqualified.
- Earlier production 0.1.3 had no updater; the manual bootstrap supplied it. Do not repeat a manual installation for 0.1.5.

### Phase C - prepare and publish 0.1.5

- Source is prepared as 0.1.5 and validated. The next step is the private signed build with the same key and identity, then explicit `latest.json` generation from its actual installer and signature and the metadata/freshness check above. Real 0.1.5 artifacts remain pending at the signing-environment boundary.
- Explicitly publish its three assets in the asset-only release host with tag `v0.1.5`; mark it Latest. Check both the configured public manifest endpoint and its exact referenced installer manually. Confirm manifest version is 0.1.5 and notes match the reviewed release.

### Phase D - built-in update from 0.1.4

- Open installed 0.1.4. Put it Off Duty and take a fresh backup before installation.
- Settings -> Check for Updates: verify it discovers 0.1.5, displays the correct version and optional release notes, and does not download before Update Now.
- Select Update Now. Verify download progress, successful signature/version verification, passive installation, app closure, and requested relaunch. A successful installation is not evidence of automatic relaunch unless it is observed; reopen manually if needed and record the result.
- Verify Settings reports 0.1.5 and the updated executable is running. Check again: it should report no newer release.
- In the disposable VM only, also qualify corrupted signatures/artifacts, an older artifact relabeled with a newer version, offline checks, interrupted downloads, retry, and cleanup. Rejected signatures must never reach installation. Do not publish deliberately corrupted assets to the live Latest endpoint.

### Phase E - data and behavior smoke qualification

Compare the fresh 0.1.4 pre-upgrade inventory with installed 0.1.5 after the built-in update:

- Confirm Settings reports 0.1.5 and the updated executable is running; record install and automatic relaunch separately.
- Verify timer operation, Break Wallet, and Work/Break/Away/Off Duty transitions.
- Verify the active task, task list, task history, and manual accounting entries/totals.
- Verify Behavior Days, imported historical Focus, and check-in dates/streak.
- Verify Settings and analytics against the pre-update inventory.
- Verify backup/export, retain a new full backup, and qualify restore separately in the disposable VM.
- Verify the updater Settings section, and Check for Updates again to confirm no newer release is offered.

No app data should disappear or change merely because the installer updated the executable. Record observed differences and stop using a suspect build until assessed. Do not substitute a manual 0.1.5 EXE installation for this qualification.

## Rollback and failure procedure

- Keep pre-upgrade exports/profile copies and known-good installers before any real update. Keep a second copy of post-upgrade data before attempts to repair or revert.
- A check/download/signature failure occurs before installer launch. The old installed executable remains the working version; use Retry after correcting connectivity/assets, or reopen the old app. Do not bypass signature verification.
- An installation failure may happen after the app exits and may leave a partially changed installation. Do not assume transactional rollback. Inspect the actual installed version and installer result, then manually repair/reinstall the known-good version with the same identity and Windows user. Keep the profile backups intact.
- If 0.1.5 launches with an application bug, put it Off Duty if possible and close it. Prefer a forward repair release with a higher version signed by the original key. Avoid opening important data repeatedly in a suspect version.
- A manual older installer can refuse a downgrade; do not force an uninstall or data deletion to get around that. Determine the NSIS behavior and data compatibility first in the VM. Restoring the old executable alone cannot reverse data/schema changes. Restore a compatible backup only after preserving the new data, and accept that post-backup changes may be lost. This wiring task introduces no schema changes.
- Tauri's updater does not provide automatic rollback here and will not offer older versions. `allowDowngrades` remains disabled. A successful 0.1.4 -> 0.1.5 update does not guarantee an arbitrary manual downgrade is safe.

## Dev isolation

Production remains `J.E.Q.Q.I.` / `com.jeqqi.desktop` / `jeqqi`. Dev remains `J.E.Q.Q.I. Dev` / `com.jeqqi.desktop.dev` / `jeqqi-dev`, port 1421, and a separate identifier-scoped profile. The existing native identity/debug gate does not register the updater plugin for Dev, including release-mode Dev. Native checks reject unavailable policy; official install commands are absent without the plugin. Dev disables updater artifact generation. The isolated wrapper retains its configuration/target-directory protections. The real endpoint inherited from base configuration cannot override this gate.

The isolated compile in this pass used `cargo tauri build --debug --no-bundle --config src-tauri/tauri.dev.conf.json -- --locked` with `CARGO_TARGET_DIR` set to `src-tauri/target/isolated-dev`. It produced `debug/jeqqi-dev.exe` there without launching, bundling, installing, or touching production storage.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Update controls disabled | In the prepared source, the public key is configured; Dev/debug and browser previews remain disabled. Installed 0.1.4 has the updater Settings section according to the owner's bootstrap verification. Inspect actual production configuration and identity without bypassing the native gate. |
| Version validation fails | Tauri, Cargo manifest, app lock entry, or requested `v<version>` tag disagree. Edit the intended sources and review the lock diff. |
| Manifest helper rejects a signature | Wrong version/filename, missing trusted version, wrong signature format, missing `.sig`, or a legacy/signature-key file supplied by mistake. Rebuild with CLI 2.12.0; never substitute private material. |
| Manifest helper refuses output | `latest.json` already exists. Inspect it and intentionally remove only that reviewed output before regenerating. |
| Endpoint returns 404 | No published normal Latest release, asset missing/misnamed, or host not publicly accessible. Draft/prerelease assets are not the intended public Latest endpoint. |
| Signature verification fails | Wrong signing key, damaged installer/signature, relabeled old artifact, or version mismatch. Do not disable verification. |
| No newer update is offered | Manifest version is not greater than the installed version, or Latest points to a different release. No automatic downgrade is supported. |
| Install exits without return | Inspect installer outcome and installed version, then manually reopen. The owner reported successful relaunch for the 0.1.4 -> 0.1.5 qualification; qualify any later failure independently. |
| npm audit cannot reach registry | Retry with network access and an allowed cache path; a connection failure is not a zero-vulnerability result. |
| Workflow cannot start/build/publish | Public-key configuration is complete. Separate source host, environment approval rules, and signing Secrets remain owner setup steps. Publication is not implemented until the separate credential decision. |

## 0.1.5 source preparation validation record - 2026-10-02

Initial branch: `feature/built-in-updater`; source application version was consistently 0.1.4. The two existing status entries were line-ending-only changes in generated `updater_check.toml` and `updater_info.toml`; their content was preserved. The `releases` remote remains `https://github.com/jeqqitheone/jeqqi-releases.git`, with no source remote. This pass changed only the three application-version sources to 0.1.5, their current-release JavaScript qual, and this document. npm metadata remains 1.0.0; lock dependency records, the real public key, exact endpoint, runtime/UI, permissions content, Dev identity/safety policy, and workflow remain unchanged. No new source conditional branch was introduced.

The updated release quals first failed against 0.1.4, then passed after the bump. All 624 JavaScript quals across 25 files and all 11 Rust quals passed. Frontend and strict release-script typechecks, Vite build through `release:prepare`, locked Cargo check, and isolated Dev compile passed. npm audit found 0 vulnerabilities. Release validation accepted `v0.1.5` and rejected `v0.1.4`, `v0.1.6`, `v1.0.0`, and unprefixed `0.1.5`. Manifest CLI quals confirm version 0.1.5, the exact production asset URL, adjacent signature CONTENT, and refusal to overwrite. The documented metadata/freshness command accepted a fabricated fixture and rejected wrong version, signature pathname, old tag URL, invalid start time, and stale artifact. Diff and existing-comment preservation checks passed.

Only signing-variable presence was checked; both were absent. Per the request's explicit boundary, no signed 0.1.5 build was executed and no real 0.1.5 installer/signature/manifest was generated or qualified. No private key/password was read, printed, or requested; no upload, publication, workflow run, source push, or 0.1.5 installation occurred. Installed production remains 0.1.4 according to the owner's manual bootstrap verification and was not modified by this task. The next manual action is the private 0.1.5 signed build, followed by real manifest generation and artifact review; publication and built-in update qualification follow separately.

## Earlier bootstrap 0.1.4 preparation validation record - 2026-10-02

This historical record describes source preparation before the owner's subsequent successful manual 0.1.4 installation reported above.

Initial branch: `feature/built-in-updater`; the working tree was clean. This preparation changed only the three application-version sources, their current-release JavaScript qual, and this document. Tauri, Cargo, and the app lock entry now agree on 0.1.4. npm metadata remains 1.0.0; dependency versions, the configured real public key, endpoint, updater/runtime/UI code, and Dev policy remain unchanged. No conditional branch was added.

The updated release quals first failed against 0.1.3, then passed after the bump. All 624 JavaScript quals across 25 files and all 11 Rust quals passed. Frontend and strict release-script typechecks, Vite build through `release:prepare`, locked Cargo check, and isolated Dev compile passed. npm audit found 0 vulnerabilities. Release validation accepted `v0.1.4` and rejected `v0.1.3`, `v0.1.5`, `v1.0.0`, and unprefixed `0.1.4`. Manifest CLI quals used temporary fabricated installer/signature fixtures to confirm 0.1.4 metadata and the exact 0.1.4 asset URL. Diff and comment-preservation checks passed.

Installed production remains 0.1.3. The 0.1.4 production bootstrap is unbuilt, uninstalled, and unpublished; the next step is the owner-run manual private signed build documented above. No private key/password was accessed or requested, and no production signed build, installation, real release-asset generation, publication, push, or workflow execution occurred.

## Earlier public-key wiring validation record - 2026-10-02

Initial branch: `feature/built-in-updater`; existing uncommitted release-wiring changes were present and preserved. The `releases` remote still identifies the asset-only host; no source remote exists. This follow-up changed only production public-key configuration, its JavaScript qual, one new native configuration/isolation qual, and this document. Application version remains 0.1.3. Only the public `.key.pub` file was read. The private file and password were not read or requested. No signed production build, key generation, installation, app-data modification, push, GitHub Secret creation, release publication, or workflow run occurred.

| Check | Observed result |
| --- | --- |
| All JavaScript quals | 624 passed across 25 files; 598 existing + 26 new |
| All Rust quals | 11 passed; includes the new embedded-production-config/Dev rejection qual; binary and documentation targets also passed |
| Typecheck | Passed; new release scripts also passed a separate strict TypeScript check |
| Vite build through `release:prepare` | Passed; version check ran first |
| Cargo check, locked | Passed |
| Isolated Dev compile | Passed; `target/isolated-dev/debug/jeqqi-dev.exe` produced; no app launch |
| Version/manifest/workflow/isolation targeted quals | Passed, including actual Node CLI execution and asset-host rejection |
| Public-key wiring | Exact match to the public file; canonical Tauri/minisign Ed25519 format and key ID qualified |
| Future manual signing command shell behavior | Secure password conversion, failure guard, and environment cleanup passed with dummy data and stand-in commands; no real signing or private-key access |
| npm audit | Initial sandboxed endpoint request failed; network-enabled retry with workspace cache found 0 vulnerabilities |
| Final diff/comment/secret review | Diff check passed; existing code comments preserved; tracked/new file scans found no private-key contents or recognizable secret tokens |

Signed production artifacts, GitHub-hosted workflow execution, endpoint availability after publication, installer execution/relaunch, and production data survival remain unqualified until the manual signing/release boundary is crossed by the owner. The existing home-path canonicalization warning is nonfatal. This document records compile/qual evidence, not an installed updater success.

The sole new explicit `if` in release-wiring source is `release-version.mts`'s direct CLI-entry guard. Version, repository, tag, artifact, and signature rejection use assertions. No native/UI conditional was added. The original branch inventory follows for reference.

## Conditional branch inventory

The original updater source contains 16 explicit `if` statements. Each has a specific boundary or lifecycle purpose:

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

- [Tauri updater: signing, environment variables, artifacts and installation](https://v2.tauri.app/plugin/updater/)
- [Updater 2.13.1 Rust API](https://docs.rs/tauri-plugin-updater/2.13.1/tauri_plugin_updater/)
- [Updater signed-version configuration](https://docs.rs/tauri-plugin-updater/2.13.1/tauri_plugin_updater/struct.Config.html)
- [GitHub Release API token permissions](https://docs.github.com/en/rest/releases/releases#create-a-release)
- [GitHub Actions token authentication](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token)
- [GitHub checkout action](https://github.com/actions/checkout), [Node setup](https://github.com/actions/setup-node), [artifact staging](https://github.com/actions/upload-artifact)
