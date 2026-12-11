# J.E.Q.Q.I. browser readiness

Status: the exact approved preview version is now published at https://jeqqi-c81e4.firebaseapp.com and https://jeqqi-c81e4.web.app. Real-data uploads, automatic backups and synchronization remain disabled. The installed Windows application and its production records were not opened, migrated or changed by this work. See [the permanent publication report](browser-permanent-publication.md) for release details and current results; the earlier preview report remains a historical qualification checkpoint.

## What runs in a browser

| Area | Browser implementation | Qualification and limits |
| --- | --- | --- |
| Dashboard and themes | Existing React components and shared theme system; browser-only responsive CSS | Chromium, Firefox and WebKit at 390, 768 and 1440 pixels. Phone panels stack, task titles get their own row, controls wrap and the page scrolls naturally. No horizontal page overflow. |
| Tasks and subtasks | Existing task model, editing, completion and reorder controls | Synthetic creation, subtask creation, reordering and reload persistence exercised in all three engines. |
| Work, statistics and Break Wallet | Existing accounting, wallet, reset, history and debt calculations | Full JavaScript accounting qualifications retained. In each engine, six synthetic Work minutes at 1/3 repaid exactly two minutes of debt, then tracking was paused. No second wallet implementation. |
| Calendar and reminders | Existing Gregorian/Hijri calendar, event colors and saved reminder data | Calendar fits all nine engine/viewport combinations; reminder creation and reload persistence exercised. |
| Salah times | Existing location, time zone, method, madhhab, adjustments and occurrence ledger | Header and informational prayer scheduling run without the native lock. No browser overlay or accounting freeze. |
| Prayer notifications and Adhan | Browser Notification API and bundled audio; explicit audio gesture | Permission, lock/audio/mute combinations and duplicate prevention qualified. Actual OS delivery and audible playback were not verified. An open, running tab is required; background suspension can prevent timely delivery. |
| Google account | Official Firebase Web SDK, Google popup and redirect flows, SDK-managed token refresh | Auth state, UID checks and account transitions qualified with isolated doubles. Live Google sign-in passed on both preview and permanent `firebaseapp.com` in Opera; long-running refresh was not observed. |
| Cloud backup and restore | Immutable, hashed snapshots; explicit review, replacement consent and local rollback | Real Firebase SDK qualified against the emulator and one live synthetic-only round-trip. Normal workspace uploads remain blocked by the build flag; no real records were transferred. |
| Cross-device synchronization | Reviewed snapshot adapter with revision comparison and transactional pointer updates | Emulator-qualified; deliberately not connected to automatic synchronization or exposed as an enabled feature. It rejects stale revisions rather than merging accounting histories. |

The browser reuses the installed application's data schema but does not read its profile. Guest and each Firebase UID have separate local namespaces, prefixed `jeqqi.web.v1.guest.` and `jeqqi.web.v1.account-<encoded UID>.`. Signing in does not upload or move guest records. Signing out retains that account's local browser records. Local storage is not encrypted and a shared browser profile is not private storage.

A Web Lock permits only one accounting writer for the same workspace and origin. A second tab fails visibly before starting the application. HTTPS or localhost and a current browser with Web Locks are required. Different devices still need an explicit handoff: pause Work or Break before transferring a snapshot. There is no cross-device leader election or automatic accounting merge. Closing or suspending a tab does not create a supported background Work service.

## Windows-only boundary

The separate web Vite target aliases native modules to explicit browser adapters. Native invocation fails visibly; it does not claim successful protection. Browser components replace native account handling, update installation, Cold Turkey, Windows idle monitoring, native Salah testing, multi-monitor overlays and native credential settings. The original desktop Vite configuration, Rust code, Tauri identity and updater configuration are unchanged.

