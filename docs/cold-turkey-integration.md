# Cold Turkey integration investigation

Investigation date: 2026-10-03.

## Implemented continuation

The user supplied manual verification after the initial investigation: Cold Turkey **4.9.0.0**, named-block `-start` and `-stop` both worked on a dedicated test block, affected only that block, and required exiting Cold Turkey's tray application first. That verification clears the initial stop condition. It was performed by the user, not by automated quals.

The optional integration is now implemented on `feature/cold-turkey-integration`. At continuation start, the only untracked file was this investigation document. Application version remains **0.1.6**; Node metadata remains **1.0.0**. The original investigation below is retained as historical evidence and is superseded where this continuation describes implemented behavior.

### User-reported manual end-to-end verification

Manual end-to-end testing passed with the harmless, unlocked block **"J.E.Q.Q.I. Test"** in isolated J.E.Q.Q.I. Dev, with explicit real-control opt-in enabled. The user performed and reported this verification; it was not an automated qual or an agent-operated Cold Turkey run. Cold Turkey was exited from its system tray as required before real CLI control.

| Manual action or condition | Verified result |
| --- | --- |
| Start Test Block | Real block turned ON |
| Stop Test Block | Real block turned OFF |
| Work | Block ON |
| Positive Break Wallet during Break | Block OFF |
| Break Wallet reaching 0 | Block turned ON automatically |
| Away | Block ON |
| Pause | Block ON |
| Off Duty with the current preference | Block OFF |
| Settings/Main navigation | Dev real-control permission survived navigation |
| Full Dev restart | Real-control permission reset to mock/default OFF |
| Named-block isolation | Only the configured J.E.Q.Q.I. Test block was targeted |

These observations supplement the automated validation below and verify real block activation/deactivation for the stated manual flow. They do not add an external-state query API or change the meaning of process receipts. Page reload reset was covered by native quals; this manual report specifically verifies a full Dev restart.

### Interface and honest status

Only `Cold Turkey Blocker.exe -start <exact name>` and `-stop <exact name>` are used. The native adapter uses direct Rust `Command` execution with two separate arguments, never a shell. It discovers the expected executable under Windows Program Files roots, without a username, arbitrary executable picker, persisted path, private configuration, or elevated invocation.

No supported usable block-list or external-state query API was established. Consequently, there is no dropdown, block-content import, inferred block existence, or confirmed external state. The UI reports desired policy, the last command's process result, and its timestamp. Exit zero means the CLI process returned successfully; it does not independently verify that a block exists, that its contents are correct, or that blocking took effect. Mock receipts have no exit code and are visibly marked simulated.

The adapter checks the normal interface/tray executable through the public Windows process snapshot API. A running tray process, unavailable executable, process-snapshot failure, spawn failure, nonzero exit, or timeout produces a structured failure. It does not terminate Cold Turkey. A 15-second timeout is an unknown outcome: the process may remain running and the user must inspect it before retrying. Only this integration's status changes; timers and accounting continue.

### Installation and setup

1. Install Cold Turkey separately. This implementation was manually verified against 4.9.0.0; other versions have not been exercised here.
2. Create your own uniquely named, unlocked, continuous website/application block. Choose its sites, apps, exceptions, and affected users in Cold Turkey. Do not use a device shutdown/logoff block, schedules, autostarts, or Cold Turkey breaks for this integration.
3. Close the Cold Turkey window and exit its system tray application. J.E.Q.Q.I. never performs that exit automatically.
4. Open Settings → Set Up Cold Turkey. The six steps cover detection, preparation, exact name entry, deliberate Start/Stop requests, behavior preferences, and finish. Check Again repeats detection. No block is created or selected automatically.
5. Enter the exact name, preserving spelling and internal spaces. Names must contain 1–120 UTF-16 code units, have no outer whitespace, begin with no hyphen, and contain no control characters, quotes, or backslashes. Invalid input is rejected, not trimmed or silently repaired. Shell-looking punctuation is a literal argument, not executable shell syntax.
6. Use Start Test Block, verify the chosen block manually, then use Stop Test Block. Successful process receipts from both requests are required to finish. While a Start remains outstanding, closing/advancing is blocked until a Stop request returns successfully. That receipt still does not substitute for the user's external verification.

