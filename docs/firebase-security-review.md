# Firebase security review — jeqqi-c81e4

Latest checkpoint: the owner subsequently authorized the synthetic-only round-trip, which passed, and a fresh Dev executable passed native Google/Firebase/download checks. The detailed pre-deployment and deployment evidence below is retained historically. See [the consolidated integration report](integration-autonomy-report.md) for current results, the single retained fake snapshot, rollback and external Canvas/Notion blockers. No real productivity upload, automatic backup or synchronization was enabled.

Updated October 25, 2026 from the existing uncommitted integration. Google sign-in, persisted account identity, token refresh and Firebase project/UID/Google-account binding have passed in the final isolated Dev executable. The owner-approved rules were deployed successfully with exit code 0; their active source exactly matches the approved hash. The isolated Dev app now lists its own empty backup collection, while unauthenticated reads return HTTP 403. All 12 emulator quals passed again after deployment. No Firestore data records were written. Automatic backup, synchronization and backup consent remain OFF. Production v0.1.12 and its profile remain untouched. See [the deployment receipt](firebase-rules-deployment.md) for the original deny-all backup, active release and access checks.

- [x] Trace the existing Google/Firebase authentication and Firestore calls.
- [x] Identify the actual collections, documents and record fields.
- [x] Qualify owner-only rules against authenticated, unauthenticated and cross-account clients.
- [x] Bind the Firebase response to the configured project, Firebase UID and Google identity.
- [x] Check size limits, immutable uploads, stale revisions, validation and recovery failures.
- [x] Prepare the exact rules candidate and project-specific deployment command.
- [x] Receive the public Firebase Web API key and Desktop OAuth client ID.
- [x] Perform genuine Google/Firebase sign-in qualification in the final isolated Dev executable after restart.
- [x] Verify protected credential persistence and check scoped logs/profile/localStorage for credential leaks.
- [x] Receive owner approval, back up original deny-all rules, deploy the reviewed rules and verify active source.
- [ ] Perform a separately authorized synthetic live round-trip. Real productivity upload remains outside this approval.

## Exact paths and records

The native backup API uses:

`https://firestore.googleapis.com/v1/projects/jeqqi-c81e4/databases/(default)/documents`

`{uid}` below is Firebase Authentication's UID (`localId`/token `sub`), not a Google subject, email address or local desktop profile ID. `{snapshot}` is a lowercase 64-character SHA-256 of the complete UTF-8 backup bytes. `{part}` is a canonical decimal index from 0 through 45.

| Document path relative to the database | Fields | Client operations |
|---|---|---|
| `users/{uid}/backups/{snapshot}` | `sha256`, `bytes`, `parts`, `version` | Owner read/list/create; immutable afterward |
| `users/{uid}/backups/{snapshot}/chunks/{part}` | `payload` (Firestore bytes), `sha256`, `snapshot`, `index` | Owner read/list; create only before the manifest exists; never update/delete |
| `users/{uid}/sync/main` | `snapshot`, `revision`, `version` | Owner read/create/update with sequential revisions and an existing owned manifest; no deletion |
| `privateOAuthSessions/{session}` | Server OAuth session state | All client access denied |
| `privateOAuthCredentials/{binding}` | Server-encrypted credential | All client access denied |

The service creates random 64-hex OAuth session IDs. Credential binding IDs are SHA-256 of `JSON.stringify([firebaseUid, provider, origin])`. Those two collections are used only by the separately hosted confidential OAuth service. Its Admin SDK uses IAM and bypasses client rules; deployment of these rules does not grant, restrict or validate that service's IAM permissions.

The desktop does not create a `users/{uid}` parent document or separate task, Focus, wallet, streak or reminder documents. Those records remain inside complete backup snapshots. Firestore's document creation timestamp supplies the displayed backup date; `createdAt` is not an allowed manifest field. All other paths, parent documents, unknown nested collections and cross-account collection-group queries are denied.

## Rules candidate

Source: [cloud/firestore.rules](../cloud/firestore.rules).

SHA-256: `B9D8416AFB7CF79CDCB1938BD48726E861617E43C52D57ACD481E34D4CE6E95F`

