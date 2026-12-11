# Source publication audit — December 10, 2026

Scope: existing local Git history plus the complete current tracked/untracked publication file set. No upload, remote mutation, history rewrite or production-profile access is performed. This audit supports later owner approval; it is not an absolute guarantee that pattern scanning can detect every possible secret.

## Original history

- Original HEAD: `ad9f3793181e946e659beeaecd83c65da09dc2d1`; branch `master`.
- All reachable refs: 15 local branches, 47 commits, no tags. The only remote is the separate release-assets repository.
- Enumerated **2,500 Git objects** and extracted **all 2,048 unique reachable file blobs**, totaling **51,769,853 bytes**. Historical paths were also inspected for credentials, database, backup, executable and archive names. No relevant personal-data or credential path was found.
- Gitleaks **8.30.1** was downloaded from its official GitHub release and checked against that release's SHA-256 checksum list. Windows x64 archive SHA-256: `D29144DEFF3A68AA93CED33DDDF84B7FDC26070ADD4AA0F4513094C8332AFC4E`. This is checksum verification, not independent publisher-signature attestation.
- Ran the default scanner over `git --all --full-history` and independently over every extracted blob. The latter avoids relying only on changed lines in patches. Gitleaks reported approximately 38.31 MB of scanned content; binary/media handling is scanner-specific. Additional raw-byte checks covered all 51.77 MB for private-key headers, database headers and serialized credential/profile-record patterns.
- Both scans reported the same **five false positives**: the constant `jeqqi.prayer-notification-diagnostics.v1` at `src/frontend/utils/prayer-diagnostics.ts:4`, and four SHA-256 source fingerprints in `docs/dashboard-baseline-preservation.json` (lines 86, 146, 180 and 214 in the historical version). Each was inspected in its historical blob. No credential allowlist was broadened and no pattern was suppressed.
- No actual private keys, credential values, database files or serialized tasks/sessions/Work-segment arrays were found by these checks. Public updater verification keys, Firebase identifiers and OAuth client IDs are not private credentials. Keep them distinct from private signing material, OAuth client secrets and tokens.

Only objects reachable from existing refs are publication candidates. Local reflogs, dangling objects, ignored folders and the owner's profiles are not pushed by the documented branch pushes. Do not publish `.git` as a raw folder or push an audit bundle; that would bypass the reviewed publication method.

An additional scan covered the complete stored Git object database, including dangling/unreachable objects: **4,558 objects**, **3,194 blobs**, **104,886,220 blob bytes**. All blobs were extracted as raw scan inputs; the scanner inspected approximately 104.88 MB and found only the same five already inspected false positives. Raw credential/database/profile-pattern checks also found no matches. `git fsck --full --no-reflogs` returned success, with existing dangling objects reported but no corruption. No objects were pruned. The original repository retains those local objects; the verified publication-history bundle preserves the reachable refs and commits.

## Current source and exclusions

The shared gitignore now excludes nested Cargo targets, build output, local release snapshots, environment files except examples, credential/key formats, databases, logs, dumps, private-profile/backup directories and local bundles. The owner-specific Notion discovery receipt was previously excluded only in `.git/info/exclude`; that exclusion is now portable. Required media assets and synthetic qualification fixtures remain included.

The obsolete `codex-changes.diff` is removed from the index only. Its local file and original Git history are preserved. No application source, historical commit, installed executable or profile was deleted. A gitignore cannot remove files already committed from history; the history audit therefore remains necessary. No secret was found that warrants history rewriting or credential rotation on this evidence.

Committed layout fixtures contain geometry rather than productivity records. Historical rendering reports identify their sample tasks/balances as synthetic; sampled dashboard images were inspected. Images are not comprehensively OCR-scanned, and heuristic scans do not prove the absence of every form of personal prose. Retain the private repository and review future screenshot additions before committing. Raw local owner-record reproductions and backup evidence remain under ignored target folders.

## Local preservation and repeatability

Run `node scripts/prepare-cloud-handoff.mts` to create a new timestamped local handoff under ignored `src-tauri/target/`. It makes a byte-verified source review copy, per-file SHA-256 manifest, working-tree patch/status and a verified `git bundle --all`. The source copy is a review export, not a substitute repository for pushing; the bundle preserves the original refs/history separately. Keep the final run's path/hash from the completion report. Re-run after editing the handoff documentation to capture the final state.

Scanner findings and extracted historical blobs stay in ignored `src-tauri/target/cloud-transition-audit/`. Never add that folder or an original-history bundle to GitHub. No live cloud calls or credentials are needed for these scans. Re-run history/current-source scanning after any subsequent changes and before first publication.

Reproduction commands, with the checksum-verified scanner on PATH:

```powershell
gitleaks git . --log-opts='--all --full-history' --redact=100 --report-format=json --report-path=src-tauri/target/history-gitleaks.json
gitleaks dir 'PATH_TO_NEW_HANDOFF/source' --redact=100 --report-format=json --report-path=src-tauri/target/current-gitleaks.json
```

The scanner returns nonzero for the five documented false positives. Inspect exact file/line/value context; do not blindly treat any future five findings as the same five. The original all-blob extraction manifest and redacted scanner reports are preserved locally. See `cloud-transition-validation.md` for build/qualification results and remaining dependency findings.

## Remaining gates

See `cloud-development.md` for exact owner commands. Approval to upload has not been given. Hosted Actions and Codex Cloud setup cannot be claimed successful before the repository exists and their actual runs pass. The application quota failure remains unresolved and blocks treating the current source as an approved production update. Signing, native acceptance and production backup/installation are separate future gates.
