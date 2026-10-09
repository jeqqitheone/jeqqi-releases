# School YouTube Access

Development update after frozen/published v0.1.7. Application version remains 0.1.7; Node metadata remains 1.0.0. This document describes the new native-break development batch, not a change to the published installer.

## Architecture and setup

JEQQI eligibility/purpose/cap/cooldown/Strict policy -> native Cold Turkey Delay break -> dedicated continuously ON, user-protected block -> finite 15-minute access periods -> Cold Turkey-owned expiration.

Configure a separate block in Cold Turkey yourself, containing the intended YouTube sites, with continuous blocking, ON, an appropriate user-selected lock, Delay break, a five-second countdown and a fifteen-minute break. Preserve normal Cold Turkey desktop access. JEQQI never changes locks, break settings, block contents, schedules, passwords, services or executable permissions. Another active block covering YouTube can still prevent access.

Settings guidance: ?Keep this Cold Turkey block ON and locked. Set its break type to Delay, with a 5-second wait and 15-minute break.? The accessible hover/focus info explains that JEQQI temporarily requests breaks instead of turning the block off, longer passes have separate protected periods, and the current native period expires if JEQQI closes.

Names remain configurable and literal. Copy the exact capitalization and spaces from Cold Turkey. Invalid names are rejected, never repaired. The active saved name below the input is authoritative; an unsaved draft or Strict Mode pending replacement is not a dispatch target. Pending replacement and effective time remain separate. Current/pending School names must differ from the general Cold Turkey integration name. Old unsettled passes are recovered using their original saved target.

Exit Cold Turkey normally from its tray before real CLI commands. Closing only the window is insufficient. This is checked independently for every command, including later slices and early revoke. JEQQI never kills Cold Turkey. Reopening its tray can prevent the next command; the current native finite period remains the bound if revoke cannot be sent.

Installation/tray discovery does not query a named block's existence, ON/OFF state, lock, settings or browser accessibility. No status/list guard is added and no lock-state verification is claimed. Setup must be checked manually.

## Accepted security model

This provides stronger practical friction while keeping Cold Turkey desktop access. It is not exclusive control or cryptographic enforcement. Cold Turkey/browser controls can still allow a deliberate manual Delay request, unauthenticated to JEQQI. Manual access is outside JEQQI accounting; JEQQI neither monitors nor repeatedly cancels it. Editing local data, changing the clock or changing Cold Turkey configuration remain bypasses. There is no service, secret, executable ACL or network enforcement.

The owner has qualified native grant, access while the block remains ON, natural expiration, and early revoke. Exit code zero remains only process completion. Every receipt and timer describes intended/expected access, not a query of actual external state.

## Passes, timing and state

Only 15/30/45-minute new passes are allowed. These are one, two or three sequential fifteen-minute native slices, with one immutable pass ID and purpose. Existing settings containing 60/90 or other legacy choices load unchanged, but those choices are disabled and cannot grant.

Each slice sends exactly one `-start-delay-break "<literal name>"`. Persist a unique attempt ID, pass ID, slice index, expected window and pending/consumed intent before invoking the adapter. No active renewal, grant retry, catch-up or extra compensating slice is permitted.

Expected access begins five seconds after process receipt completion. It lasts fifteen minutes. The next grant is permitted only at least one second after that expected window ends; it then has its own five-second countdown. Using receipt completion as the anchor delays scheduling conservatively rather than overlapping a native window that may have started earlier. Neither countdown nor the between-period gap consumes usable access. Timing is an estimate; no external deadline query is qualified.

Persisted phases:

- prepared: approved pass, no slice sent;
- granting: unique consumed attempt awaiting receipt;
- countdown: process completed, waiting five seconds;
- active: native access expected;
- between: previous expected window ended, waiting for the conservative next boundary;
- revoking: recovery/early-end revoke in flight;
- completed: all approved slices reached expected expiration;
- failed: adapter/provenance uncertainty, no future slices;
- interrupted: manual/policy/lifecycle/timing end, no future slices.

The record retains requested/planned/consumed seconds, current/total slice count, immutable IDs, each receipt and revoke intent. Main displays expected usable time remaining and current phase/period. It does not say that process completion verifies browser access. End access remains usable even while a grant is in flight; the receipt cannot resurrect the closed pass.

