# School YouTube Access

Implementation date: 2026-10-03. Application version remains 0.1.6; Node package metadata remains 1.0.0.

## Dedicated-block setup

Create a second, unlocked, continuously controllable block in Cold Turkey, recommended name `J.E.Q.Q.I. YouTube`. Configure its contents yourself. J.E.Q.Q.I. never reads, imports, creates, edits, or backs up Cold Turkey block contents, databases, sites, or applications. Use a distinct exact name from the general integration, without competing schedules or automatic starts. Current and pending School names are reserved against general-block configuration.

> For temporary school access to work, YouTube must not also be blocked by another active Cold Turkey block. Put YouTube in this dedicated block if you want J.E.Q.Q.I. to control its temporary availability.

Open Settings → Cold Turkey Integration → School YouTube Access, enter the exact dedicated name and enable it. Save applies tighter settings immediately and schedules weaker settings where Strict Mode requires it. Exit Cold Turkey from its system tray before real CLI commands; closing its window alone is insufficient. The prerequisite is checked for each real command, so the tray need not be exited before launching J.E.Q.Q.I. itself. J.E.Q.Q.I. never kills Cold Turkey.

Copy the Cold Turkey block name exactly, including capitalization and spaces. Names are configurable literal arguments: J.E.Q.Q.I. does not trim, normalize, change capitalization, or substitute an example name. A process can exit 0 even when a differently named installed block remains unchanged.

Settings shows **Active saved block** directly below the input, outside Dev diagnostics. This saved name is authoritative for dispatch. A pending rename can appear in the input while the active name remains unchanged; **Pending replacement block name** appears separately in the pending panel, with a separate **Effective** time. An unsaved input never changes the command target.

`Test Start` requests the blocking state. `Test Stop` requires the same eligible School task, purpose, cap, and cooldown as a normal pass; it records a pass, sends Stop, then immediately ends access and sends Start. This deliberately avoids an unrestricted setup bypass. It consumes measured usage and starts cooldown. Only saved configuration is targeted, never an unsaved draft name.

## Eligibility and fixed passes

Existing tasks default to no YouTube requirement. Only an open active School task with an explicit **Requires YouTube** decision is eligible. Enabling it stores `youtubeRequestedAt` and `youtubeEligibleAt`; the default delay is ten minutes. Unrelated edits preserve those timestamps. Disabling the requirement or changing away from School clears it immediately; changing back requires a fresh decision and delay. A stricter current delay also raises the effective eligibility time.

Access additionally requires Work, enabled configuration, a usable adapter, settled startup/commands, no active pass, remaining daily allowance, and expired cooldown. The Main section displays the reason or countdown, daily usage and remaining allowance. Purpose must contain non-whitespace text, at most 500 characters; it is retained verbatim without AI truth validation. Defaults offer only fixed 15/30/45-minute buttons. Options exceeding the remaining cap are disabled. Settings offers preset choices, including 60/90 minutes; there is no unlimited or free-form pass duration.

A pass belongs to one task ID and has one immutable wall-clock expiry. No additional pass or extension is permitted while active. Break, Away, Pause Tracking, Off Duty, and pending task/timer input request Start while the original clock keeps running. Returning to settled Work on the same eligible task can request Stop for the original remaining time. Task switching, task completion/ineligibility, Session end, integration disable/name replacement, expiry, exhausted cap, invalidating stricter settings, or adapter failure permanently end the pass and request Start. The compact section is also available in Focus Mode.

## Daily cap and cooldown

Default allowance is 60 minutes per local calendar day. A separate exposure ledger counts elapsed intervals between Stop dispatch and a successful Start process receipt. The ledger treats that receipt as the end of exposure; it does not measure external block state. Midnight splits intervals between local days without deleting history; Session end and restart do not reset usage. The ledger does not change Work Focus, Break Wallet, timer accounting, stats, scores, or debt analytics.

Default cooldown is fifteen minutes after the pass ends, including manual end and guarded Test Stop. A delayed successful re-block extends cooldown from that receipt. Increasing cooldown extends a cooldown already in progress; shorter cooldown is a delayed relaxation in Strict Mode. No pass can begin until the persisted cooldown expires.

## Strict Mode and pending relaxation

