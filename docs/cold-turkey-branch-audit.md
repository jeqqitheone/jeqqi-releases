# Work Protection conditional-branch audit

This is the initial mock-controller checkpoint. The [current backend inventory](cold-turkey-backend-branches.md) records every explicit guard in the expanded service, native execution, recovery and packaging implementation, including the now-supported separately gated SCM invocation.

The new state policy is one mode-to-protection mapping, with Salah requiring protection. It has no weekend exception, wallet threshold, YouTube eligibility path, minimum Work duration, or alternative accounting engine.

These are the explicit `if` statements required by the implementation. Match arms and schema predicates handle value validation; they do not silently repair input.

| File | Condition | Purpose |
| --- | --- | --- |
| `controller/src/lib.rs` | Request sequence equals the stored sequence | Verify identical replay content and avoid another action. |
| same | Previous observation exists | Validate transitions against history; otherwise require safe initial enrollment. |
| same | Next mode is Break outside Salah | Reject session replacement and an extension of the same Break boundary. Existing active-mode Break transitions remain allowed. |
| same | Next mode is idle/Off Duty after an active mode | Require a genuine session-end timestamp; idle cannot replace an active end record. |
| same | Observation actually changed | Record each transition once; heartbeats do not create another transition. |
| same | Break connection lease expired and release was requested | Request blocking after loss of the native host, once. |
| same | Tick changed state | Persist a new lease-expiration transition without writing duplicate audit records. |
| same | No enrollment, uncertain outcome, already applied, or retry not due | Prevent unauthorized, duplicate, uncertain or premature command dispatch. This is one centralized dispatch gate. |
| `controller/src/pipe.rs` | Pipe has no connected client | Return to the host loop rather than block indefinitely. |
| same | Request bytes end in a newline | Finish one bounded protocol frame. |
| same | Response bytes are available | Read without an unbounded blocking call. |
| same | Response frame ends in a newline | Finish one response before acknowledging delivery. |
| same | Match guards recognize the Windows no-data condition | Wait within the existing deadline; other I/O failures terminate that request. |
| `controller/src/main.rs` | Startup result is an error | Report the sanitized failure and exit unsuccessfully. |
| same | No arguments | Display help and exit; no controller starts implicitly. |
| same | Arguments are not the explicit mock-host invocation | Refuse unsupported/live activation commands. |
| same | Root is not an absolute synthetic directory | Refuse an ordinary unmarked profile location. |
| same | Disposable root is absent | Create only the requested synthetic directory. |
| same | Existing nonempty root lacks its marker | Refuse reuse of unrelated data. |
| recovery executable | Startup result is an error | Report failure and exit unsuccessfully. |
| same | No arguments | Display mock recovery help without changing state. |
| same | Operation/argument count is invalid | Reject anything except request/completion of one incident ID. |
| same | Process is not elevated | Reject ordinary-user recovery before sending a message. |
| `src-tauri/src/work_protection.rs` | Native relay has an enrolled intent | Renew only the latest observed intent; never invent a session. |
| same | App identity is not the isolated Dev identity | Prevent production enrollment and state forwarding in this development batch. |
| same | Reported protected block differs from Settings | Reject before sending an observation to another enrollment. |
| `useWorkProtection.ts` | Poll already running | Prevent overlapping main-page polls. |
| same | Unmounted, initial state loading, disabled, or non-Dev runtime | Avoid observing incomplete state or enrolling an unauthorized runtime. |
| same | Reply has a mismatched block name | Surface an enrollment mismatch instead of accepting it. Native also checks before dispatch. |
| same | Current intent was already accepted | Leave heartbeats to the native relay; avoid redundant WebView-to-controller exchanges and hashing. Failed observations remain eligible for retry. |
| `ColdTurkeySection.tsx` | Status poll already running | Avoid overlapping status requests. |
| `scripts/build-work-protection-dev.ps1` | Wrong identity/updater-artifact configuration | Refuse a production or signed build. |
| same | Established Node runtime absent | Stop rather than silently select an unsupported runtime. |
| same | Tauri build exit code is nonzero | Stop before copying artifacts. |
| same | Mock-controller build exit code is nonzero | Stop before copying incomplete artifacts. |
| same | Copied artifact hash differs | Reject an unverifiable build output. |

The retired School data-replacement helper retains its existing early return when no access remains pending; otherwise it now throws an explicit owner-review error and sends no commands. This avoids inventing a new silent migration or altering the old exposure journal.

The rendered qualification script uses a branch to reject unexpected synthetic IPC. Its fixtures cannot reach the public network or a production profile. The cross-process qualification has one argument-mode branch to distinguish its synthetic child client from its parent harness; both paths contain mock state only and child processes explicitly use the Windows no-window flag. No qualification branch enables live enforcement.