Each user's block contents remain entirely in Cold Turkey. The compact Settings card occupies previously empty desktop grid cells; setup uses the existing modal overlay. Main gained no status indicator or layout redesign. All active Cold Turkey copy is English under the explicit follow-up instruction, including Back, Continue, Stop succeeded, Simulated, block-name validation, timeout diagnostics, and setup help. Historical investigation text remains unchanged. Visual inspection remains outstanding because the browser inventory was empty and the Windows computer-use helper's native pipe was unavailable. UI interactions and grid structure were exercised through quals; actual desktop no-scroll packing is not claimed as visually verified.

### Policy and reconciliation

| State | Default policy |
| --- | --- |
| Integration disabled | DISABLED |
| Work | BLOCK |
| Away | BLOCK; configurable |
| Pause Tracking / Paused | BLOCK; separately configurable |
| Break, effective wallet strictly positive | ALLOW when positive-break allowance is enabled |
| Break, wallet zero or negative | BLOCK |
| Off Duty / initial idle | ALLOW; configurable |
| Local Saturday/Sunday | ALLOW when unrestricted weekends is enabled; overrides active-session modes |

Policy and its deterministic reason come from one pure helper. Settings displays Desired: Allowed and Reason: Weekend unrestricted when the local weekend preference overrides Work. Other reasons distinguish Work, Positive Break Wallet, Break Wallet depleted, Break allowance disabled, Away, Paused, Off Duty, and Integration disabled. Reason-only changes update the receipt without sending another CLI command. Main passes its existing authoritative `currentBreakBalance`; Settings reuses the same `breakBalanceAt` and `manualWalletBalance` functions while Main is unmounted. There is no second wallet or projected earnings calculation. At positive Break → zero, desired policy changes to BLOCK and the sync layer issues one Start request; unchanged subsequent ticks do not repeat it.

The sync layer serializes requests, records the latest desired policy independently of command receipts, and deduplicates the entire configuration/policy combination. Failed requests are not retried every tick. Startup, explicit Retry, focus/pageshow/visibility events, and clock gaps over five seconds request fresh reconciliation. Configuration and local weekend-boundary changes also reconcile. Runtime receipts are not persisted or trusted after navigation/restart. The explicit Dev permission survives Main/Settings navigation within the same process, but not a page reload or app restart. Permission changes force one reconciliation even when policy remains unchanged. Repeated Start/Stop are assumed safe for the required unlocked continuous block based on the documented operations; repeated real CLI return behavior was not reverified by the agent. Quals verify repetition and deduplication using fake adapters.

During setup, automatic reconciliation is suspended in the Settings page so its own policy cannot undo manual Start/Stop requests. Closing or finishing resumes reconciliation. Changing the configured block first requests Stop on the old selected block; a failed receipt leaves the old configuration in place. Disconnect always requests one Stop on the selected block, then clears automatic configuration. If Stop fails, configuration is disabled and the failure remains visible; the UI does not claim that blocking stopped. No block is deleted and no other Cold Turkey configuration is modified.

### Dev, security, and backup

All non-production identities and all debug builds mock commands by default **inside Rust**, before executable discovery or process creation. Browser preview is always mocked. Only the isolated `com.jeqqi.desktop.dev` identity can explicitly enable real control; production and unknown identities cannot enable this temporary permission. No environment variable enables it.

The checkbox **Allow real Cold Turkey control for this Dev session** controls Tauri-managed application memory through `cold_turkey_dev_control`. Main and Settings are separate documents, so frontend module/component state cannot preserve this permission across navigation. The native state survives Main/Settings page transitions and setup reconfiguration. Frontend revision checks prevent older configuration/permission reads from overwriting a subsequent setup save or explicit permission change. A load-start event for the currently loaded URL clears permission before the reloaded frontend can reconcile; a new app process defaults false. Same-URL navigation is conservatively treated as a reload. Permission is never written to preferences, storage, or backup. Restoring configuration cannot restore permission.