Ending access, leaving Work, session/task changes, lost eligibility, tighter settings or disabling the integration end the overall pass. A consumed current window is revoked once with `-stop-delay-break "<literal name>"`, including during countdown. Future slices are canceled. Return to Work does not resurrect the old pass. The only retry control is **Retry revoke**, disabled during an active pass; it never resends a grant. Failed recovery is deduplicated until explicit retry or a new runtime/permission context.

## Usage and cooldown

School access remains separate from task Focus, sessions, Break Wallet, accounting corrections and analytics. Comparisons use elapsed milliseconds; division into minutes is for output, avoiding fractional-minute cap errors.

A completed process receipt plans one finite access interval starting after the five-second countdown. Charge elapsed expected access, at most fifteen minutes per dispatched slice. A successful compatible revoke truncates that expected interval at revoke completion, with zero usage if still in countdown. The receipt does not independently prove external state. Neither an undispatched future slice nor a countdown/gap is charged. A real native prerequisite receipt with null process arguments proves no process was dispatched: its attempt remains consumed, but it plans/charges zero access and needs no revoke of its own. Mock receipts still model virtual access, distinctly labelled simulated.

Usage is labelled used/reserved, and the usable timer stays Pending during grant dispatch. A matching completed process receipt converts a pending reservation to expected-interval accounting. A pending, failed, mismatched or ambiguous grant conservatively reserves the entire dispatched fifteen-minute interval. It is never refunded merely because external state cannot be verified, including after a later successful revoke. Any timing interruption also retains the entire current dispatched-slice reservation, including completion following lost confidence. A backwards-clock interruption records the observed end timestamp even when it precedes approval, rather than silently rewriting the clock; that exception is valid only for a native timing interruption. Never charge an undispatched second/third slice. Usage splits at local midnight, as before; an uncertain reserved interval is assigned to the local day(s) its expected window covers.

A multi-slice pass is one history entry and one cooldown. There is no cooldown between slices. On overall completion/interruption/failure/manual end, cooldown starts at that end timestamp for the configured duration; increases extend an ongoing cooldown as before. Failed passes consume that cooldown. Unsettled real recovery and adapter failures also block eligibility. Successful recovery of a legacy exposure starts/extends cooldown from its closure receipt, preserving legacy safety.

## Crash, restart, sleep and migration

A crash/close sends no later slices: the controller has no background grant timers. Provided Cold Turkey is configured as specified, its current finite native period is the remaining external bound, at most the remainder of fifteen minutes following its countdown. The underlying block need not be turned off. No watchdog is needed to expire that period.

Restart/reload ends any unfinished pass, preserves history/usage/settings/cooldown/Strict/pending changes, and may send one safe revoke. It never grants or resumes the remaining budget. Navigation in the same runtime preserves a settled live native window, but a persisted prepared/in-flight intent with no completion receipt is interrupted conservatively rather than adopted/replayed.

A backwards clock or more than ten seconds without an authoritative runtime observation interrupts the pass. An undispatched next slice more than two seconds late beyond its one-second conservative boundary also interrupts; the two-second allowance covers normal shared-tick scheduling jitter, rather than catching up a missed period. This conservative threshold can shorten a pass after sleep, suspension or a stalled UI. Queue dispatch and receipt completion recheck confidence. There is no late catch-up, active reset, automatic duplicate grant or resurrection of remaining access.

Storage stays `jeqqi.schoolYoutube.v1`, with additive optional native fields. Existing v0.1.7 settings/history/pending changes are readable without rewriting literal names or wiping records. Unfinished old whole-block STOP passes end on recovery even if the saved runtime marker matches and use the existing safe whole-block **Start** path to restore their original target. This is the sole School whole-block command retained; no new native break is granted by migration. A simulated recovery cannot close a real old exposure.

Backups preserve policy/history/accounting without exporting Dev permission or Cold Turkey contents. Export produces ended snapshots without changing the running profile. Restore/wipe first ends current access and requires no unsettled exposure; uncertain native or legacy recovery refuses destructive replacement. Restore never reactivates an imported pass.

## Adapter, receipts and Dev safety

General Cold Turkey START/STOP behavior remains unchanged. School native actions use the same registered Tauri command, native mutex, shell-free fixed executable discovery, exact two arguments and tray prerequisite. No new permissions, dependencies or process-launch machinery are required.

Receipts distinguish GRANT_DELAY_BREAK / REVOKE_DELAY_BREAK, target, pass ID, slice, attempt ID, mode, exact native arguments, exit code and error. The nullable pending result prevents stale success from being relabelled. Real receipts say **Grant process exited 0** / **Revoke process exited 0**; mock receipts say **Grant simulated** / **Revoke simulated**. External block state remains explicitly unverified.

