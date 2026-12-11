# Gate 2 controlled unlocked Cold Turkey qualification

November 7, 2026. **Gate 2 only is owner-approved. Manual setup is pending; zero live Cold Turkey commands have been dispatched.** Gates 3-6, passwords, protected services and production integration remain unauthorized.

## Reviewed scope

The approved plan remains unchanged at SHA-256 `740B33D65BEBEF539007CE046867C20753478A1675BA2A7B8DA6ABA37A4DFE42`. Its `PREPARED_ONLY_NOT_AUTHORIZED` field is the frozen preparation-time status, retained to preserve the reviewed bytes. The owner's subsequent explicit Gate 2 approval supplies current authorization; it does not expand the eight vectors or permit protected activation.

The [real-world assessment](cold-turkey-real-world-readiness.md), [plan](cold-turkey-disposable-unlocked-plan.json) and [ACL requalification](cold-turkey-acl-requalification.md) were reviewed. Four distinct new blocks, one Start and Stop each, remain the entire live command scope. No failure injection, duplicate vendor command, additional Stop, controller password probe or service operation is included.

| Exact new name | Only website rule | Current result |
| --- | --- | --- |
| JEQQI Qualification Probe 20261106 | `example.org/jeqqi-probe-readiness` | Start/Stop not run; creation unconfirmed. |
| JEQQI Qualification General 20261106 | `example.com/jeqqi-general-readiness` | Start/Stop not run; creation unconfirmed. |
| JEQQI Qualification YouTube 20261106 | `example.org/jeqqi-youtube-readiness` | Start/Stop not run; creation unconfirmed. |
| JEQQI Qualification Recreation 20261106 | `example.com/jeqqi-recreation-readiness` | Start/Stop not run; creation unconfirmed. |

## Read-only preflight

- Exact vendor hash still matches `5BC434B593D219D3686A403296D02E3D163234504900CE94FA04A6B2E982D509`; installed version is 4.9.0.0 and Authenticode is valid.
- Final ACL/tree/image helper returns `accepted: true`, `error: null`, `interface_open: false`, `vendor_executed: false`, `credentials_read: false`, `permissions_modified: false`. This is a sampled state; the process check will repeat immediately before each command.
- Production v0.1.15 remains PID 47708, executable SHA-256 `A7D54EFBC1BF3F8343E52932D928E407F7B4FA7C1ABD1076FF713A113CA5FF59`. It was not closed, controlled or used as a test client. No production profile was opened.
- Execution identity is `JEQQI\jeqqi`, session 1. No JEQQI controller service is installed.
- Existing Session 0 process inspection is still denied. Gate 2 does not qualify the virtual service identity or profile.

Evidence: `src-tauri/target/gate2-preflight.json` and `gate2-vendor-preflight.json`.

## Necessary manual setup