Settings reads this shared state and shows **Dev mode: Cold Turkey commands are simulated.** or an amber warning **Dev mode: REAL Cold Turkey control is enabled for this session.** The same checkbox and status are available on the compact card and in setup. Mock process receipts include **Simulated**; real receipts omit it. A successful process receipt still does not independently confirm external blocking.

Main automatic reconciliation uses the same native gate for Work, Break, wallet zero crossing, Away, Paused, Off Duty, startup, and resume. Each request reads the current native permission after acquiring the command mutex, including queued requests. The frontend supplies no per-request bypass flag. Production named-block behavior is unchanged. Multiple independent J.E.Q.Q.I. processes controlling the same block are unsupported; native commands are serialized within one app process, not across applications. Automated quals use fake runners/invocations even when exercising permission; no real Cold Turkey mutation was performed by the agent.

The Tauri surface consists of `cold_turkey_info`, `cold_turkey_request`, and `cold_turkey_dev_control`, restricted to the existing local main-window capability. Request arguments contain only an enum Start/Stop and validated block name; the frontend supplies no executable path or arbitrary command. Process output is discarded to avoid copying unrelated/private data; only exit status and structured failure codes return. The application does not inspect Cold Turkey databases, registry configuration, extension internals, or private IPC.

The existing `jeqqi.preferences` map stores one `cold_turkey` JSON value: enabled, blockName, allowPositiveBreak, blockAway, blockPause, allowOffDuty, unrestrictedWeekends. Defaults are OFF for existing and new users. Backup/restore uses the existing preferences envelope and validates the exact schema before writes. It exports no sites, apps, exceptions, schedules, derived external truth, or other blocks. Restored configuration reconciles on next normal startup/use.

Other independently active Cold Turkey blocks may still restrict access. ALLOW refers only to stopping the selected block, not guaranteed unrestricted computer access. Renaming/deleting/locking the block, changing its contents or competing schedules, launching the tray interface, and missing extensions require manual attention; the unavailable query API prevents automatic detection of all such conditions.

### Changed files and continuation validation

Frontend implementation:

- `src/frontend/utils/cold-turkey-policy.ts`
- `src/frontend/utils/cold-turkey-sync.ts`
- `src/frontend/utils/cold-turkey-adapter.ts`
- `src/frontend/hooks/useColdTurkey.ts`
- `src/frontend/components/ColdTurkeySection.tsx`
- `src/frontend/components/WorkspaceOverlay.tsx` (optional disabled Close button; existing dialogs retain their behavior)
- `src/frontend/index.tsx`
- `src/frontend/settings.tsx`
- `src/frontend/style.css`
- `src/frontend/utils/data-backup.ts`

Native implementation and permissions:

- `src-tauri/src/cold_turkey.rs`
- `src-tauri/src/lib.rs`
- `src-tauri/build.rs`
- `src-tauri/Cargo.toml` (Windows process-snapshot features only; Cargo.lock is unchanged)
- `src-tauri/capabilities/default.json`
- `src-tauri/permissions/autogenerated/cold_turkey_info.toml`
- `src-tauri/permissions/autogenerated/cold_turkey_request.toml`
- `src-tauri/permissions/autogenerated/cold_turkey_dev_control.toml`

Quals and documentation:

- `quals/cold-turkey.qual.ts`
- `quals/cold-turkey-ui.qual.tsx`
- `quals/cold-turkey-clarity.qual.ts`
- `quals/cold-turkey-main.qual.tsx`
- `quals/personal-ui.qual.tsx`
- `quals/ui-polish.qual.tsx`
- `quals/updater-release.qual.ts` (permission expectation only; updater behavior unchanged)
- `docs/cold-turkey-integration.md`

