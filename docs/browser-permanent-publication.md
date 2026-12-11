# J.E.Q.Q.I. permanent Hosting publication

Status: published and verified on October 31, 2026. The existing verified version was promoted without rebuilding the application.

- Recommended address, including observed Google sign-in: **https://jeqqi-c81e4.firebaseapp.com**.
- Alternate permanent address, same content: **https://jeqqi-c81e4.web.app**.
- Project/site: `jeqqi-c81e4`.
- Exact Hosting version: `6fe4e8d13a0b730f`.
- Live release: `projects/jeqqi-c81e4/sites/jeqqi-c81e4/channels/live/releases/1793481583322000`.
- Retained preview: `browser-review-20261031`; its tested version remains available for comparison until its existing expiration.

## Exact promotion

The preflight checked current preview metadata, `FINALIZED` status, all 24 local and deployed asset SHA-256 values, the prepared Hosting configuration and the disabled normal upload gate. No private environment files, production profiles or productivity records were present in the static asset set. The publication used this pinned version, not a fresh local build or a moving channel reference:

```powershell
$webNode = Join-Path $PWD 'src-tauri\target\cloud-node\node-v24.22.1-win-x64\node.exe'
$firebaseCli = Join-Path $PWD 'src-tauri\target\firebase-cli\node_modules\firebase-tools\lib\bin\firebase.js'
& $webNode $firebaseCli hosting:clone 'jeqqi-c81e4:jeqqi-c81e4@6fe4e8d13a0b730f' 'jeqqi-c81e4:jeqqi-c81e4:live' --project jeqqi-c81e4 --config firebase.web.json --json --non-interactive
```

The command exited 0. Source and destination are the same site, so the release references the same immutable version. No new version, asset upload, application rebuild or dependency installation was needed. The destination live channel already existed; the clone workflow did not create a channel or invoke its new-channel Auth allowlist handling.

## Verification results

| Check | Result |
| --- | --- |
| Permanent addresses | HTTP 200 and all 24 expected asset hashes matched on each address |
| Live version and configuration | Exact preview version ID and Hosting configuration match |
| Google sign-in | Owner completed consent on `firebaseapp.com`; Computer Use observed the signed-in Settings account and disabled normal upload controls |
| Responsive/browser quals | 60 passed per domain, 120 total; Chromium, Firefox and WebKit at phone, tablet and desktop viewport sizes |
| Browser workflows | Tasks/subtasks, reordering, navigation, calendar/reminders, Salah information, reload persistence and synthetic Work/debt calculations passed |
| Browser errors and native behavior | Zero uncaught page errors, native bridge objects or Dev controls in all 18 engine/viewport scenarios; native Cold Turkey and Salah command strings absent from the deployed JavaScript |
| Browser cloud activity | Zero Firestore requests in the disposable rendered workflows; no cloud writes attempted during this publication |
| Live anonymous access | Four read-only requests denied with HTTP 403 `PERMISSION_DENIED`, including manifest, chunk, unauthorized collection and sync pointer paths |
| Cross-account and write restrictions | All 18 emulator quals passed again against the exact unchanged rules, including authenticated cross-account denial; the earlier three live authenticated preview denials remain applicable to the identical backend |
| Firebase Auth configuration | Full configuration fingerprint matched before/after publication; no allowlist or provider change |
| Active Firestore rules | Same deployed ruleset and SHA-256 `b9d8416afb7cf79cdcb1938bd48726e861617e43c52d57acd481e34d4ce6e95f` |
| Windows and accounting preservation | All ten protected hashes matched, including installed production executable, desktop identity/configuration, Rust dependencies and wallet/reset/debt code |
| Repository/release state | No commit, version bump, signing, installation, tag, push or Windows release publication |

The authenticated cross-account cloud writes were not repeated against live Firestore during this publication because this task forbids changing cloud records. Current live denial checks were GET-only; the emulator covered writes using isolated fake records. No existing backup or synchronization pointer was modified. No production profile was opened, migrated, reset or written by this workflow.

The exact tested artifact retains `noindex, nofollow`; this was not changed during promotion. The web target still uses public Firebase SDK configuration and session-based authentication. No token or credential was extracted for sign-in verification.

## Rollback checkpoint

Preserved directory:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\hosting-publication-20261031T211927493Z`

It contains preflight and after-publication metadata, the previous live HTTP response, configuration/rules fingerprints, asset verification receipts and `rollback.ps1`. Before publication, live Hosting returned HTTP 404 and had no previous release/version. Accordingly, rollback restores that unpublished state using the Hosting disable operation. It does not restore a fictitious earlier application release or touch Firestore, Auth settings or Windows data.

The rollback script requires the explicit `-ConfirmRollback` switch. It was syntax-checked and was **not executed**. Do not run it as routine validation: it intentionally makes the site unavailable. Review the current release before invoking it after any later publication. The preserved approved version can subsequently be released again with the exact clone command above.

## Disabled features and limits

Real productivity uploads, automatic backups, automatic synchronization and Desktop-to-Web data transfer remain OFF. The earlier synthetic cloud backup remains unchanged. The standalone synthetic qualification page is retained because publication promotes the exact artifact, but its run button was not used during permanent verification.

Google sign-in was observed on `firebaseapp.com`. Both permanent domains serve the same application and are already authorized, but Google popup consent was not separately repeated on `web.app`. Browser local storage is separate for each origin; use one address consistently. Cross-device history does not appear simply by signing in while synchronization is disabled.

Physical phones/native iOS Safari, long-duration token refresh and closed-tab/background delivery were not newly verified. Windows-only enforcement remains unavailable in browsers. Server-wide account quotas and App Check remain existing limitations; this publication changed neither. Real data transfer requires separate authorization.

New explicit branches in the publication tooling separate preflight checkpoint creation from after-publication comparison, require deliberate rollback confirmation and stop on a failed rollback command. They do not change application behavior. The browser harness accepts only the two approved permanent origins or the existing approved preview pattern and keeps exact security-header expectations for each channel type.

References: [Firebase Hosting version/release API](https://firebase.google.com/docs/hosting/api-deploy). Machine results are in `browser-permanent-validation.json`; detailed local receipts and screenshots remain under `src-tauri/target/` and are not hosted.
