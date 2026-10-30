# First synthetic cloud backup — remaining gates

Status on October 25, 2026: the reviewed rules deployment and subsequently authorized synthetic-only upload/download/disposable restore are complete. One 456,331-byte snapshot, two chunks and one manifest were created; exact hashes, restoration and local rollback passed. All 12 emulator security quals pass, including cross-account denial. Live unauthenticated reads are denied. Live second-account Firestore acceptance remains unperformed. Production remains untouched. See [the consolidated completion report](integration-autonomy-report.md) and [the original deployment receipt](firebase-rules-deployment.md).

## 1. Approve the exact rules candidate

Review [cloud/firestore.rules](../cloud/firestore.rules) and [the security review](firebase-security-review.md). The qualified file SHA-256 is:

`B9D8416AFB7CF79CDCB1938BD48726E861617E43C52D57ACD481E34D4CE6E95F`

The native implementation and rules agree on these paths in `jeqqi-c81e4/(default)`:

- `users/{firebaseUid}/backups/{snapshotSha256}`
- `users/{firebaseUid}/backups/{snapshotSha256}/chunks/{index}`
- `users/{firebaseUid}/sync/main`

All unauthenticated, cross-account and unspecified client access is denied. Private OAuth service collections remain inaccessible to clients. These rules do not deploy the separate confidential OAuth service.

**The owner approved and completed this exact rules deployment and later authorized the synthetic qualification. The commands below are retained as the reviewed procedure, not an instruction to redeploy. Real productivity uploads and automatic real-data backup/synchronization remain outside that approval.**

## 2. Owner-local CLI setup and authentication