Full JavaScript quals after the Dev-scope/clarity follow-up: **806 passed across 36 files** (18 added this follow-up). Rust quals: **21 passed** (3 added this follow-up). Frontend typecheck, Vite build, `cargo check --locked`, isolated Dev debug/no-bundle compile, and release/version validation all passed. npm audit found **0 vulnerabilities**. Git whitespace checks cover tracked changes and each new file. The Dev compile clears signing variables, selects the Dev identity, and writes only to `src-tauri/target/ui-polish-dev`. No production release build/install, version change, private-key access, commit, push, or publication was performed. Automated validation did not start or stop the installed Cold Turkey application. Actual Main and Settings components were exercised with a fake native bridge: explicit Settings permission survives remount/navigation, Main Work requests Start, positive Break requests Stop, wallet zero requests Start once, and no permission keeps Main simulated. Native quals exercise page navigation/reload/restart and production rejection directly; the agent did not exercise external block activation or actual page-load callbacks in a running native UI. Subsequent user-reported manual end-to-end results are recorded above.

### Exact files changed by the Dev-scope/clarity follow-up

These 17 files were changed during this follow-up; the other pre-existing uncommitted integration changes were preserved:

- `src-tauri/src/cold_turkey.rs`
- `src-tauri/src/lib.rs`
- `src-tauri/build.rs`
- `src-tauri/capabilities/default.json`
- `src-tauri/permissions/autogenerated/cold_turkey_dev_control.toml` (generated)
- `src/frontend/utils/cold-turkey-policy.ts`
- `src/frontend/utils/cold-turkey-sync.ts`
- `src/frontend/utils/cold-turkey-adapter.ts`
- `src/frontend/hooks/useColdTurkey.ts`
- `src/frontend/components/ColdTurkeySection.tsx`
- `src/frontend/style.css`
- `quals/cold-turkey.qual.ts`
- `quals/cold-turkey-ui.qual.tsx`
- `quals/cold-turkey-clarity.qual.ts`
- `quals/cold-turkey-main.qual.tsx`
- `quals/updater-release.qual.ts` (narrow permission expectation only)
- `docs/cold-turkey-integration.md`

## Initial outcome (superseded)

Implementation stopped at the supported-interface verification boundary. Cold Turkey has an official named-block CLI; this report does **not** conclude that per-block automation is impossible. However, a safe, verifiable connection was not established on this machine. No integration code, Settings card, wizard, preferences, native commands, permissions, or policy engine was added.

The distinction matters: documented command submission is not confirmation of external blocking. J.E.Q.Q.I. must distinguish requested state from confirmed state. It cannot infer that a selected block exists, is eligible for reversible control, or is active from a launcher exit code alone.

## Detected installation

| Item | Observation |
| --- | --- |
| Initial Git branch | `feature/cold-turkey-integration` |
| Initial Git status | Clean |
| Installed executable | `C:\Program Files\Cold Turkey\Cold Turkey Blocker.exe` |
| File / product version | `4.9.0.0` / `4.9.0.0` |
| J.E.Q.Q.I. application version | `0.1.6`, unchanged |
| Node package version | `1.0.0`, unchanged |

The path above records this machine's installation, not a path embedded in application code. No block names or block contents were obtained or saved. No private Cold Turkey configuration was inspected.

## Supported interfaces and evidence