Every permitted request requires a non-null Firebase authenticated identity, matching path UID, Google as the sign-in provider and a verified email. Firebase anonymous identities, password/custom identities, missing-provider claims and unverified identities are denied even for their own UID. Unauthenticated and cross-account reads, lists, creates, updates and deletes are denied. Client-written UID/email fields cannot grant access.

Manifest and chunk fields are allowlisted and typed. IDs, supported versions, sizes, part counts and part indices are checked. Manifests require already uploaded first/last chunks with exact boundary sizes. No chunk can be appended after publication. Sync revisions must increase by exactly one, stay within JavaScript's safe-integer range and point to an owned committed manifest. Concurrent writes of the same next revision permit one writer only. Native publication also uses Firestore's create/update-time precondition.

Rules validate the stored envelope; they cannot validate the opaque productivity JSON or recompute SHA-256. To stay within Firestore Rules document-access limits, the manifest rule checks upload boundaries, not every intermediate chunk. An owner could deliberately create a self-invalid snapshot with missing middle chunks or false hashes. Download and restore validation reject it; immutable older snapshots and local records are retained. These checks do not grant anyone access to another owner's data.

## Authentication sequence

1. Google Desktop authorization uses the system browser, loopback callback, state and PKCE, with `openid email profile` scopes.
2. The native process obtains a Google access token and verifies Google's user-info response.
3. Before any backup/sync request, it exchanges that Google credential through Firebase `accounts:signInWithIdp`, using `providerId=google.com` and the project's public Web API key.
4. The Firebase response must contain the expected Google provider, verified identity, a usable Firebase UID and no pending account-confirmation requirement. Its ID-token claims must bind the configured project (`aud`/`iss`), returned Firebase UID (`sub`) and the same Google subject in `firebase.identities`.
5. Only the Firebase ID token is sent as Firestore's Bearer credential. The URL uses the returned Firebase UID. The caller's expected Google subject is checked before Firestore access. Failed exchange/binding stops the operation.

The local claim check is a binding check on an HTTPS response from Firebase, not a locally implemented JWT signature verifier. Firestore validates the token signature and authorization. No Admin key, service-account credential or raw Google access token is used for desktop backup authorization. Google's refresh credential remains in Windows Credential Manager; cloud snapshot export excludes authentication configuration and native credentials.

The Rust quals use explicitly synthetic token payloads to qualify the binding logic. The Firestore quals use the Emulator Suite's authenticated contexts. Actual Google consent and live Firebase authentication were verified separately in the final native qualification below. A second live Google account has not been exercised; cross-account denial is qualified in the emulator, not claimed as a completed live two-account check.

## Limits and recovery

- Complete snapshot maximum: **16,000,000 UTF-8 bytes**, not 16 MiB.
- Chunk maximum: **350,000 decoded bytes**; at most **46** chunks. A maximum-sized snapshot has 45 full chunks and a 250,000-byte tail. Each decoded chunk plus metadata fits Firestore's 1,048,576-byte document and 1,048,487-byte field limits. Base64 REST encoding is 466,668 characters per full chunk; each separate JSON upload fits the 10 MiB request limit. The maximum committed snapshot uses 47 documents, including its manifest.
- A synthetic two-chunk Unicode snapshot was uploaded in the emulator in the native protocol's order, downloaded and compared byte-for-byte, including its SHA-256. This was not a live cloud round-trip.
- The per-snapshot cap is not an aggregate account quota. Immutable snapshots and orphaned partial uploads consume cumulative document/index storage. The documented eligible-database free storage quota is 1 GiB; project billing/usage has not been inspected. Rules do not implement retention or spending limits. Default payload indexing can truncate indexed values at 1,500 bytes without truncating stored bytes; no payload queries are used. Any index exemption is separate from this rules-only deployment.
- Chunks precede the immutable manifest. An interrupted upload leaves no committed manifest until its boundary chunks exist. Retry compares already stored chunk/manifest fields rather than overwriting them. A conflict fails visibly.
- Downloads require exact per-chunk sizes, matching indices, snapshot IDs and SHA-256, then exact total bytes, full SHA-256 and valid UTF-8. Missing chunks fail before local restore writes.
- Frontend accounting/timer/settings schema checks run before local restore writes. Active local Work, Break or Salah and a pending accounting transaction block backup creation. Remote active Work/Break timers and active Salah locks are not imported as cloud restoration state; Salah history remains part of an otherwise valid snapshot.
- A full local rollback snapshot is retained before restoration. A simulated failure to save that copy blocked all restore writes. A simulated one-time restore write failure restored the original records and retained the rollback copy. Catastrophic storage failure is not claimed recoverable merely from these simulated cases.
- Local-versus-cloud review and revision preconditions preserve conflicting snapshots. There is no silent ledger merge, automatic wallet/reward adjustment, or automatic deletion/retention job.

