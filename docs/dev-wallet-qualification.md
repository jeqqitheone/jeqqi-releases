# Isolated Dev wallet qualification

The wallet testing control is opt-in build tooling. It does not change the weekend-only Clear Break Wallet action.

Build with `JEQQI_DEV_WALLET=1` and the existing `src-tauri/tauri.dev.conf.json` identity, using a separate Cargo target directory, debug compilation and `--no-bundle`. Clear the build flag afterward. A normal Vite build defines the flag as false and eliminates the wallet UI/module. Even a flagged frontend cannot obtain the control in production: it requires a native Tauri runtime and the existing native `canEnableReal` result, which is true only for `com.jeqqi.desktop.dev`. This read-only identity query does not opt into real Cold Turkey control.

## Qualification workflow

1. Launch only the fresh isolated Dev executable. Keep real Cold Turkey control OFF.
2. End any existing Dev session. Set and Restore are enabled only in Ready/Off Duty, with mock Cold Turkey control.
3. Expand **Dev Break Wallet Test State** beneath the timer. Use Set to 0, Set to 30 sec, Set to -30 sec, or enter signed whole seconds under Custom duration and choose Set.
4. Start Session and Break using the normal controls. With 30 seconds of credit and the default 60-second grace, the wallet reaches zero after approximately 30 seconds, stays at zero for 60 seconds, then begins debt. Any intervening Work earns credit normally.
5. End Session, then choose **Restore previous Dev wallet**. The previous inactive timer/wallet state and saved task/history/analytics records return. Restarting or navigating to another full document also discards the temporary qualification copy.

The **Test setup** indicator stays visible beside the Dev control's summary throughout qualification, even while collapsed. The custom value accepts signed whole seconds; invalid/empty values disable Set.

## Data boundary

The control starts a memory-only copy of the timer state, timer version, accounting journal and productivity/history records. All ordinary accounting persistence paths use that copy during qualification. Setting a balance creates neither a manual entry nor a synthetic debt event. Subsequent timer events can be inspected in the temporary Analytics/history view, but they are discarded on Restore/restart and never overwrite the saved Dev records. Manual wallet offsets are preserved and included when establishing the requested displayed balance.

Settings/onboarding preferences are not sandboxed. Do not change settings or navigate away while measuring a grace episode. This tool does not export data, access production profile files, grant Cold Turkey permission, or issue Cold Turkey commands. Any pending production/Dev School pass should be resolved before qualification; the native controller itself is unchanged.

## Control flow and coverage

The new executable `if` statements are the two early returns rejecting an absent build/native runtime or a non-isolated native identity, and the component's error rethrow so identity-query errors reach the existing error boundary. Mode, integer-duration, permission and restore preconditions use assertions and disabled controls. No timer/debt/clear-policy branches are added.

Quals cover zero/positive/negative/custom balances, existing manual offsets, denied production/non-isolated debug/browser access, inactive-only setup/restore, original-balance restoration after repeated setup, the actual App's grace/debt path, disposable accounting/history writes, reload discard, real-control disabling and unchanged weekday/weekend Clear eligibility. Toast quals cover natural text wrapping, absence of an internal scrolling container, bounded future media and unchanged ordinary dismissal. Existing task-row quals cover time above date, date-only/no-date and due-state/compact layout.

The wallet-only follow-up did not restore the deferred Goku celebration. The subsequent [current-working-tree activation audit](current-working-tree-activation-audit.md) activates its preserved GIF, WAV, component and qual from source-controlled locations. The ignored deferred archive remains a historical copy, not a runtime dependency.

## Files changed by this follow-up

Seven existing files: `vite.config.mts`, `src/frontend/index.tsx`, `src/frontend/style.css`, `src/frontend/utils/accounting-persistence.ts`, `src/frontend/utils/local-records.ts`, `src/frontend/utils/productivity.ts`, and `src/frontend/utils/state-persistence.ts`.

Seven new files: `src/frontend/components/DevWalletTest.tsx`, `src/frontend/utils/accounting-storage.ts`, `src/frontend/utils/dev-wallet.ts`, `quals/dev-wallet.qual.tsx`, `quals/dev-wallet-app.qual.tsx`, `quals/toast-overflow.qual.tsx`, and this document.

The previously implemented compact task time-above-date display and its quals were already present at the start of this follow-up. They remain unchanged. All earlier School YouTube and Break Debt Grace changes outside the seven shared existing files are retained byte-for-byte; their existing changes/comments in the shared files are retained as well.
