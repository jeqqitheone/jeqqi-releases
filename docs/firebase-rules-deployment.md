# Firestore rules deployment — October 25, 2026

The owner approved the exact rules hash and Firestore-rules-only scope. Administrator browser authentication completed successfully. Firebase CLI 15.34.1, installed only under the ignored workspace tooling directory, confirmed active project `jeqqi-c81e4` (project number `322408546020`) and its Standard Native `(default)` database in `us-east4`.

## Approved inputs

- `cloud/firestore.rules`: `B9D8416AFB7CF79CDCB1938BD48726E861617E43C52D57ACD481E34D4CE6E95F`.
- `cloud/firebase.json`: `356ACB7F91837A014DAD678B82545235306F43889AB93EBB89CDA4AC78005DE9`.
- Both hashes matched immediately before deployment and in the post-deployment verification.
- The PowerShell guide's comments and error strings were translated to English at the owner's request. Neither approved input file changed. The two existing hash-check branches were retained; no application or rules branches were added.

## Original rules backup

Directory:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\firebase-rules-deployment-2026-10-25T19-11-05-711Z`

The directory contains `before-firestore.rules`, the original `before-ruleset.json` and `before-release.json`, plus `before-verification.json`. Files were created exclusively and the saved source was read back and compared with the API response. It is the expected recursive deny-all policy, with `allow read, write: if false;`.

- Original source SHA-256: `ECF30F940747DCC3C5BA4993093E9A11AC9FC5DF7E14B2A1512D2446923D84EB`.
- Original ruleset: `projects/jeqqi-c81e4/rulesets/0bf9bbec-3ca3-407b-a8f0-605a7987dca3`.
- The backup was rehashed successfully after deployment. It remains available for an explicitly authorized rules rollback; no rollback was performed.

## Deployment and active verification

The local CLI ran:

```powershell
firebase.cmd deploy --only firestore:rules --project jeqqi-c81e4 --config .\cloud\firebase.json --non-interactive
```

The actual executable was `src-tauri/target/firebase-cli/node_modules/.bin/firebase.cmd`, with cached Node v24.22.1. Exit code: **0**. The CLI compiled and released only `firestore.rules`; indexes, functions, hosting and application code were not deployed.

The Rules API returned the active release `projects/jeqqi-c81e4/releases/cloud.firestore`, the default-database release. Its new ruleset is `projects/jeqqi-c81e4/rulesets/670d22e1-35ba-48d5-a37c-5bf5a9f778a3`. At 19:11:41 UTC the retrieved source SHA-256 exactly matched the approved candidate. Evidence in the backup directory: `deploy.log`, `deploy.err.log`, `deploy-exit-code.txt`, `after-release.json`, `after-ruleset.json`, `after-verification.json`.

## Post-deployment access quals

- At 19:12:33 UTC the verified `jeqqi-dev-firebase-20261025-errors.exe` refreshed its protected Google credential, completed Firebase binding and successfully listed its own backup collection: **0 backups**.
- Live unauthenticated GET requests to that UID's backup collection, its `sync/main` document and a private OAuth document each returned **HTTP 403**. No privileged administrator bearer credential was used for these checks.
- Existing isolated Dev localStorage compared equal before and after the read qualification. Backup consent, automatic backup and synchronization remained OFF; Work/Break and Salah were inactive. No Cold Turkey command was issued.
- The unchanged deployed rules passed **all 12 emulator quals again**, including cross-account get/list/create/update/delete denial, unauthorized paths, provider restrictions, sizes, immutable snapshots and revision conflicts. The emulator used only `demo-jeqqi-cloud` on loopback.
- No second authorized live Firebase account was available. Live two-account isolation and live owner writes are therefore not claimed as qualified. No new account or Firestore data record was created for this deployment.

Read-only evidence: `live-read-verification.json`. Emulator evidence: `emulator-quals.log` in the backup directory and `src-tauri/target/firebase-emulators/rules-verification.json`.

## Stop gate

The deployment approval is complete and does not authorize a synthetic backup. No synthetic upload/download/restore, real productivity upload, sync-pointer write, automatic backup or synchronization was run. Installed production v0.1.12 and its data were untouched. No application build, version bump, commit, signing, installation, push or tag occurred.

The next step requires separate owner approval for one synthetic-only round-trip in a fresh disposable qualification profile, with an inspected fixture and local rollback copy. Existing Dev and production profiles must not be used as restore targets. Remaining security limits are documented in [the security review](firebase-security-review.md) and [the synthetic qualification plan](firebase-first-test-backup.md).