The restore quals exposed and corrected one additional issue: a valid snapshot envelope could previously import an active Salah lock into a locally inactive profile. Restoration now asserts that the remote Salah state is inactive before retaining/applying a restore. No new application `if` statements or user preferences were added; validation uses existing fail-loud assertions and Rust `Result` paths. Rules use their required `allow ... if` syntax.

## Final validation

| Qualification | Result |
|---|---|
| Firestore Emulator security cases | 12 passed |
| Full JavaScript suite | 2,175 passed across 143 files |
| Full Rust suite | 60 passed, including TLS startup, secure credential handling and redacted Firebase errors |
| Confidential service suite | 7 passed |
| Focused backup/recovery JavaScript run | 58 passed |
| Frontend and service typechecks | Passed |
| Native Rust check, locked/offline | Passed |
| Production frontend build | Passed |
| Production Dev exclusion | Main and Settings routes passed |
| Application version validation | 0.1.12 unchanged |
| Final native Dev after restart, before deployment | Same persisted Google account, two explicit refresh calls, Firebase binding passed; read-only Firestore HTTP 403 |
| Post-deployment native owner read | Passed; 0 backups; localStorage unchanged and all backup/sync consent OFF |
| Post-deployment unauthenticated reads | Backup, sync and private-service reads each denied with HTTP 403 |
| Rules deployment | Exit 0; active source SHA-256 matches the approved candidate exactly |
| Credential audit | Two scoped Windows credentials present; no matches in 314 scoped profile/log files or the in-memory localStorage check |

Before the rules correction, the expanded emulator suite had 9 passing cases and 2 failing cases: non-Google identities and premature manifest publication. Both now pass. A separate new restore qual reproduced acceptance of a remote active Salah lock before its correction. Permission-denied messages in the emulator log are expected rejection cases, not live-project errors.

The emulator runs only at `127.0.0.1:8188` using `demo-jeqqi-cloud`, never the live project ID. Its downloaded emulator JAR is SHA-256 checked. `src-tauri/target/firebase-emulators/rules-verification.json` records the exact rules hash, successful result and runtime; the runner also checks that the rules did not change during qualification. The machine-readable summary is [firebase-security-validation.json](firebase-security-validation.json).

## Final isolated native verification before deployment

The verified executable is `src-tauri/target/isolated-dev/release/jeqqi-dev-firebase-20261025-errors.exe`, SHA-256 `11B28D4EA35934A83078EB85268EEBE0AF810CE79BCE5F48998E5BFA7BDD3B84`. It was built without bundling, signing or installation. The previously interrupted Computer Use session was stopped by the physical Escape key; that interruption was not an application failure. On resumption Dev was already closed. The final executable was launched with the existing isolated profile, without rebuilding or repeating browser consent.

Its qualification profile is `src-tauri/target/qualification-profiles/calendar-native-1792950836648`. Native checks confirmed Dev identity, zero tasks, no active Work/Break or Salah, real Cold Turkey commands disabled, cloud consent OFF, automatic backup OFF and synchronization disabled. No owner profile was copied. Two calls to `google_identity` refreshed the persisted credential and returned the same Google subject as the previously saved local account. `cloud_backups` then refreshed again, exchanged the Google credential with Firebase and passed the project, Firebase UID and Google-subject binding checks before attempting its sole read-only Firestore request. That request returned `ConnectionHttp403`. Every localStorage value remained unchanged during qualification.

Evidence: `src-tauri/target/calendar-native/calendar-native-1792950836648/firebase-final-native-qualification.json`. The HTTP 403 is consistent with the owner's reported live deny-all rules; it does not establish live owner-write permission, a successful live backup/restore, or live two-account isolation.