Dev diagnostics remain Dev-only. Browser preview and isolated Dev default to mock, with explicit existing session permission required for real control and enforced again natively. Navigation preserves permission; reload/restart resets it. Switching permission ends a current pass instead of upgrading it silently. A mock revoke cannot close real exposure. Production exposes neither Dev diagnostic fields nor the real-control checkbox. Attempt IDs are durable policy receipts, not investigation journals; no launch-context collector is included.

## Qualification and manual verification

Automated fake adapters/bridges qualify 15/30/45 slices, no overlap/renewal, persisted at-most-once attempts, delayed/stale callbacks, ambiguity and conservative quota, exact caps, one overall cooldown, eligibility changes, early/countdown revoke, crash/dispose, restart/sleep, literal active/pending names, legacy migration/backup and Dev/production separation. Native quals use fake discovery/runner functions and issue no real Cold Turkey commands.

Manual verification remains required in isolated Dev, first with mock control. After checking the literal target and manual Cold Turkey configuration, explicitly opt in for a real fifteen-minute pass. Observe countdown, actual browser access, block ON/lock preservation, early End access and native expiration. Qualify 30/45-minute sequential gaps with JEQQI alive, then restart/sleep interruption and no later grant. Exit the tray before each real command. Do not change a real block's lock automatically. The owner has approved manual verification of the latest integrated Dev build. The scenarios above remain the native external-state qualification procedure for an appropriately configured test block; this pre-commit audit sends no real Cold Turkey commands and does not claim fresh external-state observations.

## Conditional inventory

The rewritten controller has twelve explicit guards: save only changed state; record failure; skip disposed/superseded reconciliation; deduplicate recovery; stop after runtime/failure change; reject absent/pending/unusable active state; grant only a prepared/between slice beyond its prior boundary; reject a superseded grant receipt; end on failed grant; revoke after an already-ended in-flight grant; persist revoke only for native records; reject a superseded revoke receipt. Runtime identity, disposal and permission checks before public actions use assertions.

The three added pure-store guards are: validate optional native state when present; update a still-live native phase; end after the last expected native window. Existing legacy/settings/task guards remain. Restore preflight's existing no-op guard now uses native protection-pending state. No native runner if-statements are added; the action enum/flag mapping is extended. No timer, wallet or general-policy branch is added.

## Historical copy archive (superseded architecture)

The following historical Latin/replacement pairs are retained verbatim. References to unlocked blocks and Test Stop in this archive describe the old whole-block model, not current setup.

| Previous active string | English replacement |
| --- | --- |
| `Integratio non habilitata est.` | School YouTube Access is disabled. |
| `Mandatum pendet; expecta.` | Please wait while School YouTube Access updates. |
| `Clausuram alteram, solutam, nomine distincto configura. Tempus ad studium datum est, non Break.` | Create a separate, unlocked block with a unique name. School access is for studying, not Break time. |
| `Test Stop utitur passu eligibili; statim accessum finit et clausuram restituit. Usus et cooldown servantur.` | Test Stop uses an eligible pass, then immediately ends access and re-blocks YouTube. Usage and cooldown still apply. |
| `Haec ratio impetum impedit; securitas contra mutationes voluntarias non est. Exit Cold Turkey ante mandata vera; J.E.Q.Q.I. clausuras alias non mutat.` | This helps prevent impulsive access; it cannot prevent deliberate changes. Exit Cold Turkey before real commands. J.E.Q.Q.I. leaves other blocks unchanged. |

## Final development validation

- All JavaScript quals: 1,144 passed across 50 files, including 24 focused native-slice quals.
- All Rust quals: 28 passed, including three added native-action/mode/tray/provenance quals.
- Frontend typecheck, Vite build, locked Cargo check and Windows release-profile check pass.
- Metadata validation expects unchanged v0.1.7; Node metadata is unchanged 1.0.0.
- npm audit reports one high-severity source-map-js 1.2.1 advisory (GHSA-68fv-2mgg-jv7q), through the existing Vite/PostCSS development dependency chain. Production-only audit reports zero vulnerabilities. No dependency or lockfile change is included.
- Isolated debug/no-bundle Dev executable is built without signing or launch. Production installer, profile, published v0.1.7 assets and release state are untouched.