Windows mandatory Salah enforcement, close protection, system idle detection, Cold Turkey commands, Windows Credential Manager and native updater installation are unavailable in the web target. Canvas/Notion credential entry and native authorization are not exposed as functional browser integrations; browser-safe server authorization/proxy configuration is still needed for those providers. The web bundle contains no Tauri bridge, Cold Turkey command, native lock command, signing key or Desktop OAuth secret.

There is no service worker, Web Push scheduler or claim that notifications work after the tab/browser closes. Phone browsers can suspend timers and often do not support the page Notification constructor; notification errors are shown. Browser audio requires an initial gesture and remains subject to browser autoplay/background policy. These limitations do not disable task or accounting features while the page is running.

## Account and cloud protection

Firebase authentication uses session persistence rather than a custom token store. The SDK handles credentials and refresh; application backup code does not export Firebase SDK storage. Before cloud operations, the code verifies the current UID against the workspace, verified email and Google provider, including after asynchronous token acquisition. Account changes cannot redirect one workspace's upload into another account.

The existing Firestore rules remain byte-for-byte unchanged:

- `users/{uid}/backups/{sha256}`: immutable snapshot manifest.
- `users/{uid}/backups/{sha256}/chunks/{index}`: immutable chunk documents created before the manifest.
- `users/{uid}/sync/main`: existing revision-controlled snapshot pointer; the browser UI does not write it.
- Other paths: denied by the existing rules.

The owner must authenticate with matching Firebase UID, verified email and the Google provider. Unauthenticated, unverified, non-Google and cross-account operations were denied by the emulator. The browser never deletes or overwrites an existing backup. Retrying the same content is idempotent.

Snapshot limits are 16,000,000 UTF-8 bytes, 350,000 bytes per chunk and at most 46 chunks. These stay below Firestore's 1 MiB document and 10 MiB request limits; uploads use separate bounded transactions rather than one whole-snapshot request. Both individual chunk SHA-256 values and the complete snapshot hash are checked on download. Payload schema validation is reused from the existing full-backup implementation. Active Work, Break, an active Salah pause, pending accounting transactions and stale restore reviews prevent transfer. Dev layout archives are excluded. Restore retains the browser's local profile identity and writes a local rollback copy before replacing records.

Remaining security/storage limits:

- Firestore rules cannot compute payload SHA-256 or verify every middle chunk. Clients must verify downloads; emulator quals include deliberate corruption.
- There is no server-enforced aggregate storage quota per account, App Check requirement or orphan-chunk cleanup job. Interrupted uploads can leave immutable orphan chunks. No cleanup deletion was introduced.
- Browser storage quotas, private browsing, user clearing and device loss can remove local records. A browser profile is not a durable backup by itself.
- Content Security Policy, strict framing, MIME and referrer headers were verified on Hosting. Actual Google consent passed on the preview in Opera. Other privacy blockers and cross-domain redirect configurations remain browser-specific limitations.
- Automatic backup, automatic restore and automatic synchronization are not enabled. The upload build gate remains `false`, independently of the one-upload consent checkbox.

New behavior branches are limited to the platform boundary, verified identity checks, explicit transfer approval, schema/hash validation, one-writer locking, notification permission/audio eligibility and visible errors. The rendered qualification's phone-specific branch measures the title width. No accounting exception or alternate wallet was added.

Explicit new application `if` statements, as required by AGENTS.md:

| Location | Condition and purpose |
| --- | --- |
| `workspace.ts`, `requireWeb` | Failed invariant throws a visible error; no silent repair. |
| `bootstrap.ts`, authentication listener | Different UID dispatches the account-change event; it does not move local records. |
| `firebase.ts`, sign-in | The explicitly selected redirect flow returns before popup sign-in. |
| `snapshots.ts`, immutable transaction | An existing record must be identical and is left unchanged; otherwise create it. |
| `desktop-boundary.ts`, permission request | Missing browser Notification API throws an availability error. |
| `BrowserNotificationTest.tsx`, API check | Missing Notification API reports unsupported operation. |
| `BrowserNotificationTest.tsx`, permission result | Permission other than granted reports refusal before delivery. |
| `BrowserSalahGate.tsx`, scheduler entry | An already-running tick prevents overlapping asynchronous delivery. |
| `BrowserSalahGate.tsx`, occurrence claim | Ineligible or previously claimed alerts do not deliver twice. |
| `BrowserSalahGate.tsx`, alert kind | Notification and audio use their separate delivery mechanisms. |
| `BrowserSalahGate.tsx`, Islamic reminders | Send only enabled, due reminders when browser permission is granted. |