Strict School YouTube Access is ON by default. Increasing cap, decreasing cooldown or eligibility delay, adding any duration, turning Strict Mode OFF, or replacing an enabled block name schedules a persisted relaxation for 24 hours later. The UI shows the pending fields, targets, effective time, and cancellation. Re-saving the same pending target preserves its original activation time. Adding a new weaker target restarts the delay for the batch. Selecting an existing effective value cancels its pending field; Cancel pending change cancels the batch.

Tighter changes apply immediately. Mixed duration changes remove old choices immediately while additions wait. Removing every duration disables grants. Delayed changes apply on the existing shared application tick, including before block setup. No settings change changes a pass deadline. Stricter cap, eligibility, or duration changes can invalidate the active pass immediately.

## Recovery, persistence, and history

School settings, pending relaxation, cooldown, runtime marker, and history live under `jeqqi.schoolYoutube.v1` in the existing isolated local storage. Task metadata remains with task records. A native process nonce and reload epoch distinguish full restart/reload from Main/Settings navigation. Navigation retains the pass deadline; a new controller still requests Start before reconciling any remaining access. Full restart/reload ends the old pass with `application_restart_recovery` and requests Start first. No pass is automatically restored.

History retains stable pass ID, task ID/title snapshot, dedicated block name, Session ID, purpose, request/start time, requested minutes, fixed expiry, end time/reason, actual minutes, and exposure intervals with timestamps/reasons/mock provenance. Actual minutes are derived from intervals; an open interval remains chargeable until successfully re-blocked. Deterministic end reasons include `expired`, `ended_manually`, `task_switched`, `left_work`, `task_became_ineligible`, `integration_disabled`, `application_restart_recovery`, `adapter_failure`, `daily_cap`, and `settings_stricter`. Temporary non-Work closures use interval reason `left_work` without ending the original pass.

Full backups include School settings, history/usage, cooldown, pending changes and task metadata. Exported passes are ended snapshots without a live runtime marker. Export does not modify current access. Restore never restores a live pass; old backups remain readable and clear stale School state. Settings restore/wipe first ends current access and requires a successful re-block receipt before replacing records. Invalid School data or general-name collisions fail before restore writes. Backups contain no Dev real-control permission or Cold Turkey contents.

## Adapter and Dev safety

The controller uses the existing shared adapter and native command lock. Native code continues to discover the fixed executable, validate literal names, pass exactly `-start`/`-stop` and one separate name argument, check the tray prerequisite, and return structured receipts. No shell, arbitrary executable, new polling loop, or new native execution path was added. General-block policy is unchanged; School commands never target the general name.

Each School request owns its target, action, sampled mode, and nullable result. Starting a request clears its result, so a pending Start cannot display an earlier Stop success. Native receipts retain the exact target, action, separate process arguments, exit code, error, and mock flag. The controller rejects missing or mismatched real receipt provenance. Mock or prerequisite outcomes have no dispatched arguments; a runner failure retains attempted arguments without proving execution. Dev diagnostics show this permanent provenance, but no launch-context journal, environment/token collector, attempt ID, or log path remains.

Real exit-0 receipts say **Start process exited 0** or **Stop process exited 0**. Mock receipts say **Start simulated** or **Stop simulated**. Main and Settings explicitly state **External block state: Unverified. A successful process exit does not verify the external block state.** Installation detection distinguishes an executable not found from browser preview, unavailable native command, denied permission, and other adapter errors; a running tray remains an installed application and prevents real dispatch.

Isolated Dev and browser preview simulate by default. For a manual native test, run `npm.cmd run tauri:dev:isolated`, then enable **Allow real Cold Turkey control for this Dev session** in Settings. The existing visible real-mode banner marks the opt-in. Navigation preserves permission; full restart/reload resets it. Receipts marked **Simulated** do not indicate real control. Changing permission ends any current pass rather than upgrading mock access silently; disabling real permission requires successful re-block first.

A restarted Dev app must remain mock by default even after a real pass. A simulated Start cannot physically re-block or close a prior real/unknown exposure interval. Grants stay pending until explicit real opt-in and a successful real Start. This restriction preserves Dev safety; manually re-block in Cold Turkey if the app cannot send a real command. Native receipts, rather than a sampled frontend mode, determine whether exposure was real.

## Limits and manual verification

