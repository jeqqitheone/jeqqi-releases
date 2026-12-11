# Salah-aware scheduling and visual prayer markers

November 7, 2026. This extends the existing uncommitted Adaptive Schedule and Smart Reflow implementation. Installed production v0.1.15 and its records remain untouched. Cold Turkey Gate 2 is deferred; no approved live block operation was executed.

## Main-task checklist

- [x] Audit the existing planner, Salah integration, relative dependencies, sleep, persistence and visual calendar before changing source.
- [x] Add independently configurable protected prayer-performance windows and optional buffers.
- [x] Reuse the existing candidate/gap planner and Smart Reflow confirmation flow.
- [x] Add actual-time Day/Week prayer markers and optional protected-window shading.
- [x] Preserve actual Isha entry, optional delayed enforcement and separate performance reservations.
- [x] Qualify seasonal/DST behavior, dependent activities, fixed conflicts, sleep and backup restoration with synthetic data.
- [x] Verify actual headless dragging, hitboxes, preview, Cancel, Escape, Apply, persistence and internal scrolling.
- [x] Run full JavaScript and application Rust quals, typecheck and production bundle/exclusion checks.
- [x] Build and hash the final isolated Dev executable without launching it; final evidence is appended below.

## Existing features and confirmed gaps

The pre-change [audit](salah-aware-schedule-audit.md) lists each feature's status, consuming function and limitation. The five prayer constraints, flexible placement, dependency chains, fixed-conflict handling, recurring edits, daily/seasonal calculation, elapsed DST axes, Tahajjud and split-sleep planner were already implemented. They were reused.

The missing pieces were separate planning durations/buffers, dedicated Friday commitments, prayer-specific conflict explanations, visual markers and a prayer-policy preview. Previously, reservations and post-Fajr sleep depended directly on the enforced minimum. `visualActivities` correctly excluded prayer entries from editable blocks, but there was no separate informational prayer layer.

## Protected scheduling windows

Open **View Schedule → Salah planning**. Each of the five prayers has:

- Personal prayer time reserved: initially **15 minutes**, independently editable from 1 to 240 minutes.
- Optional preparation, outbound/return travel, and congregation time before/after: initially zero, independently configurable up to 180 minutes each.
- A protected interval beginning before the selected performance start by preparation + outbound travel + congregation wait; it ends after personal duration + congregation time after + return travel.

These are personal scheduling preferences, not religious duration requirements or measured prayer completion. Religious entry times come only from the existing `prayerDay` infrastructure, using the current location, IANA time zone, calculation method, madhhab and adjustments. No prayer calculation was changed and no recurring fixed prayer clock is stored.

Mandatory enforcement remains independent. Its configured minimum is protected even if the personal reservation is shorter or Salah-aware planning is disabled. When the performance reservation and enforced pause start together, the reservation covers both without duplicate blocks. A delayed enforcement interval remains protected separately when performance is planned at actual entry.

Friday Jumu'ah is optional and OFF initially. It can follow calculated Dhuhr with a configurable offset, or use the venue's explicitly selected local AM/PM clock time. Personal duration, preparation and travel are separate. The initial 45-minute congregation template is editable and does not change Dhuhr or its enforcement. Nonexistent or repeated local congregation times produce a review conflict instead of silent clock correction.

The optional `preferences.salah` field preserves schema version 1. Missing legacy fields receive documented in-memory planning defaults; existing stored bytes are not normalized on load. Explicit null, malformed values, unknown properties or invalid bounds fail validation. The established full backup/restore path validates and retains these preferences and interval metadata; it was qualified with synthetic productivity and timer records.

## Activity placement and confirmation

`planSchedule` still owns placement. Prayer reservations enter its existing occupied-interval model; preparation/travel on ordinary activities remains included. Flexible meals, Gym, Free Period and custom activities use the same gap candidates, priorities, duration bounds and parent/child groups. Fixed appointments and pinned active/completed events remain fixed. Existing past event bytes are retained.

Sleep and wind-down use the same free-gap model. The existing 30-minute pre-Fajr Tahajjud preference remains unchanged. Post-Fajr sleep begins after the actual protected Fajr reservation plus the pre-existing ten-minute planning gap. Target sleep is never silently lowered: unavailable opportunity, late commitments and incompatible religious routines produce explicit review conflicts. Scheduled opportunity remains distinct from measured sleep.

Prayer conflicts now identify the prayer, reserved interval, original activity time and a feasible proposed time when available. Fixed conflicts block unsafe application. Alternatives include an earlier gap, a wider personal activity window or a different anchor; no prayer time or fixed appointment is automatically changed. The existing deterministic planner does not promise a global optimum or a solution to every tightly constrained schedule.

Prayer-setting changes reuse `planSchedule`, the shared before/after comparison and `ScheduleReview`. Proposed positions appear in the actual calendar, with dashed originals and outlined proposed activities. Internal prayer constraint metadata is not counted as new editable personal activities. Cancel/Escape preserve the original bytes. Apply recalculates and checks the saved preference fingerprint before writing, rejecting stale proposals. Merely hiding markers changes no scheduling policy or event placement.

