# Break Wallet Auto-Reset

Default schedule: Never. Daily, Weekly, Every 2 Weeks, Monthly and Custom expire positive spendable credit except for the optional capped carryover below. Debt, timed Work/Break, tasks, rewards, streaks and Lifetime Stats are retained. Manual Clear keeps its weekend restriction.

The Timer & Session form saves explicitly. Saving chooses a future boundary and never clears immediately. Daily defaults to local midnight, Weekly to Sunday midnight, biweekly to alternate Sundays anchored to the creation week, and Monthly to the first of the month. Custom supports 1–365 calendar days, weeks or months with a local reset time. Weekly/biweekly support a weekday choice; all enabled schedules support a time choice.

`productivity.walletReset` stores version, schedule type/amount/unit/time/weekday/civil-date anchor, next civil boundary, last application timestamp, last discovered boundary and immutable expiration entries. Existing profiles without this field use Never. The accounting transaction journal writes policy progress, expiration and timer settlement together. Full backup/restore includes and validates this object.

The existing one-second accounting poll checks boundaries after idle reconciliation. Startup checks before enabling timer interaction. A missed boundary is applied once at discovery: current positive credit expires; intervening closed/sleep time is not replayed or retroactively charged. The cursor advances directly to the first future anchored occurrence. Zero/debt applications advance the cursor without a timeline or ledger entry. Restart cannot repeat an applied boundary.

Civil-calendar arithmetic handles varying month lengths and DST. A custom month anchor on the 31st clamps February then returns to the 31st in March. JavaScript local-time disambiguation moves nonexistent spring times forward by the DST gap and uses the first occurrence of a repeated fall time. Persisted civil boundaries retain local wall-clock meaning across timezone changes.

Expiration is a separate positive-credit ledger, included in wallet projection alongside native credit, manual entries and task rewards. Manual Clear/reset boundaries retain an expiration-prefix marker so cleared historical expirations cannot be deducted twice. Reward grants/reversals and expirations are distinct administrative postings in wallet analytics, never Break taken or manual corrections.

An active interval is settled/reopened through the existing session functions without ending its session or changing its task. Break rebudgeting uses the original continuous-Break state: retained credit is spent before the existing unused grace begins, while a consumed grace is preserved. No new grace episode is created. All subsequent earning works normally.

Positive expiration emits `wallet_auto_reset` with schedule, scheduled boundary, amount expired, before/after balance and actual application timestamp. Timeline displays the movement and schedule. Analytics separately reports Break credit expired. Analyze My Data mentions a material reset when at least five minutes and ten percent of recorded normal earnings expired, or at least five minutes were carried over, without moral judgments.

Dev Feature Tests contains an in-memory reset preview for +30m/0/-30m, each enabled preset and restart after missed reset. It uses no real profile writes, timer commands, or native control. Its module is excluded from production and guarded by the existing Dev capability.

## Optional carryover

New/enabled policies default to Balanced (10%, maximum 15 minutes). Off retains none; Conservative retains 5%, capped at 10 minutes; Generous retains 20%, capped at 30 minutes. Custom allows 0 to 25% and a 0 to 60-minute cap. The configured policy remains stored but unavailable when the schedule is Never. Saving only carryover settings preserves the existing civil anchor/next boundary and changes no current wallet value.

At a reliably observed boundary, `carried = min(max(balance, 0) * percent / 100, maximum)`. Only `max(balance, 0) - carried` expires. Debt/zero advance the cursor without any carryover, debt forgiveness or meaningless credit event. Retention is existing credit, never a task reward, new earned Break or Break taken; it does not consume the special daily reward cap.

The live poll can reconstruct the scheduled instant when its prior observation is within two seconds, the current run predates the boundary, and no known financial mutation occurred after it. A call exactly at the boundary is also exact. Other delayed/restart/sleep recovery follows the prior conservative discovery-time expiration model: no unverified carryover is fabricated, and all missed periods advance with one operation rather than repeated compounding. `recovery` records this decision. This deliberately does not reconstruct a closed app's boundary from subsequent unknown Work/Break activity.

Optional `walletReset.carryover` holds preset/percent/maximum. Its absence is compatible and uses Balanced for future boundaries. Existing version-1 expiration entries remain valid; their missing carried amount means zero. New entries additionally store carried, policy, recovery and exact before/expired/after provenance. One `wallet_auto_reset` Timeline event contains all quantities, policy and scheduled/actual timestamps. Backup/restore includes the fields through the existing validated productivity journal.

Analytics adds Carryover retained beside Break credit expired. Both remain administrative wallet movements, excluded from Break earned/taken and task grants. Analyze My Data includes retention in material reset findings, without praising unused credit or recommending less rest.

Dev Feature Tests adds local-only Balanced (+60m -> +6m), cap (+240m -> +15m), zero, debt, active Break (+20m -> +2m), and Off scenarios. Preview stores are cloned in memory and never written to the profile or sent to native commands.
