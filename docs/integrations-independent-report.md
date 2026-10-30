# Independent integration completion — October 27, 2026

Continued the existing uncommitted batch. No commit, version bump, signing, installation, release publication, live rule change, real productivity upload or production profile access occurred. Installed production remains outside all fixtures. The code and automated checks described below are complete; account authorization, service deployment and the specifically limited native Windows input acceptance remain separate.

## Main-workflow checklist

- [x] Inspect the current repository, prior live evidence, integration reports and existing source before adding work.
- [x] Complete independently reproducible Google/Firebase backup, account-bound recovery and offline-retry gaps using synthetic data.
- [x] Complete independent Canvas reconciliation, malformed-record and offline polling fixes.
- [x] Complete independent Notion archival lifecycle, durable cursor and shared polling fixes; preserve both discovered schema candidates.
- [x] Verify direct Canvas, direct Notion and Canvas-via-Notion identity/field-ownership scenarios, conflicts and preservation through the full suite.
- [x] Correct the requested Salah diagnostics and reproduce/fix integration Settings typography without changing the approved dashboard arrangement.
- [x] Run JavaScript, Rust, service, emulator, typecheck, production frontend, locked Windows release, exclusion, dependency, data-integrity and rendered checks.
- [x] Build a fresh uniquely named unsigned isolated Dev executable and verify its actual native WebView with fake reminders.
- [x] Save one owner-only future setup checklist, final artifact/changed-file manifests and machine-readable evidence.
- [ ] Complete native Windows wheel/thumb injection on the final executable when the desktop tool/window is available; do not substitute programmatic scrolling for that claim.
- [ ] Complete institution-authorized live Canvas, native Notion and independent second-Google-account acceptance after the deferred owner actions.

## Changes finished in this run

Cloud uploads now retain an account/profile-scoped immutable pending snapshot before transport. Interrupted retries verify and replay exactly those bytes after module restart, then back up later offline edits. Identical successful uploads are skipped; concurrent requests in one WebView share one operation. Pending corruption fails before IPC, and one account never sends another account's pending job. Existing immutable chunk verification handles partial server uploads and idempotent retry; failed downloads are safe to restart because no local restore happens before complete size/hash/schema verification.

Cloud review and restore require consent bound to the current Google subject and local profile before and after asynchronous operations. Malformed binding bytes are rejected by the cloud boundary without recreating the local profile. Sign-in/out clears stale displayed restore/sync reviews. Existing stale-preview/revision protections, timestamped rollback, transaction recovery, active Work/Break/Salah exclusions, legacy migrations and account-isolated Dev layout transfer remain qualified. Queue records are not included in exported snapshots. No real consent checkbox was changed by this run.

Canvas transient failures retain the owner's explicit polling preference, allowing the next scheduled retry. A response from an old course selection or changed account/profile cannot be applied. Invalid points values now fail rather than being coerced. Reconciliation fetches the selected courses and applies changes incrementally by stable institution/course/assignment identity; it does not claim a server-side delta endpoint. The existing official/personalized due-date transport, pagination/cycle bounds, unavailable-assignment handling and conflict preview remain in place. Local completion, Focus, estimates, subtasks, rewards and history are preserved.

Notion now queries both active and archived partitions using the same paginated read-only route and inclusive edited-time watermark. Native request construction is covered by a new Rust qual. Optional archive/trash flags are validated and carried into source metadata. Archived imported tasks remain locally intact; previously unseen archived pages are not created as new tasks. Pages not returned by an authorized query are not assumed deleted. A returning page reuses its original local task. Automatic sync reads the latest persisted watermark on every attempt, preserves current configuration/cursor on failure and guards mapping/account changes during a request. Main and Settings use one polling implementation rather than separate automatic paths. Completion remains external metadata, never an invented local Work event or reward.

The two requested Latin Salah errors are now “Unable to read Salah status.” and “Unable to save Salah protection. The previous state is retained.” Prayer calculations, enforcement, Arabic/Qur'an wording and all 60 approved reminders were unchanged. Integration controls inherit a common font and spacing. Native screenshot review exposed 16px body text against standard 14px Settings text; the new rendered qual first failed, then passed after explicit 14px body text and consistent heading sizes were applied. The final native executable confirms the same sizes. No new explicit application `if` statement was needed; existing guards, assertions and bounded sequencing were used. Human comments were retained.

## Coverage and preservation