The existing **366-day review bound** is preserved. One new explicit `if` rejects a longer requested review with an English range-limit message, without truncating or saving anything. Select a nearer date to configure global prayer preferences. Recurring dates continue to be recalculated as their normal planning horizon is generated.

## Visual design and synchronization

Day and Week views show thin actual-time lines for the five-prayer cycle, labeled with the prayer name and AM/PM time. The ordinary desktop fixtures have five markers per day and 35 per week. At exceptional civil-midnight crossings, the number of instants inside one calendar date follows the authoritative timestamps. They remain separate from the five-prayer header, Adhan, notifications and enforcement. Month activity rendering is unchanged.

Markers use theme variables, compact labels and no interactive hitboxes. Optional translucent bands sit behind editable activities. Labels align to the right edge to keep activity names and drag handles readable; marker/band pointer events are disabled. A separate dotted **Planned Isha pause** indicator appears only when delayed enforcement is actually configured and enabled; it is not labeled as Isha entry. Users may hide it independently.

**Show Salah times** defaults ON. **Show protected prayer windows** defaults OFF. Their saved values are independent of enforcement, audio, notifications and the dashboard's header visibility. Hiding lines does not remove constraints; showing bands does not enable locks.

Geometry uses the existing elapsed-time `dayTimeline`, including 23-hour and 25-hour DST days. Each displayed date recalculates its own canonical prayers. Adjacent prayer dates supply actual instants falling inside the selected civil day, including an Isha entry after midnight. Lines and shaded bands remain within that day. Close text labels are separated within the track; their entry lines keep exact timestamps. Date navigation, daily/seasonal variation and current location/method/madhhab/adjustments feed the same authoritative calculations. The existing workspace refresh/storage handling reloads current settings; no stale recurring prayer events serve as visual markers.

## Qualification evidence

All browser interaction below used isolated headless Edge contexts, fake local records, mocked Tauri operations, muted audio and external-network blocking. No Computer Use, mouse/keyboard control of the owner's desktop, real Adhan, Salah lock, vendor command, service, cloud upload or production profile was used. Headless Windows-hosted Edge is **not native Tauri/WebView acceptance**.

| Check | Result |
| --- | --- |
| Full JavaScript suite | **2,619 passed / 183 files**, including 23 new Salah domain quals, wallet/accounting, restart/history, persistence, integrations and production exclusions. |
| Application Rust | **68 passed**, locked/offline, including synthetic credential fixtures. No application Rust source changed in this batch. |
| Typecheck | Passed. |
| Production Vite build | Passed with the mandatory language gate. |
| New source browser workflows | **8 passed**: three desktop sizes/themes plus delayed Isha, fixed-conflict rejection, Friday commitment, sleep-conflict and northern-latitude midnight workflows. |
| New production-built browser workflows | **8 passed** against the final production frontend. |
| Final Dev-built browser workflows | **8 passed**, including actual drag/review, Friday configuration, sleep rejection and civil-midnight/close-label geometry. The executable remained unlaunched. |
| Established production reflow regressions | **5 passed** across desktop/mobile sizes and themes: real drag/resize, parent dependencies, relative offsets, scope, future conflicts, review, Cancel/Escape and reload. |
| Established production DST geometry/drag | **6 passed**, spring/fall at desktop and mobile sizes. |
| Dashboard regression | **3 passed**: real header/Calendar interaction, positioning, hitboxes, internal scrolling and unchanged synthetic accounting. |
| Production Dev exclusion | **3 pages passed**: Main, Settings and Adaptive; no Dev metadata, editor, shortcuts or layout-storage access. |
| Backup/restore | New synthetic full-backup round-trip passes with byte-exact Adaptive data and reconciled original productivity/timer objects. |

The three main browser cases use 1920×1000, 1382×726 and 1000×700 with Purple Night, Custom and Light themes. They verify actual DOM geometry for five markers per day and 35 per week; AM/PM labels; seasonal dates; both DST transitions; prayer-buffer previews; actual pointer drag into Asr; moved relative Shower; unchanged Reading; fixed conflict rejection; Save/Apply; Cancel/Escape; reload; marker hiding without placement changes; month preservation; zero whole-page overflow; and accessible internal calendar bottom. Recorded bottom/range measurements are 995/995, 1269/1269 and 1295/1295 pixels in the source fixture.

Domain coverage also includes Gym/Asr, Lunch/Dhuhr, Dinner/Maghrib, Free Period/Isha, pre-Fajr activities, London/location changes, calculation method, madhhab, per-prayer adjustments, delayed-lock independence, lock-minimum protection, Tahajjud/sleep shortfalls, legacy/non-normalizing validation, immutable past entries, no prayer delivery/accounting side effects, and the explicit range-limit failure. A Reykjavik synthetic summer fixture proves that prior-day Isha is shown at its actual post-midnight instant while the following midnight entries stay on the following civil day; close labels do not overlap.

