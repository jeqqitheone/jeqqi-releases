# Unresolved startup storage quota failure

Status: confirmed in the earlier read-only diagnosis; no persistence fix is included in the Cloud transition. Do not ship the current 0.1.16 candidate as a solution to this defect.

## Cause and affected builds

The installed 0.1.15 application can remain on its initial Loading screen even though its saved records validate. In `src/frontend/index.tsx`, the startup effect calls `loadLocalTimerState()`, computes `applyWalletReset(...)`, then unconditionally calls `persistAccounting(...)` before clearing the loading flag. The promise has no rejection handler.

`persistAccounting` in `src/frontend/utils/accounting-persistence.ts` validates and merges existing records, then writes a complete productivity/timer copy into `jeqqi.accountingTransaction` before writing the canonical records. The journal and existing history must coexist in localStorage. The previously isolated Edge 158 reproduction measured 5,810,558 bytes of existing UTF-16 storage footprint and a 4,828,608-byte journal, totaling 10,639,166 bytes. `setItem` rejected the journal with `QuotaExceededError`. The remaining startup steps never ran. A React error boundary does not handle a rejected asynchronous startup promise.

Those measurements describe that reproduced profile, not a universal quota or a requirement to copy it into this repository. Original records passed schema/CRC checks. No evidence justified calling the whole profile corrupt. The current 0.1.16 source retains this startup path and the same complete-snapshot journal; a production-sized disposable replay also reproduced the problem. A smaller Dev profile loaded, which explains why ordinary Dev acceptance did not expose it.

## Proposed follow-up, not implemented

Avoid rewriting unchanged accounting state at startup, but do not stop at that optimization: normal accounting transactions can still exceed quota. Design a durable transaction mechanism that does not require another complete history copy in quota-limited localStorage. Preserve validation, crash recovery, atomicity, stable IDs, ledger idempotency and all historical bytes/information. Surface startup failure explicitly without deleting records or inventing a replacement profile.

Before changing persistence, add synthetic large-profile quals covering startup, ordinary Work transactions, journal recovery, write failures, repeated restarts, backup/restore and wallet-reset boundaries. Verify migration and rollback against a separately authorized local backup. No real records belong in fixtures, CI artifacts or Cloud tasks. Do not silently truncate history, clear storage, relax validation or migrate production while investigating.

The installed executable and original profile were not modified by the diagnosis or by this handoff. Historical local reproduction outputs remain outside source control under ignored `src-tauri/target/`; they are not portable Cloud evidence.