| Requested area | Existing implementation retained / qualification |
|---|---|
| Google/Firebase authentication | Previous live Google refresh, Firebase UID/project/subject binding and protected credential evidence retained; new account-switch/consent guards qualified synthetically. No new login requested. |
| Backup versions and retention | Version-1 schema, immutable content IDs, manifest-last upload, per-chunk/whole hashes, exact sizes/part counts, listing and explicit restore remain implemented. All snapshots retained; no overwrite/delete or automatic pruning. |
| Offline queues and interrupted transfers | New durable upload job replay after module reload; offline edit catch-up, corruption rejection and per-account separation. Canvas/Notion retain local records/baselines/cursors for reconciliation after reconnect. |
| Restore preview, rollback and migration | Stale local/remote reviews fail; old history is never merged by last-write-wins. Invalid data, active remote/local locks and quota/write failures preserve the local data. Rollback recovery and idempotent legacy task-clock migration pass. |
| Canvas | Course filters, all pages, overridden dates, metadata/status, repeated imports, title-independent IDs, deadline changes, missing assignments, preview races, local field preservation and retry qualified with synthetic responses. No Canvas write API is allowed. |
| Notion | Data-source/property mapping, relations and property pagination, inclusive cursor replay, conflicts, both archive partitions, returning pages and duplicate prevention qualified. Two previously discovered schemas preserved as proposals; native REST IDs remain unselected/unverified until authorization. |
| Cross-integration ownership | Both import orders deduplicate one canonical Canvas URL despite differing titles. Canvas owns official due dates; local accounting/completion stays local; mapped Notion values and conflicts remain explicit. |
| Calendar/reminders | Full-cell semantic colors, sacred/Ramadan boundaries, individual significant dates, legend, dual dates, note editing and scroll accessibility remain covered. Public holidays remain off by default. |
| Security | Twelve emulator authorization quals include unauthenticated and cross-account denial. Native synthetic vault round-trip passes. A 298-file source/current-log credential-pattern scan found no matches; this is not a claim of exhaustive secret detection. |
| Production exclusions | Final production main/Settings have no Dev metadata, controls, shortcuts or Dev layout-storage access. Native Dev is compiled with isolated identity and a separately verified disposable profile. |