One source interaction run was invalidated by a Vite hot reload while the layer was edited. A parallel harness start also encountered a loopback-port collision. The harness now uses separate source/built ports. Both complete eight-workflow runs passed after source was frozen. These tooling interruptions are not counted as passing runs or native application failures.

Evidence files: `src-tauri/target/salah-final-js.log`, `salah-rust.log`, `salah-typecheck.log`, `salah-production-build.log`, `salah-schedule-rendered/{source,built}/results.json`, `salah-regression-reflow.log`, `salah-regression-dst.log`, `salah-regression-dashboard.log` and `salah-production-exclusion.log`. Individual rendered checks preserve screenshots and their JSON measurements.

Final Dev-browser evidence: `src-tauri/target/salah-schedule-rendered/built-dev/results.json` and `midnight-labels.png`; all eight cases passed with an empty page-error collection. The final English-language gate passed with **946 files scanned, 288 changed-file coverage and zero violations**. The diff whitespace check passed.

No dependency changed. The prior zero-vulnerability npm result and current unchanged-lockfile RustSec results remain applicable; this batch did not perform a new online audit or resolve the previously documented dependency warnings. Existing Node module-type/experimental-transform, ineffective dynamic import and Twind unknown-directive/theme diagnostics remain visible in logs. Browser `pageerror` collections are empty; this is not a claim of warning-free builds.

## Branch review and preservation

The only newly added explicit production `if` is the 366-day bound in `prayer-schedule-review.ts`, described above. The existing fixed-conflict `if` in `adaptive-plan.ts` now supplies prayer-specific details; its conflict predicate is unchanged. Other new choices select an absent legacy optional field, personal versus enforced intervals, entry versus delayed Isha, Friday applicability, fixed versus Dhuhr-relative congregation timing, valid versus ambiguous/nonexistent wall time, marker visibility, and Day/Week geometry. Assertions reject malformed input; none repairs stored data or introduces an alternative placement algorithm.

Original human comments were retained. Existing Salah calculation/enforcement/acknowledgment, Adhan/notification, timer, ratios, wallet/debt/reward/streak, fasting, task, account and Cold Turkey policy source was not modified. Prayer planning entries remain ineligible for personal-activity notifications and access grants. Native enforcement and unfinished personal screen locks are not activated.

Changed files in this batch:

- `src/frontend/utils/adaptive-types.ts`, `adaptive-store.ts`, `adaptive-plan.ts`
- `src/frontend/utils/schedule-edits.ts`, `schedule-prayers.ts`, `prayer-schedule-review.ts`
- `src/frontend/components/VisualSchedule.tsx`, `ScheduleCalendar.tsx`, `ScheduleReview.tsx`
- `src/frontend/components/SalahPlanningPanel.tsx`, `SchedulePrayerLayer.tsx`, `visual-schedule.css`
- `quals/salah-schedule.qual.ts`
- `scripts/qual-salah-schedule-rendered.mts`
- `docs/salah-aware-schedule-audit.md` and this report

No version bump, signing, installer, installation, service activation, commit, tag, push, public deployment or real-data upload occurred. All preceding uncommitted changes remain present.

## Final isolated executable

Build helper exit code: **0**. The final artifact includes the verified civil-midnight correction and label separation:

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-overhaul-artifacts-20261107T232900Z\jeqqi-dev-ui-overhaul-20261107T232900Z.exe`

SHA-256: `DB6C0DE0E6BEB2791A24FC7546A85C590F97E0A3E1CA6AD817C43AF11C5F8B55`.

Product: **J.E.Q.Q.I. Dev**, version **0.1.15**, identifier **com.jeqqi.desktop.dev**, 24,563,200 bytes. Authenticode is **NotSigned**, as required for this unsigned Dev-only build. Updater artifacts are disabled. It was **not launched**.

The copied executable hash matches its build output. All **388 recorded application/build inputs** and all **41 controller dependency inputs** match their current source hashes; both inventories remained unchanged during compilation. Evidence: `src-tauri/target/salah-artifact-verification.json`, `salah-controller-source-hashes.json`, `salah-dev-build.log` and the artifact directory's `artifact.json`/`source-hashes.json`.

Installed production remains v0.1.15, PID **47708**, executable SHA-256 `A7D54EFBC1BF3F8343E52932D928E407F7B4FA7C1ABD1076FF713A113CA5FF59`. It was left running. No production profile was opened or written, no accounting reset was invoked, and no controller service exists. This statement concerns agent operations; the user's ordinary ongoing application activity was left alone.

Remaining limits: native Windows/Tauri acceptance was not performed because executable launch and desktop interaction were prohibited; no real audio/notification/enforcement behavior was exercised. The existing deterministic solver and 366-day review bound remain. Unfinished Cold Turkey and personal-activity enforcement stay inactive, and Gate 2 remains deferred. Headless and domain qualifications do not remove those native verification boundaries.