A successful CLI receipt confirms process outcome, not independently observed effective blocking. J.E.Q.Q.I. cannot verify the named block's existence, contents, locked state, or YouTube accessibility. Other active blocks may still block YouTube. This is an anti-impulse commitment system, not a tamper-proof boundary against editing local data, restoring an older backup, changing the clock, or modifying Cold Turkey/J.E.Q.Q.I.

An app that is closed, crashed, or asleep cannot run an expiry command. On resume/start, the existing tick reconciles crossed expiry, midnight, cooldown, and pending-relaxation times. Unresolved access is conservatively charged through successful re-block, potentially beyond the original deadline or daily cap; further grants remain blocked. There is no external watchdog. Large clock changes can shift deadlines and local-day accounting; invalid data fails loudly rather than being silently repaired. History growth follows retained usage history. Cross-process or manual changes to Cold Turkey are outside the receipt contract.

Automated policy and dispatch quals use fake adapters/native bridges. The owner separately observed real School Start and Stop outcomes and verified the final name presentation in isolated Dev. Those observations do not make every future process receipt an external-state verification. Sleep/restart and failure recovery have deterministic qual coverage; they are not all independently established by the manual name/UI check. Active School copy is English; School copy-review TODOs were removed.

## Verified exact-name outcome

The unsuccessful instrumented request used the active configured name `J.E.Q.Q.I. Youtube`, while the installed block was named `J.E.Q.Q.I. YouTube`. The difference was capitalization. The owner renamed the Cold Turkey block to exactly match the active saved name, canceled the pending J.E.Q.Q.I. rename, and kept Strict Mode enabled. One instrumented real Start then activated the matching block. Comparing the recorded contexts found no separate launch-context defect; the investigation is closed on the exact-name evidence.

The owner then verified a fresh isolated Dev build with real control OFF: the active saved name was visible outside diagnostics, capitalization/spaces guidance was visible, a capitalization-only pending replacement and its effective time were separate, and the active name remained authoritative. The temporary pending rename was canceled afterward. No real Cold Turkey commands were used for this UI check.

The temporary native launch collector, journal fields, instrumentation-only Windows API features, and superseded investigation documents have been removed. Exact-name presentation and permanent receipt/provenance quals remain. No automatic block-list/status guard has been added: Cold Turkey's output/error contract for such a guard remains a separate, unqualified investigation.

## Final cleanup qualification (2026-10-05)

Fresh validation passes 963 JavaScript quals across 45 files and 25 Rust quals, including all remaining native receipt and Dev-permission cases. Seven investigation-only native quals were removed with the collector. The five frontend process-receipt cases retain process-only wording, permanent Dev provenance without journal fields, production presentation, and pending-result coverage.

The full JavaScript suite passed with `npm.cmd run quals -- --maxWorkers=1`, using the original qual timeouts. Default-worker runs hit the existing five-second Resume Work qual timeout and a following case failed; all nine Resume Work quals passed in isolation and the entire suite passed with one worker. Neither that qual nor its timeout was changed.

Frontend typecheck, Vite build, `cargo check --locked`, and Windows `cargo check --locked --tests --release` all pass. Release-profile compilation explicitly disabled debug assertions, covering the former instrumentation guard mismatch without linking an installer or running release commands. Exact `v0.1.6` version validation passes, Node metadata stays 1.0.0, npm audit reports zero vulnerabilities after the network-enabled registry retry, and diff/new-file whitespace checks pass.

The native executable discovery, tray check and process runner match the working base implementation after newline normalization. The verified active/pending name UI, policy/controller, isolation configuration, lockfiles and versions are unchanged by cleanup. Generated Cold Turkey permissions are restored to their original content and line endings. Ignored historical helper sources, binaries and logs under `src-tauri/target/` remain outside the commit boundary.

No real Cold Turkey control commands, signing/private-key access, production installer, version bump, commit, push or publication were performed during cleanup.

## Architecture and changed files

Pure transition/validation/usage functions feed a controller that persists access intent and exposure intervals before dispatch. The hook observes the existing Cold Turkey tick and current authoritative task/timer input. Main/Focus renders access controls; the existing Settings Cold Turkey card contains configuration/history and authoritative active/pending name presentation. A one-shot restore/wipe preflight reuses the same controller and adapter. Native additions retain restart/reload runtime identity and structured dispatch provenance, while the executable discovery, shell-free process runner, tray prerequisite, and Dev real-control permission remain the base implementation.