The previous build returned the successful loopback page but never saved a Google credential. A new native qual reproduced a panic in Reqwest's HTTPS-client constructor: `rustls-no-provider` was enabled without an installed crypto provider. The callback page precedes the token exchange, so its success did not establish completed authentication. Startup now explicitly installs the existing Ring provider once before constructing Tauri or any HTTP client. Rustls remains pinned to 0.23.46; no additional crypto-provider package or application `if` statement was added. In the TLS-corrected native build, another owner-completed callback returned a visible `GoogleTokenHttp400` and re-enabled Continue with Google. This verifies that the previous stuck state was corrected; it does not claim completed sign-in. The native harness also now waits for the actual WebView application URL instead of asserting before navigation is ready.

A separate live endpoint probe sent only the supplied public client ID and an explicitly invalid synthetic authorization code. Google returned `invalid_request` with `client_secret is missing.` No user token, valid authorization code, client secret or productivity record was sent in that probe. The current build adds a local password control for the existing Desktop registration credential, using the native vault boundary. It is stored separately from Google's refresh token, bound to app identity, profile and Desktop client ID. The field clears after saving; saving neither authenticates nor uploads. Public config rejects secret properties. OAuth errors return only known error identifiers and the known missing-secret classification, never arbitrary response descriptions or tokens. Constructor, credential isolation, token-form and error-redaction Rust quals pass; the UI qual verifies cleared input, unchanged local records and no authentication/upload on save. New UI copy is Latin and marked TODO for human review.

The owner completed browser consent and local credential entry. The initially supplied Firebase key was rejected with `API_KEY_INVALID`; its corrected public value is now configured only in isolated Dev and has passed the Firebase exchange. Firebase error diagnostics return only allowlisted identifiers and fixed classifications; arbitrary provider descriptions and tokens are not returned. Positive live backup/restore remains pending deployment approval and separate synthetic qualification.

## Local credential and log audit

The audit inspected only the existing isolated Dev `google` refresh record and separate `google-client` registration record through Windows Credential Manager. Both are generic credentials with local-machine persistence within the current Windows user's credential set. Their target names are separated by provider and bound to Dev app identity, profile path and Desktop client ID. Secret values were used only in local memory for matching; they were never printed, put in command arguments, written to audit files or sent to another service by the audit.

The closed-profile audit checked 314 scoped profile/integration-log files (74,034,854 bytes). The subsequent audit checked 23 integration/emulator logs and localStorage passed through an in-memory pipe. Exact credential comparisons included UTF-8, UTF-16 and URL-encoded forms, plus token-pattern checks. Both audits found zero matches. Public configuration contains only its seven allowed public fields. Scope was this Dev profile and integration/emulator logs; unrelated OS/browser logs were not inspected. Proofs are `src-tauri/target/firebase-profile-credential-audit.json` and `src-tauri/target/firebase-storage-credential-audit.json`.

## Public configuration received

The owner supplied project ID `jeqqi-c81e4`, the complete Desktop OAuth client ID, and a corrected public Web API key. These values are configured only in the ignored Dev qualification profile, not embedded in source or production configuration. The existing Desktop registration credential was entered locally and is protected separately in Windows Credential Manager.

No further public SDK field is needed for the implemented native REST flow. Confirm the intended Firestore database is **`(default)`** before deployment: that is the database targeted by the integration and deployment configuration. No `authDomain`, Web `appId`, storage bucket, sender ID, measurement ID or Realtime Database URL is consumed. Do not send a client secret, downloaded OAuth credential JSON, service-account key, private token, signing key or password through chat.

Google identity alone does not establish successful Firebase authentication. The native cloud boundary prefixes exchange/binding errors with `FirebaseAuthentication:`; the final read returned a later Firestore `ConnectionHttp403`, not a Firebase error. Reading a backup list does not upload productivity records. Automatic backup, synchronization and local cloud consent remain OFF.

## Deployment — prepared, not executed

Explicit owner approval of the rules above is required before changing `jeqqi-c81e4`. Keep the live deny-all rules in place until then. There is no need to create empty user documents or upload any records to deploy rules.

After approval, recheck the qualified file hash and target project, then use an already installed, owner-authenticated Firebase CLI from the `cloud` directory:

```powershell
Set-Location -LiteralPath 'C:\Users\jabib\Documents\thirdTimerDesktop\cloud'
Get-FileHash -LiteralPath .\firestore.rules -Algorithm SHA256
firebase.cmd deploy --only firestore:rules --project jeqqi-c81e4 --config .\firebase.json
```