The formal Notion archive selector is separate from trash status; the implementation uses the documented `is_archived` query field and validates returned `in_trash` metadata. See [Notion query documentation](https://developers.notion.com/reference/query-a-data-source). Current Firestore's 1 MiB per-document limit comfortably exceeds J.E.Q.Q.I.'s 350,000-byte chunk payload plus metadata; J.E.Q.Q.I. additionally enforces 16,000,000 snapshot bytes and 46 parts. That is a per-snapshot restriction, not a total account storage budget. See [Firestore limits](https://firebase.google.com/docs/firestore/quotas).

## Final validation

| Check | Result |
|---|---|
| JavaScript | 2,193 passed across 146 files, up from 2,176 / 143 at the starting checkpoint |
| Rust | 61 passed, including the new native archive-query qual and synthetic Windows vault round-trip |
| Confidential connection service | 7 passed |
| Firestore emulator | 12 passed on `demo-jeqqi-cloud`, loopback only; approved rules hash unchanged |
| Stronger restart-focused run | 8 cloud quals passed after adding explicit module unload/re-import |
| Frontend and service typechecks | Passed |
| Production frontend build | Passed after final source changes |
| Locked Windows release check | Passed for `x86_64-pc-windows-msvc` |
| Production exclusion | Main and Settings passed |
| Final rendered matrix | 56 production + 42 Dev combinations passed across 14 theme variants and supported sizes |
| Final native programmatic WebView | Startup, exact profile isolation, Settings version/14px fonts, reminder markers, colors, expanded content, month navigation and full scroll range passed; no alerts/page errors, Work session or live credentials |
| npm audits | Application and service: zero reported vulnerabilities |
| Cargo audit | Zero vulnerability findings; six existing informational warnings retained |
| Diff/rules/artifact integrity | Passed; local rules and `firebase.json` match initial SHA-256 hashes; executable hash verified |
| Language audit | Not passing globally: one existing intentional Latin credential-help finding remains under AGENTS.md rule 13; requested Salah diagnostics corrected |

The final native calendar reached 2320.14px against the integer 2320px measured range (fractional layout rounding), with 402px client height and 2722px content. It reached both ends within one CSS pixel. There was no outer dashboard scrollbar. This used direct DOM actions in the actual final native WebView, not Windows wheel/thumb injection. An interim build was observed windowed/maximized. Computer Use's initial approval timeout recovered, but subsequent native input encountered invalid 16×16 geometry, minimization and physical input. Native Windows wheel/thumb verification remains limited, and no application failure is inferred from that interruption. Browser wheel, thumb, keyboard and reminder-editing quals did pass across the final rendered matrix.

Initial restricted Rust vault access failed with `CredentialWriteFailed`; the authorized synthetic-vault rerun passed all native quals. The first emulator attempt found Java missing from PATH; using the existing pinned JRE passed all 12. The initial final JavaScript run found stale source-inventory line metadata after the component edits; refreshing the inventory fixed that qualification, and the complete suite was rerun. The 16px/14px font mismatch was reproduced by a failing rendered qual before correction. No failure was converted into a passing claim by suppressing checks.

Cargo warnings remain for proc-macro-error 1.0.4, zbus_names 4.3.4, zvariant 5.15.0, zvariant_derive 5.15.0, glib 0.18.5 and yanked yoke-derive 0.8.3. The audit database was refreshed on October 27. This is not described as a fully clean dependency audit.

## Live status, limitations and owner phase

Google/Firebase auth, protected refresh and the genuine synthetic cloud round-trip were verified in the October 25 checkpoint. They were not reauthenticated in this run; the new disposable profiles intentionally have no live credentials. No extra cloud records or sync pointer were written by this run. The native Canvas/Notion integrations remain disconnected pending external authorization; connected Notion tooling's schema access is not a desktop credential. Live second-account isolation remains emulator-qualified, not live-qualified.

The confidential OAuth service is not deployed; its initial refresh design requires one instance and concurrency one. No distributed lease is claimed. Immutable snapshots and interrupted-upload orphans are retained, with no aggregate quota enforcement or automated deletion. No end-to-end encryption is implemented. Local pending/rollback storage may fail on browser quota, in which case the existing data is preserved and the operation fails explicitly. Active duty sampling or another local edit invalidates a strict restore/sync preview and requires refreshing the preview; no comparison was broadened to ignore accounting fields.

The only owner-dependent setup is consolidated in [integrations-manual-setup-next-phase.md](integrations-manual-setup-next-phase.md): institution-approved Canvas access, the chosen Notion source/read credential and any related-source sharing, a second genuine Google login for live isolation, optional separate real-data/automation consent, any chosen confidential-service deployment/permissions, and later native input tool access. No new question or request for action is made during this run.

## Final artifact and files

Executable: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\isolated-dev\release\jeqqi-dev-independent-20261027-final-090902.exe`

SHA-256: `A811B7A84A1E5E1793E8C36020E1C826C59DB050C671FEA816C3E66E920F89A1`. Version `0.1.12`, identity `com.jeqqi.desktop.dev`, unsigned, unbundled, not installed. The interim artifact was retained under its different filename.

This run changed 13 runtime files, 5 qualification files, the rendered-check script and source inventory, and added the report/setup/validation/candidate/changed-file documents. Full accumulated working-tree paths and hashes are in [integrations-independent-changed-files.json](integrations-independent-changed-files.json); this includes earlier uncommitted work and is not represented as all newly written in this run. The machine-readable [validation report](integrations-independent-validation.json) lists this run explicitly.

### Runtime files changed in this run

- `src/frontend/utils/cloud-sync.ts`
- `src/frontend/utils/native-connections.ts`
- `src/frontend/utils/integrations.ts`
- `src/frontend/utils/notion-sync.ts`
- `src/frontend/utils/canvas-sync.ts`
- `src/frontend/hooks/useNotionSync.ts`
- `src/frontend/hooks/useCanvasSync.ts`
- `src/frontend/components/NotionConnection.tsx`
- `src/frontend/components/AccountCloud.tsx`
- `src/frontend/components/connections.css`
- `src/frontend/components/SalahGate.tsx`
- `src/frontend/components/SalahCompanion.tsx`
- `src-tauri/src/connections.rs`

Evidence and durable checkpoint: `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\independent-integrations-20261027-081345`. The checkpoint names the harnesses, exact isolated profile paths, known input limitation and remaining verification commands. No work is claimed to continue after this session ends.

Both synthetic native instances were quit normally through the application?s protected quit API after confirming no tasks, live credentials, cloud consent, Work/Break session or active Salah lock. Both temporary inspection ports are closed. No force termination was used.