The [official user guide](https://getcoldturkey.com/support/user-guide/) documents the following named-block commands:

| Interface | Supported capability | Integration constraint |
| --- | --- | --- |
| `-start "Block Name"` | Start a named unlocked block | Does not establish effective blocking or eligibility by itself |
| `-stop "Block Name"` | Stop a named unlocked block | Locked blocks cannot be treated as reversible |
| `-toggle "Block Name"` | Toggle a named block | Unsuitable for deterministic reconciliation |
| Content-editing and locking arguments | Change content or apply locks | Outside this integration's scope; never invoked |

That guide requires closing the Windows interface and exiting the tray process before CLI use. It describes schedules, locks, and independent block exceptions, but supplies no machine-readable confirmation contract.

The [official release notes](https://getcoldturkey.com/news/) announce `-list-blocks`, `-add-block`, and `-status` in version 4.9(0). They also mention `-start "Block Name" -as-is` in 4.6. The pages inspected did not specify the newer commands' complete arguments, output schema, status meanings, or error contract. Their existence is supported; their safe use must not be guessed. Block creation and `-as-is` were not attempted.

The [official features page](https://getcoldturkey.com/features/) explicitly presents CLI automation through third-party applications. Searches of official support material did not locate a documented local HTTP API or another public scripting interface. This is a search result, not proof that no other interface exists.

Installation-directory filenames and executable version metadata were inspected. No standalone local guide was found among the root documentation-file types checked. Runtime libraries, native messaging hosts, service helpers, and database libraries were not treated as public APIs or reverse-engineered.

## Read-only probe results and limits

The executable was invoked with separate arguments, without a user-supplied shell command:

| Probe | Observed result |
| --- | --- |
| `-help` under the sandbox | Startup failed with an event-handle access denial |
| `-help` outside the sandbox | Launcher exited 0; captured stdout and stderr were empty |
| `-list-blocks` outside the sandbox | Launcher exited 0; captured stdout and stderr were empty |
| `-status` outside the sandbox | Launcher exited 0; captured stdout and stderr were empty |
| Console-attached listing/status retry | No block listing or status output observed |

The newer flags are announced officially, but the no-additional-argument probe syntax was not independently confirmed. Empty output is **not** evidence that there are no blocks, that any block is inactive, or that the CLI is unsupported.

A Cold Turkey interface/tray process was subsequently observed with a start time preceding this investigation. It was not terminated. The guide's exit prerequisite was therefore unresolved, and these probes are insufficient to characterize normal CLI output. A request to manually exit the interface and tray process was made; no answer had been received when this report was prepared. No programmatic exit, private IPC, UI automation, block mutation, or service repair was attempted.

## Safety boundary and realistic next steps

Named unlocked-block control is documented. Safe automated control with the required independent confirmation remains **unverified**, including selection, identity, reversible eligibility, and operation while the Cold Turkey interface is running. The stop decision is precautionary at that verification boundary, not a claim that the vendor lacks named-block control.

The safest continuation is:

1. Manually close Cold Turkey's interface and exit its tray process as the vendor directs. Retry only documented read-only queries.
2. Obtain vendor documentation for Windows 4.9 listing/status syntax, output, exit codes, duplicate or renamed block names, and behavior when the interface is already running. Ask whether status can identify a selected block without exposing its contents or unrelated configuration. No message was sent to the vendor.
3. Establish supported eligibility and confirmation before adding application code. Never substitute successful process launch for confirmed blocking.
4. Have each user create their own dedicated, uniquely named, unlocked website/application block in Cold Turkey. Keep it continuous, without Cold Turkey breaks, schedules, autostarts, or device shutdown/logoff behavior competing with J.E.Q.Q.I. Do not copy another user's block.
5. Only after the interface is verified, implement and qualify the optional integration with Dev mock behavior by default. Any real mutation requires deliberate setup of the selected dedicated block and explicit Dev opt-in.

If supported confirmation or isolation cannot be established, retain this documentation-only outcome. Reading proprietary databases, registry configuration, extension internals, decompiling the application, using private messaging/service protocols, or simulating clicks would exceed the authorized supported-interface approach.

Other independently active Cold Turkey blocks may still restrict access even when the selected block is stopped. An eventual ALLOW state must describe the selected block's state rather than promise unrestricted computer access.

## J.E.Q.Q.I. architecture inspected

| Area | Existing boundary relevant to a future integration |
| --- | --- |
| Settings | Seven-card workspace in `src/frontend/settings.tsx`; explicit desktop grid areas in `src/frontend/style.css`. A compact card and separate wizard would need layout verification. No layout changed. |
| Persistence | `settings-api.ts` reads/writes string preferences under `jeqqi.preferences`. No Cold Turkey preference was added. |
| Backup | `data-backup.ts` includes `jeqqi.preferences`. A future integration may save only its own preferences and selected name/identifier, never block contents or authoritative external state. Existing backups are unchanged. |
| Session modes | `idle`, `working`, `breaking`, `paused` (Away), `tracking_paused` (Pause Tracking), and `off_duty`. Existing semantics are unchanged. |
| Effective wallet | `currentBreakBalance` in `src/frontend/index.tsx` applies `manualWalletBalance` to `breakBalanceAt(state, clock)`. A future policy must consume that value, without another wallet or projected earnings. |
| Native commands | Explicit Rust command registration, build manifest, and narrow Tauri permissions. No shell plugin or Cold Turkey command was added. |
| Dev isolation | Separate Dev identifier, binary, port, and artifact directory; updater artifacts disabled. No real Cold Turkey adapter or opt-in was added. |

## Deferred product behavior

The following are requirements for a future implementation, not behavior shipped by this investigation:

| Requirement | Required future behavior |
| --- | --- |
| Setup | Default OFF; detect, select an existing user-owned dedicated block, deliberately test that block, configure behavior, finish. Creation only if a safe supported contract is verified. |
| Disabled | DISABLED; no automatic external commands. Disconnect semantics must be explicitly qualified. |
| Work | BLOCK |
| Away | BLOCK by default; configurable |
| Pause Tracking / Paused | BLOCK by default; an active Session must not acquire a leisure bypass |
| Break | ALLOW only when the authoritative effective wallet is strictly positive and the preference permits; BLOCK at zero or debt |
| Zero crossing | Change desired state automatically when the effective wallet reaches zero, without altering accounting |
| Off Duty | ALLOW by default; configurable |
| Weekends | Local Saturday/Sunday ALLOW when enabled, with Friday/Saturday and Sunday/Monday midnight reconciliation |
| Sync | Separate pure policy, adapter, reconciliation, and UI; track desired state, verified external state, and last sync result |
| Reconciliation | Startup, reload, resume, selected-block/configuration changes, mode/policy changes, and local weekend boundaries; avoid a command every timer tick |
| Failure | Timer/accounting continue; show concise attention/unavailable status without repeated toasts or false confirmation |
| Isolation | Target only the selected dedicated block; never globally disable Cold Turkey or change unrelated blocks |
| Security | Exact discovered executable, validated separate arguments, no arbitrary commands, bounded process capture, narrow permissions, no unnecessary elevation |
| Sharing | Each user installs/configures Cold Turkey and supplies their own contents; no personal machine or block data shipped |

No new user-facing copy, production conditions, or if-statements were added. No personal configuration, signing key, updater setting, timer behavior, session/task logic, or production/Dev identity was changed.

## Validation

Baseline checks were run despite the documentation-only outcome:

| Check | Result |
| --- | --- |
| JavaScript quals | 738 passed across 32 files; no new quals |
| Rust quals, `cargo test --locked` | 11 passed; no new quals |
| Frontend typecheck | Passed |
| Vite build | Passed |
| `cargo check --locked` | Passed |
| Isolated Dev compile | Passed: `cargo tauri build --debug --no-bundle --config src-tauri/tauri.dev.conf.json -- --locked`, with a workspace-local isolated target directory and signing environment cleared |
| Release/version validation invoked by Dev compile | Passed, application version `0.1.6` |
| `npm audit` | 0 vulnerabilities; initial sandbox network attempt failed, authorized network retry succeeded |

The compiled executable is `src-tauri/target/ui-polish-dev/debug/jeqqi-dev.exe`. It was not launched or installed. No production executable release or installer was built. No version bump, commit, push, publication, or signing-key access occurred. Only this investigation document was intentionally changed; whitespace and final Git status are checked separately before delivery.