This command is preparation only. Neither CLI installation/login nor deployment has been performed. `firebase.cmd` was not found on the current shell's PATH; an owner-authenticated Firebase CLI with rights to this project is a deployment prerequisite. Requalify and obtain approval again if the reviewed rules change. Google consent, refresh and Firebase binding are now verified. Live owner-write permission and backup/restore remain unverified. See [first test backup steps](firebase-first-test-backup.md) for the remaining gates.

At the deployment approval gate, the unchanged rules passed all 12 emulator quals again at 18:41:25 UTC on October 25, 2026. The loopback run used only `demo-jeqqi-cloud`; log: `src-tauri/target/firebase-approval-gate-rules.log`. The inspected CLI configuration SHA-256 is `356ACB7F91837A014DAD678B82545235306F43889AB93EBB89CDA4AC78005DE9`. Its single rules entry targets `(default)`; no `.firebaserc`, index configuration, hosting/functions configuration or deployment hooks were found. The deployment guide supplies owner-local installation/login/database-list commands and checks both reviewed file hashes before rules-only deployment. Those CLI commands have not been executed, so live database identity and deployment IAM remain prerequisites.

The future synthetic round-trip must use a fresh qualification profile, never the existing verified Dev profile. The native Dev-only directory override and profile-scoped vault binding were inspected. A fresh profile requires its own owner authentication. The same Firebase UID still shares one cloud namespace across profiles: the trial must address only its exact immutable synthetic snapshot and leave `sync/main` unchanged. Native restore is confined to the newly verified profile root and retains a local rollback; the trial itself is pending approval. Real-data consent, automatic backup and synchronization remain OFF. The guide adds one new PowerShell `if` guard for configuration-hash mismatch, alongside the existing rules-hash guard; no application or rules branches were added in this review.

Installed production executable SHA-256 remains `3D2C19A585ED779162D915AAB597C45A61CC3823701B7595B4B1B99F8BDFDFAA`. Its profile was not opened or modified. HEAD remains `6d2eb0a8e79b96336213a5f840110cc1f55bbded`; all existing feature work and this security refinement remain uncommitted.

## Completed owner-approved deployment

The preparation and pre-deployment checkpoints above are retained as historical evidence. They are superseded for live access by [the completed deployment receipt](firebase-rules-deployment.md): CLI 15.34.1 authenticated through owner browser consent, project/database verified, original deny-all source backed up with read-back/hash verification, rules-only deployment exit 0 and active source hash matched. The new ruleset is `projects/jeqqi-c81e4/rulesets/670d22e1-35ba-48d5-a37c-5bf5a9f778a3`. The exact rules and CLI configuration were unchanged throughout.

Post-deployment native owner list returned 0 backups and did not alter localStorage. Three live unauthenticated reads were denied with HTTP 403. The exact deployed source passed all 12 emulator quals again; a second live account was not used. No backup, restore, Firestore data write or sync-pointer update occurred. The deployment authorization is exhausted; the next synthetic round-trip requires separate approval and a fresh isolated profile.

## Official references checked

- [Firebase REST authentication and OAuth credential exchange](https://firebase.google.com/docs/reference/rest/auth#section-sign-in-with-oauth-credential)
- [Firebase identity claims used by rules](https://firebase.google.com/docs/rules/rules-and-auth)
- [Firestore REST authorization: Firebase tokens use Security Rules; service accounts use IAM](https://firebase.google.com/docs/firestore/use-rest-api)
- [Firestore Rules conditions and Admin SDK bypass](https://firebase.google.com/docs/firestore/security/rules-conditions)
- [Firestore document limits](https://firebase.google.com/docs/firestore/quotas)
- [Emulator Security Rules qualification](https://firebase.google.com/docs/rules/unit-tests)
- [Firebase CLI partial deployment](https://firebase.google.com/docs/cli#partial_deploys)
- [Windows Credential Manager credential reads](https://learn.microsoft.com/en-us/windows/win32/api/wincred/nf-wincred-credreadw)
- [Windows generic credential storage and persistence](https://learn.microsoft.com/en-us/windows/win32/api/wincred/ns-wincred-credentialw)