Firebase CLI 15.34.1 is now installed locally at `src-tauri/target/firebase-cli/node_modules/.bin/firebase.cmd`, using cached Node v24.22.1. Administrator browser login, project listing and default-database listing completed successfully. No global CLI installation was used. The generic setup commands below follow the [official Firebase CLI instructions](https://firebase.google.com/docs/cli/) and are retained for reference:

```powershell
npm.cmd install --global firebase-tools
firebase.cmd --version
firebase.cmd login
firebase.cmd projects:list
firebase.cmd firestore:databases:list --project jeqqi-c81e4
```

Run each command separately and stop on a nonzero exit code. Complete browser authentication yourself with the Google account authorized to administer `jeqqi-c81e4`. This CLI authorization is separate from the desktop application's Firebase sign-in. Keep passwords, CLI credentials and tokens local; do not paste them into chat or source. Project `jeqqi-c81e4`, database `(default)`, authentication and effective rules-deployment permissions were verified during the approved deployment.

The inspected `cloud/firebase.json` contains only the Firestore rules path and local emulator configuration. Its single Firestore configuration targets `(default)`. There is no `.firebaserc`, index file, hosting, functions or predeploy hook configured. The command below explicitly selects the project and configuration, without relying on an alias. Do not run `firebase init` or broaden `--only firestore:rules` to `--only firestore`.

## 3. Deploy only after approval

From PowerShell, after approval and CLI setup:

```powershell
Set-Location -LiteralPath 'C:\Users\jabib\Documents\thirdTimerDesktop\cloud'
$expectedRulesSha = 'B9D8416AFB7CF79CDCB1938BD48726E861617E43C52D57ACD481E34D4CE6E95F'
$actualRulesSha = (Get-FileHash -LiteralPath .\firestore.rules -Algorithm SHA256).Hash
# Stop if the rules differ from the approved candidate.
if ($actualRulesSha -cne $expectedRulesSha) { throw 'The rules have changed since qualification.' }
$expectedConfigSha = '356ACB7F91837A014DAD678B82545235306F43889AB93EBB89CDA4AC78005DE9'
# Stop if the deployment configuration differs from the reviewed file.
if ((Get-FileHash -LiteralPath .\firebase.json -Algorithm SHA256).Hash -cne $expectedConfigSha) { throw 'The configuration has changed since review.' }
firebase.cmd deploy --only firestore:rules --project jeqqi-c81e4 --config .\firebase.json
$LASTEXITCODE
```

Require exit code 0 and verify the active project's deployed rules match the approved candidate before attempting a cloud write. Retain a local copy of the previously active rules and deployment receipt for rules rollback. A changed rules hash requires requalification and renewed review; a changed configuration requires renewed scope review. This command replaces the active default-database rules; it does not merge them with console rules. It targets Firestore rules only; it does not publish an application release, upload a backup, change indexes or deploy hosting/functions. The two PowerShell `if` guards stop on changed rules or configuration; no application branches were added.

## 4. Procedure used for the authorized synthetic backup

The owner authorized this development qualification without intermediate confirmations. Do not seed or restore fixtures in the existing verified Dev profile (`calendar-native-1792950836648`) or any installed profile. Existing authenticated Dev may act only as a protected native transport for the inspected synthetic bytes; its records and consent must remain unchanged.

1. Allocate a fresh timestamped qualification label and refuse an already existing destination. Resolve its root under `src-tauri/target/qualification-profiles/<fresh-label>`, then launch the verified Dev executable with `--jeqqi-qual-profile <fresh-label>`. The native override replaces all application directories and is rejected by production identity `com.jeqqi.desktop`. Verify the host PID/arguments and actual Windows WebView child-process `--user-data-dir` paths before seeding or restoring anything. All paths must match the fresh root's `EBWebView` directory. Keep session metadata separate from the existing verified Dev session.
2. Credential Manager bindings include the profile path. No credentials were copied or re-entered in the disposable profile: the already authorized isolated Dev native boundary transported only the exact inspected fake snapshot. New browser participation would be needed only if no authorized transport were available. Keep ordinary backup consent OFF in both profiles.
3. Seed only clearly synthetic tasks, sessions, reminders, settings and layout fixtures; do not copy real records or start Work, Break or Salah. Save the exact sanitized snapshot bytes and a timestamped rollback copy outside the mutable test storage. Record all byte counts, per-chunk SHA-256 values, complete SHA-256 and semantic fixture totals before upload.
4. Confirm the expected Firebase UID and positive owner-only reads; verify live unauthenticated denial. A local profile does not create a new cloud account namespace: profiles signed into the same Firebase UID share its cloud paths. Keep automatic backup and synchronization OFF, never call `sync_publish`, and retain the existing `sync/main` value for unchanged comparison. The upload is restricted by procedure to its exact synthetic content-addressed snapshot ID and canonical chunk paths. Existing manifests/chunks cannot be overwritten under these rules.
5. Under the owner's explicit synthetic-only authorization, upload the inspected fixture once through the authenticated native backup path. Do not call the current profile's ordinary export/upload flow, enable its consent or export its records. The exact uploaded bytes must equal the disposable fixture and contain no native credentials or Google identity configuration. Consent in the existing Dev and production profiles remains untouched and OFF where previously verified. Ordinary application consent behavior remains separately qualified in JavaScript.
6. Download only the exact uploaded synthetic snapshot ID. Verify manifest byte count, every chunk's size/index/snapshot ID/SHA-256, concatenated byte equality and full SHA-256. Inspect the application schema and compare every meaningful synthetic record to the retained fixture. Missing or malformed data stops the trial before restoration.
7. The owner already authorized the disposable restore. Reconfirm its verified Windows profile path and inactive timers and retain its before-restore rollback snapshot. Apply restoration only in that profile. Compare exact restored bytes before reload and inspect supported startup normalizations separately; do not broadly ignore field differences. Verify fake tasks, accounting values, preferences, Salah history, calendar reminders and layouts. Confirm the rollback copy is present and recoverable and the cloud sync pointer is unchanged. A failure stops the trial.
8. Keep ordinary consent, auto backup and sync OFF. Retain the immutable synthetic snapshot and local evidence. Record the result without claiming live two-account isolation until a separately authorized second account is exercised. The emulator's passing check does not stand in for that live claim.

Real productivity uploads remain prohibited until the owner separately authorizes them after reviewing the successful round-trip. A successful manual backup does not enable automatic backup or synchronization; those remain separate choices. Immutable snapshots are retained; this client does not automatically delete them.

## Storage and security limitations

- Snapshot limit: 16,000,000 UTF-8 bytes. Chunk limit: 350,000 decoded bytes, at most 46 chunks; the largest committed backup has 47 documents including its manifest. Each chunk is a separate request; the full snapshot is not submitted as one oversized request.
- [Firestore limits](https://firebase.google.com/docs/firestore/quotas): 1,048,576 bytes per document, 1,048,487 bytes per field value, 10 MiB per API request. A full chunk becomes 466,668 base64 characters in REST JSON but is stored as decoded bytes. Both representations fit their respective limits with metadata.
- The documented free stored-data quota is 1 GiB for the project's eligible free database, not a per-user guarantee or a rule-enforced allowance. These rules do not impose an aggregate account quota, expiry, retention job or deletion permission. Partial uploads and immutable snapshots accumulate, and document/index overhead also consumes storage. Budget alerts do not cap spending.
- Default single-field indexing can index `payload`; indexed values exceeding 1,500 bytes are truncated, not rejected as oversized stored fields. J.E.Q.Q.I. does not query payload values. A payload index exemption is a separate optional configuration change; no index change is included in this rules-only proposal.
- Rules cannot recompute SHA-256, inspect opaque snapshot JSON, verify every intermediate chunk, identify synthetic records, enforce local consent, or prove local restore isolation. Native schema/hash checks and the explicit profile/fixture gates cover those concerns. Rules allow any eligible Firebase Google user only their own namespace; they do not restrict the project to one allowlisted owner.
- Firebase Admin/service-account access uses IAM and bypasses these client rules. Snapshots are not end-to-end encrypted by this implementation. Native synthetic owner writes and the live round-trip now pass; live second-account denial and cloud retention/cleanup remain unverified or unimplemented.

## Current approval-gate result

The exact rules deployment and authorized synthetic round-trip are complete. See [the completion report](integration-autonomy-report.md) for fixture/chunk hashes, Windows isolation proof, rollback, strict reload comparisons and fresh Dev executable. Cross-account denial remains emulator-qualified, without a second live account check; the fresh native build also rejected a mismatched expected Google subject. Real-data consent, automatic backup and synchronization remain OFF. Live Canvas/desktop Notion require the external configuration listed in that report.
