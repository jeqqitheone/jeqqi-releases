# Timer regression quals

Run `npm run quals` (or `npm test`). On Windows with PowerShell script execution disabled, use `npm.cmd run quals`.
Use `npm run quals -- --reporter=verbose` to see every case.

These quals assert the intended core behavior. Known failures remain ordinary failing assertions;
they are neither skipped nor marked as expected failures. A nonzero exit is currently intentional.
No application source was changed to introduce this suite.

## State and calculations

The application names Work `working`, Break `breaking`, Away `paused`, and Off Duty `off_duty`.
Idle is the initial state. Returning from Away or Off Duty starts Work with a fresh start timestamp,
preserving the committed balance, work/break totals, ratio, and session identity.

`savedBreakMinutes` is the balance at the last transition. At timestamp `now`, the live balance is:

| Mode | Live balance |
| --- | --- |
| Work | `savedBreakMinutes + (now - workStartTime) / 60000 * breakFraction` |
| Break | `savedBreakMinutes - (now - breakStartTime) / 60000` |
| Away / Off Duty | `savedBreakMinutes` |

Work and Break durations are committed when leaving their respective modes. Negative balance is
ordinary debt: Work adds earned break to it without withholding task focus. Task focus is tracked
separately by `openTaskStartedAt` and committed focus segments. Only Work opens a focus segment.
Away and Off Duty close it and exclude their elapsed time.

The existing `docs/timer-state-and-intents.md` describes an older timer with capped Break accounting;
it does not describe the current negative-balance behavior. These quals follow the requested behavior
and the current timer implementation rather than that older reference.

## Coverage and observed results

The initial run against unchanged application source produced **32 passes and 4 failures**:

| Coverage | Result |
| --- | --- |
| Work earns at all five selectable ratios (1/2 through 1/6) | Pass |
| Work repays debt partially, exactly, and beyond zero | Pass |
| Break spends positive balance, reaches zero, creates debt, and increases existing debt | Pass |
| Work advances task focus while repaying debt; Break does not advance focus | Pass |
| Away commits preceding Work, then earns/spends nothing and advances no focus | Pass |
| Work → Off Duty commits elapsed Work and closes task focus | Pass |
| Off Duty preserves positive balance/debt and totals; returning excludes inactive time | Pass |
| Away → Off Duty preserves committed state | Pass |
| Local reconstruction preserves timestamps and accounts for elapsed Work/Break once | Pass |
| Away / Off Duty reconstruction preserves balance/debt and excludes inactive time | Pass |
| Break → Off Duty commits elapsed Break | **Fail: three action cases and one component case** |

All four failures identify the same omission in `startOffDuty` in
`src/frontend/utils/timer-actions.ts`: only Work has an elapsed-time commit. Break loses its start
timestamp while its stored balance and `totalBreakTime` remain unchanged.

Examples from the failing action quals:

| Starting balance | Elapsed Break | Expected balance | Actual balance | Expected total Break (starting at 2) | Actual total Break |
| --- | --- | --- | --- | --- | --- |
| 10 | 4 minutes | 6 | 10 | 6 | 2 |
| 10 | 13 minutes | -3 | 10 | 15 | 2 |
| -3 | 4 minutes | -7 | -3 | 6 | 2 |

The component qual exercises 9 minutes of Work followed by 5 minutes of Break. Its live balance is
-2 before Off Duty; the transition stores 3 instead and leaves total Break at 0 instead of 5.
The application behavior is intentionally unrepaired.

## Determinism and scope

Vitest controls `Date` and timers. Quals jump explicit timestamps and run at most one display tick
per observation, without waiting or replaying the whole elapsed duration. Storage uses a fresh
in-memory `Storage` implementation for each qual; reconstruction exercises the real timer and
productivity save/load functions and remounts `TimerContainer`.

Action quals execute the real transition functions. Component quals execute the real
`TimerContainer`, including its live calculations and focus-boundary emissions. A small harness
connects those emissions to the real `beginFocus`/`commitFocus` functions, as the App does.
The harness does not exercise the complete App initialization effects or browser refresh UI.

Presentation children, event logging, notification delivery, history API calls, and TagTime
scheduling are stubbed. Unexpected network access throws. UI, analytics, APIs, Intent, Beeminder,
Toggl, migration behavior, and debounced persistence timing are outside this suite.

An additional TypeScript check of the qual entry points reported `TS2322` in existing
`src/frontend/utils/event-log.ts:21`: with Node declarations present, `setTimeout` returns `Timeout`,
but `flushTimer` is declared `number | null`. The runtime qual suite executes despite this
browser/Node typing mismatch. No application typing repair was made.