Qualification-only branches seed a fresh synthetic workspace once, measure phone title width, exercise reminder editing on the phone scenario, exercise the longer task/accounting workflow on the phone scenario, and stop waiting once the local emulator is ready. The three viewport variants still run the shared render, isolation, calendar and settings checks. These branches do not alter application accounting.

## Firebase configuration already verified

Read-only Firebase CLI queries confirmed project `jeqqi-c81e4`, existing Hosting site `jeqqi-c81e4` and the existing Web registration named `JEQQI Desktop Dev`, app ID `1:322408546020:web:afe0b873e21b7f3b1df6f1`. Its public SDK configuration is in ignored `.env.web.local`; `.env.web.example` documents the required public fields. No Web registration was created or changed, and Analytics is not initialized.

The project's public authentication configuration lists `localhost`, `jeqqi-c81e4.firebaseapp.com` and `jeqqi-c81e4.web.app` as authorized domains. The owner separately approved adding only `jeqqi-c81e4--browser-review-20261031-iiz0nwb1.web.app` for preview authentication; that addition was verified while preserving all existing domains. No further public configuration is currently missing. A browser uses Firebase's Web Google provider; it does not need the native Desktop OAuth client secret.

The current `authDomain` is `jeqqi-c81e4.firebaseapp.com`. Use **https://jeqqi-c81e4.firebaseapp.com** as the initial permanent address so redirect sign-in shares that domain. **https://jeqqi-c81e4.web.app** is the site's other permanent address. For reliable redirect sign-in on that alternate domain, set the Web `authDomain` to `jeqqi-c81e4.web.app`, authorize `https://jeqqi-c81e4.web.app/__/auth/handler` on the Firebase-generated **Web** OAuth client, and rebuild. Its OAuth redirect URI list has not been inspected. Do not change the Desktop OAuth client for this browser flow.

## Local build and qualifications

Use Node 24.12 or newer. The workspace has a portable Node 24.22.1 installation; commands below use it explicitly. No installed Windows application is launched by these commands.

```powershell
Set-Location C:\Users\jabib\Documents\thirdTimerDesktop
$webNode = Join-Path $PWD 'src-tauri\target\cloud-node\node-v24.22.1-win-x64\node.exe'
$firebaseCli = Join-Path $PWD 'src-tauri\target\firebase-cli\node_modules\firebase-tools\lib\bin\firebase.js'
& $webNode .\node_modules\vite\bin\vite.js build --config .\vite.web.config.mts --mode web
& $webNode --experimental-transform-types .\scripts\prepare-web-preview.mts
& $webNode .\node_modules\vite\bin\vite.js preview --config .\vite.web.config.mts --mode web --host 127.0.0.1 --port 1422
```

Open `http://localhost:1422` for local use. `localhost` is an authorized authentication domain; `127.0.0.1` is used only as the bind address. The server is not exposed to the LAN. Phone access requires a later approved HTTPS preview or live Hosting deployment. The development target is also available through `npm run dev:web` with Node 24 on PATH.

Qualification evidence is under ignored `src-tauri/target/browser-preparation/`:

- 2,378 JavaScript quals across 163 files passed, including accounting, wallet, reset, history, backup/restore, browser adapters and the new synthetic fixture factory.
- 18 Firestore emulator quals passed: the existing 12 plus six browser SDK snapshot, corruption, account isolation and stale-device conflict cases. They use only `demo-jeqqi-cloud` on localhost.
- 60 rendered checks passed across Chromium, Firefox and WebKit at three viewport sizes; zero uncaught page errors. Representative default, Purple Night and Forest themes were rendered. Physical phone hardware and native Safari on iOS/macOS were not exercised.
- Seven existing integration-service quals passed.
- Typecheck, web build and desktop build passed. Both desktop production pages passed Dev-exclusion checks.
- Dependency audit reported zero known vulnerabilities. Firebase's gRPC dependency uses the same patched `1.14.6` override already used by the integration service.
- Language audit and whitespace checks passed. Protected-file SHA-256 verification includes the existing Firestore configuration/rules, desktop configuration, Rust manifests/lock, wallet/reset code and installed executable.

Rust source and dependencies did not change; the earlier native qualification evidence was retained rather than claiming a fresh Rust run. Vite still reports a large-chunk advisory; this is a download/performance optimization opportunity, not a failed build.

## Hosting approval gate and permanent access

`firebase.web.json` contains **only Hosting configuration**, uses `web-dist`, and explicitly selects the existing site. It has no Firestore, indexes, functions or application release deployment. Do not run `firebase init` or a broad default deployment. Existing `cloud/firebase.json` and `cloud/firestore.rules` were not edited.

`src-tauri/target/browser-preparation/hosting-preview-plan.json` records project/site, Hosting configuration SHA-256, unchanged rules SHA-256, every built asset hash, upload gate OFF and deployment status `false`.

1. The owner approved the temporary preview and subsequently approved exact-version permanent publication. Both steps are complete; later content changes require their own review.
2. If the already-authorized CLI login has expired, run `& $webNode $firebaseCli login` and finish the administrator browser login yourself. Do not place tokens or passwords in source files or chat.
3. After approval, deploy only the preview channel:

```powershell
& $webNode $firebaseCli hosting:channel:deploy browser-review-20261031 --expires 7d --no-authorized-domains --project jeqqi-c81e4 --config .\firebase.web.json
```

4. Use the exact temporary URL returned by Firebase. The `--no-authorized-domains` option prevents Hosting's automatic Auth allowlist synchronization and stale-domain cleanup. The exact preview hostname was then added separately with owner approval using an `authorizedDomains`-only update mask. Verify Google popup consent and account separation there. Redirect sign-in on a temporary cross-domain preview has additional privacy restrictions; use popup first. Use synthetic records, and keep the normal upload gate OFF. The separate `/qualification` page generates its own fake source in a disposable worker and cannot load the normal workspace.
5. Permanent publication used the exact verified immutable version, without rebuilding:

```powershell
& $webNode $firebaseCli hosting:clone 'jeqqi-c81e4:jeqqi-c81e4@6fe4e8d13a0b730f' 'jeqqi-c81e4:jeqqi-c81e4:live' --project jeqqi-c81e4 --config .\firebase.web.json
```

6. Open `https://jeqqi-c81e4.firebaseapp.com` on phone, laptop and other computers, sign into the same Google account and verify the account workspace. Signing in alone will not populate it with desktop history.
7. The approved synthetic live backup/download/disposable restore has passed. Before real cross-device records, separately approve data transfer and decide whether to expose the reviewed synchronization adapter. Keep automatic synchronization disabled until its conflict/handoff UI and explicit consent are approved. Permanent Hosting is now published; real history, `sync/main` and Firestore rules were not changed.

Official references: [Google Web authentication](https://firebase.google.com/docs/auth/web/google-signin), [authentication persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence), [redirect sign-in best practices](https://firebase.google.com/docs/auth/web/redirect-best-practices), [Hosting configuration](https://firebase.google.com/docs/hosting/full-config), [preview/live deployment workflow](https://firebase.google.com/docs/hosting/test-preview-deploy), [Firestore limits](https://firebase.google.com/docs/firestore/quotas) and [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions).