The following records describe the original implementation pass on 2026-10-03, before the later receipt and name safeguards. Their file lists and qual totals are historical.

Files changed by the original implementation (25):

- `src/shared/types.ts`
- `src/frontend/utils/school-youtube.ts` (new)
- `src/frontend/utils/school-youtube-controller.ts` (new)
- `src/frontend/utils/school-youtube-runtime.ts` (new)
- `src/frontend/utils/productivity.ts`
- `src/frontend/utils/data-backup.ts`
- `src/frontend/utils/cold-turkey-adapter.ts`
- `src/frontend/utils/cold-turkey-policy.ts`
- `src/frontend/hooks/useSchoolYoutube.ts` (new)
- `src/frontend/hooks/useColdTurkey.ts`
- `src/frontend/components/SchoolYoutubeAccess.tsx` (new)
- `src/frontend/components/SchoolYoutubeSettings.tsx` (new)
- `src/frontend/components/ColdTurkeySection.tsx`
- `src/frontend/components/ProductivityHub.tsx`
- `src/frontend/index.tsx`
- `src/frontend/settings.tsx`
- `src/frontend/style.css`
- `src-tauri/src/cold_turkey.rs`
- `quals/school-youtube.qual.ts` (new)
- `quals/school-youtube-controller.qual.ts` (new)
- `quals/school-youtube-ui.qual.tsx` (new)
- `quals/school-youtube-backup.qual.ts` (new)
- `quals/cold-turkey-ui.qual.tsx` (scope its existing wizard checkbox assertion)
- `quals/focus-yaml.qual.tsx` (scope its existing Focus Mode section selector)
- `docs/school-youtube-access.md` (new)

Initial branch: `master`. Initial status contained only three already-modified generated permission files: `cold_turkey_dev_control.toml`, `cold_turkey_info.toml`, and `cold_turkey_request.toml` under `src-tauri/permissions/autogenerated/`. They are outside this feature's intentional edits. No version, identity, updater, signing, release infrastructure, or pre-existing human comment was changed.

## Conditional inventory for AGENTS.md

Every new production `if` statement is listed here (35). Eligibility and end-reason selection use ordered tables rather than separate branches. The two UI components introduce no `if` statements; native runtime identity introduces none.

| File | New guards, in source order |
| --- | --- |
| `school-youtube.ts` (7) | Validate non-null pending fields; preserve unrelated legacy task edits; clear metadata for non-School/disabled requirement; preserve an existing School eligibility decision; no-op end when no active pass; return Start when no pass; skip recovery when runtime identity matches. |
| `school-youtube-controller.ts` (13) | Save only changed state; no commands when neither current nor unsettled names exist; Start on runtime/permission initialization; skip blank name; deduplicate command per block/action/gate; skip disposed/superseded runtime before dispatch; journal Stop; skip stale/pending/unready/failed/wrong-name Stop and invalidate its cached command; skip disposed/superseded runtime after receipt; record native Stop receipt provenance; handle failed receipt; compensate failed Stop with Start; close exposure after successful Start. |
| `useSchoolYoutube.ts` (7) | Publish status only while mounted; clear error only while mounted; publish error only while mounted; publish discovery only while mounted; skip discovery before observed tick or without configured/unsettled names; wait for observed tick and real adapter discovery when configured; skip real-permission preflight when wholly unconfigured. |
| `school-youtube-runtime.ts` (1) | Skip restore/wipe native preflight when there is no active pass or unsettled exposure. |
| `ColdTurkeySection.tsx` (4) | Wait for observed shared tick; publish fresh task/timer source only if effect is not cancelled; end access/report source failure only if not cancelled; require re-block before permission OFF or changing an active pass's permission. |
| `data-backup.ts` (3) | Validate School/general name isolation when the backup contains School data; sanitize School export when its key exists; sanitize School restore when its key exists. |

These are dispatch, lifecycle, persistence, and validation guards. They do not add branches to timer/accounting, general Cold Turkey policy, analytics, task scheduling, updater, or release logic.

## Original implementation validation