The [supported vendor CLI](https://getcoldturkey.com/support/user-guide/#part-commands) has no documented create/list/status/content query. Computer Use and foreground control are prohibited. Only the owner can verify and create these exact new blocks through the normal interface.

At a safe time:

1. Record existing block names, settings and states locally using the normal UI, for later comparison. Do not send private configuration or credentials. Confirm that current global policies will not close important applications or introduce unrelated effects; stop rather than change those policies.
2. Confirm each exact proposed name is unused. If a name exists, stop; do not overwrite or repurpose it or silently choose a different name.
3. Create only the four rows above. Each must be OFF, unlocked, password-free, continuous with no schedule, allowance, automatic lock or applications. Add only its precise website path, with no broad host wildcard or unrelated targets. Confirm the ordinary OFF toggle/manual Stop is available for recovery.
4. In an existing supported browser with its vendor extension working, visit each corresponding `https://` URL while all four are OFF. Record a usable normal response; an ordinary 404 is acceptable, but a Cold Turkey page or network failure is not a baseline.
5. Save edits, voluntarily close the interface and exit the vendor tray, leaving background helpers/services and J.E.Q.Q.I. alone. This follows the vendor's Windows CLI instructions. Do not discard unsaved changes or interrupt Work to hurry setup.
6. Confirm all four exact setups, usable baselines, manual recovery, preserved existing configuration and voluntary closure. The setup request is pending; no attestation file has been created on the owner's behalf.

Actual enforcement observations also require the normal supported browser. A raw HTTP response, headless profile without a verified extension, or command exit zero will not be substituted for observing the vendor's real block indication. No current browser is automated or modified.

## Prepared execution safeguards

New execution tooling is separate from application/controller source:

- `scripts/cold-turkey-gate2.ts`: exact plan-byte validation, exclusive flushed attempt markers, ordered external-observation gates and a hidden no-shell child process primitive.
- `scripts/run-cold-turkey-gate2.mts`: fixed plan/run paths, owner setup checks, pinned read-only helper, fresh vendor hash/ACL/process checks and single-operation dispatch only.
- `quals/cold-turkey-gate2.qual.ts`: nine synthetic quals covering exact bytes, setup prerequisites, sequence, duplicate prevention, observations, errors and timeout behavior.

The single prepared ledger directory is `src-tauri/target/cold-turkey-gate2-approved-20261107`. Preparing again cannot create a second run there. It currently contains only `run.json`, not an owner setup confirmation, attempt, receipt or observation. The helper is pinned to `4844E759B020AF6004BBD21819D1FF6DB5ABE779358858EE629F74705A26ED0D` for this run.

Dispatch always requires the recorded owner setup, exact approved bytes, expected vendor hash, successful ACL inspection and a closed management interface. It then atomically creates and flushes the unique operation intent **before** spawning. An existing or interrupted intent cannot be replayed. The runner has no automatic multi-command mode, configurable target/executable, password path or service capability.

Each real child has only the two approved arguments, uses no shell, hides its own window, and has ignored standard input/output/error. Raw vendor output is neither collected nor logged. A monotonic clock records elapsed time. The 15-second timeout marks an unknown result without killing or retrying the process. Any nonzero, spawn failure, missing receipt, malformed ledger or unknown outcome stops progression.

A zero exit remains `exit_zero_unverified`. Before the next operation, the owner must report the target's actual vendor block/release indication and unchanged other sentinels. Observations are explicitly labeled `owner_report`; they are not presented as independently measured browser evidence. An unexpected effect stops the test. No duplicate command will be sent merely to demonstrate idempotency; that property is qualified synthetically.

The local ledger is a development safety mechanism, not a privileged tamper-resistant controller. Deliberate deletion/editing by an account with workspace access is outside its guarantee. No real controller journal, password or production record is used. Live protected-controller reconciliation and two-account service behavior remain later gates; here only the approved command intent, process receipt and observed vendor state can be reconciled.

No new `if` statement was added. Assertions enforce required states; explicit choices classify Start versus Stop observations, process exit versus error versus timeout, and the selected single CLI action. No fallback repairs an input or retries a failed transition.

## Qualifications and remaining work

- Nine new runner quals passed, plus the existing service-packaging qual: **10 passed across two files**. They invoke only hidden synthetic Node children and mock packaging, never Cold Turkey or SCM.
- Strict TypeScript checking passed for both new scripts and their qualification file. The mandatory language gate passed: 938 files scanned, 280 changed-file coverage, zero violations.
- The timeout qual proves the synthetic child continues and writes its completion marker after the runner reports unknown. Nonzero exit and missing executable handling are also qualified synthetically.
- The initial timeout qual used the repository-wide fake clock and therefore did not measure a native deadline; it was corrected to use real timers and passed. No live test ran during that failure.
- No application, controller, recovery or installed executable was rebuilt or launched for these new wrappers. Only the existing read-only helper was rebuilt to expose its already-implemented management-process inspection result. Existing artifact/source records remain historical build snapshots.

Live blocking, live stopping, external recovery, unrelated-block preservation after commands and actual vendor failure outcomes are **not yet verified**. No test blocks were created by automation; any owner-created blocks must remain OFF pending the first dispatch. No cleanup command has run.

Hidden process startup is requested, but the wrapper cannot guarantee that vendor code will never open its own interface. An unexpected management window or tray behavior is a stop condition for owner inspection, never permission for automation to close it or discard edits. Perform these manual stages only at an owner-chosen safe time.

After setup confirmation: execute probe Start, observe, probe Stop, observe, then the other three pairs in reviewed order. On success, all four must be externally confirmed released and OFF/unlocked. The owner then compares existing configuration and may safely remove only those four new disabled/unlocked blocks. Do not restore a vendor database, change global settings or remove any existing block. If an outcome is unknown, stop and inspect manually; do not continue or replay.

**Gate 3 readiness is not established.** Native service/Session 0 identity, protected staging, logging/password exposure, independent recovery and real protected controller behavior remain outstanding. No further gate is authorized.