| Check | Final result |
| --- | --- |
| All JavaScript quals | 885 passed across 40 files; baseline 806, 79 added |
| All Rust quals (`cargo test --locked`) | 22 passed; baseline 21, 1 added |
| Frontend typecheck | Passed |
| Vite build | Passed; also rerun by the final isolated Dev compile |
| `cargo check --locked` | Passed |
| Isolated Dev compile | Passed, debug/no-bundle, `com.jeqqi.desktop.dev`, workspace-local target |
| Release/version validation invoked by the Dev compile | Passed, unchanged app version 0.1.6 |
| `npm audit` | 0 vulnerabilities; registry check used the authorized network retry |
| `git diff --check` | Passed; all 11 new files also checked separately |
| Scope comparison against initial tracked-file hashes | Exactly 14 tracked files changed plus 11 new files; all three initially modified permission files remain byte-identical to the initial state |
| Existing human comments | No existing comment lines removed or modified in the Git diff |

The Dev command was `cargo tauri build --debug --no-bundle --config src-tauri/tauri.dev.conf.json -- --locked`, with signing environment variables cleared without reading their contents and `CARGO_TARGET_DIR` set to `src-tauri/target/ui-polish-dev`. Its executable is `src-tauri/target/ui-polish-dev/debug/jeqqi-dev.exe`; it was not launched or installed by the agent. The native compile emitted the existing non-fatal user-directory canonicalization warning and exited successfully.

Final branch remains `master`. Git contains 14 intentional tracked modifications, 11 new files, and the three pre-existing generated permission modifications. No production native release/installer, signing, private-key access, version bump, installed Cold Turkey mutation, commit, push, or publication occurred.

## UI language cleanup before manual testing

This presentation-only follow-up replaces the five active Latin strings found in School YouTube UI:

| Previous active string | English replacement |
| --- | --- |
| `Integratio non habilitata est.` | School YouTube Access is disabled. |
| `Mandatum pendet; expecta.` | Please wait while School YouTube Access updates. |
| `Clausuram alteram, solutam, nomine distincto configura. Tempus ad studium datum est, non Break.` | Create a separate, unlocked block with a unique name. School access is for studying, not Break time. |
| `Test Stop utitur passu eligibili; statim accessum finit et clausuram restituit. Usus et cooldown servantur.` | Test Stop uses an eligible pass, then immediately ends access and re-blocks YouTube. Usage and cooldown still apply. |
| `Haec ratio impetum impedit; securitas contra mutationes voluntarias non est. Exit Cold Turkey ante mandata vera; J.E.Q.Q.I. clausuras alias non mutat.` | This helps prevent impulsive access; it cannot prevent deliberate changes. Exit Cold Turkey before real commands. J.E.Q.Q.I. leaves other blocks unchanged. |

History now displays English labels for all ten end-reason identifiers, including "App restarted or reloaded" for restart recovery. Both panels display readable English for known adapter errors, reusing the existing Cold Turkey diagnostic wording. The identifiers, persisted records, user-entered titles/purposes, policies, timers, callbacks, native commands, and compatibility fixtures remain unchanged. Four School-specific copy-review TODO comments were removed; unrelated existing comments were preserved. No new if-statements were added.

Exactly seven files changed in this follow-up:

- `src/frontend/components/SchoolYoutubeAccess.tsx`
- `src/frontend/components/SchoolYoutubeSettings.tsx`
- `src/frontend/components/ColdTurkeySection.tsx` (remove School diagnostic copy-review TODO only)
- `src/frontend/components/ProductivityHub.tsx` (remove Requires YouTube copy-review TODO only)
- `src/frontend/utils/school-youtube-copy.ts` (new presentation labels)
- `quals/school-youtube-language.qual.tsx` (new)
- `docs/school-youtube-access.md`

The 32 new regression quals reject the five Latin strings in active application source, exercise all eligibility reasons and Settings help, check all ten history reasons and nine known error messages, and verify that user-authored Latin remains verbatim and stored identifiers are unchanged. Full JavaScript validation passes 917 quals across 41 files; Rust remains 22 passing quals. Frontend typecheck, Vite build, locked Cargo check, isolated Dev debug/no-bundle compile, and whitespace checks pass. npm audit reports 0 vulnerabilities. Release/version validation invoked by the Dev compile passes at unchanged version 0.1.6. A tracked-and-untracked file hash comparison confirms only the seven listed files changed in this follow-up. No production native release/installer, signing-key access, real Cold Turkey mutation, version bump, commit, push, or publication was performed.
