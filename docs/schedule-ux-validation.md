# Adaptive Schedule UX, recommendations and consistency

November 7, 2026. Continued the existing uncommitted Salah-aware batch. No production profile, application lifecycle, accounting, live restriction, cloud configuration or cloud record was changed.

## Main deliverables

- [x] Audit the existing interface before modifying it: [before/after assessment](schedule-ux-audit.md).
- [x] Simplify creation and editing without replacing the scheduling engine.
- [x] Add actionable, ranked and fully verified conflict alternatives.
- [x] Compact review while retaining every dated warning and change.
- [x] Provide the complete ten-step interactive Schedule guide and contextual help.
- [x] Accept natural AM/PM inputs and reuse readable duration formatting.
- [x] Apply shared schedule typography, control and accordion styles.
- [x] Qualify synthetic scheduling, accounting preservation, persistence and backup/restore.
- [x] Build and hash-verify the final isolated Dev executable without launching it.

## Implemented behavior

Creation offers Breakfast, Lunch, Dinner, Gym, Free Period, Tahajjud, Wind-down, Sleep and Custom Activity. A built-in choice opens its existing routine; it does not insert a second routine. The common editor retains Date, Apply to, timing, duration and recurrence. Reminders and Advanced are disclosures. Relative timing immediately exposes the related activity, anchor, signed offset/direction and active start window. Flexible timing displays its range in a disclosure summary. Duplicate, scoped Delete, quick editing, drag and resize remain available.

The timing labels are Fixed Time, Flexible Time, Relative Time and Recommend for Me. Their underlying models are unchanged. Recurrence labels are This day only, This and future occurrences and Every occurrence; their stored scopes are unchanged. Existing special Sleep, Wind-down, Tahajjud and Iftar behavior remains in the established editor/preferences pathways.

`schedule-options.ts` derives candidate boundaries from existing `gaps` and `activityBounds`, asks the existing planner for coupled placements, and runs `previewScheduleEdit` for every final offered alternative. It restores the owner's original timing mode, preserves root duration/buffers, rejects unresolved reviewed conflicts anywhere in the reviewed plan, rejects movement of unrelated fixed activities and rejects reduced planned sleep. Relative options preserve the selected anchor and integer offset. Fixed appointments can move only as the explicitly edited activity or its dependent chain. Prayer intervals are never shortened.

The existing `placementCost` expression is extracted without changing its calculation. Verified options rank by that score, then the number of other changed activities and time. At most three distinct actions are shown: the recommendation and useful earlier/later alternatives. A tie is disclosed. The UI does not claim a global optimum. Candidate search is bounded: planner probes plus nearby current-day gap boundaries and a small selection of reviewed future-date clocks. Absence of a suggestion does not prove that no conceivable arrangement exists.

The prominent Use Recommended Time updates the editor draft, full preview, dependent blocks and consequences. Apply remains a separate, revalidated save. Cancel preserves the saved schedule exactly. Manual editing remains available. The review answers What happened?, What should I do? and What will change? Identical recurring conflicts are grouped without discarding dates. All changes and validation details contains the complete date groups, original/proposed timestamps and rolling-review disclosure. Existing unrelated warnings remain separately inspectable; existing Apply validity semantics are preserved.

Suggestion calculation runs in a same-origin module worker to keep the main calendar and Cancel interactive. Stale/unmounted workers terminate. A 15-second budget or worker failure displays an error and withdraws suggestions; it never silently accepts an unverified placement. Large or difficult ranges can require manual editing or a shorter review scope. The existing 366-day review limit remains.

The guide covers calendar views, creation, move/resize, timing modes, automatic movement, Salah, conflicts, seasonal fasting/sleep, reminders/enforcement and routine customization. It supports a nonblocking initial offer, Skip, Start, Next, Back, Exit, restart, resume, completion, Escape and arrow navigation. It highlights actual controls and uses the existing tutorial placement utility. Its sample activities and Apply/Cancel actions use private React state only. Opening or completing the guide does not create a user's activity. Only the validated `jeqqi.schedule-guide.v1` UI-progress key is saved.

Full backup/restore includes that exact UI key. The native cloud snapshot allowlist also accepts only that specific new key; similarly named unknown settings remain rejected. No cloud operation was enabled or performed. Old backups without the key still restore. Productivity and timer records round-trip through the established full-backup normalization and validation.

Contextual information uses the existing viewport-managed `InfoHelp`: activity modes, Smart Reflow/review and protected prayer windows. Help appears in the top layer and remains attached to its icon. Small activity symbols supplement existing mode text, and conflict styling does not intercept activity input. Original/Proposed labels, prayer entry markers, protected shading and delayed-Isha indicators remain.

The shared clock accepts 2pm, 2 PM, 2:00 PM, 2:30pm, 9am, noon and midnight with explicit AM/PM; ambiguous or invalid entries remain invalid and retain their text. There is no timezone/DST/timestamp change. The existing duration parser accepts 30m, 1h, 1.5h and 1h 30m. One formatter supplies readable or compact forms; no accounting formatter or numeric precision changed. Redundant canonical text beneath valid duration inputs was removed.

`schedule-controls.css` provides shared role-based fonts, dimensions, checkbox sizes and summary styles across the visual calendar, editors, guide and Advanced Schedule settings. It is imported by shared clock/duration components so directly opened Settings does not depend on first visiting the calendar. Before, Hours and minutes measured 12px/400/18px and Advanced 16px/400/24px. Both now measure 14px/600/19.6px across the four rendered UX fixtures.

## Qualification evidence

All browser checks use separate headless Edge contexts, synthetic local records, mocked native calls, blocked external requests and muted audio. They do not operate the owner's mouse, keyboard or windows. They are not native Tauri/WebView acceptance.

| Qualification | Result |
| --- | --- |
| Full JavaScript | 2,657 passed / 187 files, exit 0; `schedule-ux-final-all-js.out.log` |
| Native Rust | 69 passed, locked/offline; `schedule-ux-final-rust.out.log` |
| Production build | Passed, exit 0, with language gate; `schedule-ux-production-final.out.log` |
| Final production rebuild | Passed, exit 0; `schedule-ux-release-browser-build.out.log` |
| Typecheck and locked/offline Cargo check | Passed, exit 0 |
| New production UX workflows | 4 passed at 1920x1000, 1382x850, 1000x700 and 540x780; Purple Night, Custom, Light and Dark |
| Existing visual-calendar workflows | 5 passed across desktop/mobile and five themes, including System |
| Existing reflow/recurrence regressions | 5 passed, exit 0; `schedule-ux-final-reflow.out.log` |
| DST geometry/pointer regression | 6 passed, spring/fall at desktop and mobile sizes |
| Salah-aware regression | 8 passed: buffers, dependencies, actual markers, fixed conflicts, Jumu'ah, sleep, delayed Isha and northern-latitude midnight |
| Dashboard/header/Calendar regression | 3 passed with actual clicks, hit-testing, internal scrolling and unchanged accounting |
| Production Dev exclusion | Main, Settings and Adaptive pages passed; no Dev metadata, layout editor, shortcuts or layout-storage access |
| npm security audit | 0 vulnerabilities; no dependency changes |
| Offline RustSec audit | 0 entries in the vulnerability category; 4 unmaintained and 1 unsound informational warnings remain |
| Final Dev-built UX workflows | 4 passed, exit 0; `schedule-ux-final-dev-assets.out.log` |
| Suggestion worker fault injection | 2 passed: unavailable worker and 15-second timeout, visible failure, no unverified suggestion, Apply blocked, Cancel preserves schedule bytes |

The eight new suggestion-domain quals cover Gym/Asr, preserved buffers, fixed appointments, dependent Shower, feasible already-fitting edits, impossible relative windows, complete warning grouping, Lunch/Dhuhr, future-date conflicts across 30 days, relative anchors and overlong/missing-anchor rejection. They exercise full multi-day planner previews rather than a mocked feasibility predicate. They have a specific 20-second integration budget; the global suite timeout is unchanged. Initial full-suite attempts hit the default five-second budget under concurrent browser/Rust load. The final full suite passes.

The four new rendered workflows exercise all ten guide steps, initial Skip, reopen/resume/restart, arrow keys, Escape, temporary pointer movement/resizing, recommendation and Apply/Cancel. Guide bounds are measured at every step. They check natural inputs, matching accordion typography, actual tooltips, nine creation choices, visible relative/flexible controls, Gym recommendation click, unchanged saved bytes until Apply, moved dependent Shower, unchanged Reading, Cancel, Apply/reload persistence, Lunch creation without duplicate, Dhuhr recommendation by keyboard, actual Lunch dragging/hit-testing, full internal scroll range and zero document overflow. Timer, productivity and Salah bytes remain unchanged. Browser page-error collections are empty.

The final review also reproduced an internal anchor identifier in the relative-activity summary. `schedule-review.qual.tsx` first failed with the UUID and then passed with the related activity's actual name. The summary now includes the readable offset, direction and anchor edge. Tutorial arrows now navigate only when focus is inside the guide; a real calendar-focused arrow leaves the guide step unchanged. The final four production UX workflows and all three production-exclusion pages passed again after these refinements. The static-markup qual emits React's expected server `useLayoutEffect` warning; this application UI remains client-rendered, and no server-rendering change was made.

During development, rendered inspection found future-date candidate clocks crowding out nearby valid Asr alternatives. Planner probe results and current-day gap boundaries are now retained separately before bounded future-clock sampling. A regression requires a nearby verified Gym alternative. Small-height tutorial clipping was corrected by bounding its actual available height independently of asynchronous placement measurements. Early harness failures also exposed selectors that needed to wait for tooltip effects, stabilize a pointer target and distinguish repeated duration accordions. None is counted as a passing run.

Evidence roots:

- `src-tauri/target/schedule-ux/before/`: unmodified before screenshots and measured inventory.
- `src-tauri/target/schedule-ux/after/`: source-rendered workflows/screenshots.
- `src-tauri/target/schedule-ux/production/`: final production-built workflows, screenshots and measurements.
- `src-tauri/target/visual-schedule/built/`, `schedule-corrections/built-production/`, `salah-schedule-rendered/built/`: existing regression evidence.
- `src-tauri/target/schedule-ux-*.out.log` and `.err.log`: separate stdout/stderr and exact subprocess outcomes.

Windows PowerShell redirection initially represented native warning output as NativeCommandError even when a tool completed successfully. The final runner uses hidden child processes with OS-level separate output streams and `-Wait -PassThru` to record the real exit code. Pass counts above come from completed results and final verified process outcomes, not from treating missing exit codes as success.

## Source and branch review

The twelve new explicit production `if` statements are deliberate guards or navigation cases:

| Location | Condition and purpose |
| --- | --- |
| `schedule-options.ts`: initial guard | No suggestions for removal, special built-ins, invalid/missing requested instant, overlong scope or an already-fitting exact proposal |
| Same: missing bounds | Reject nonexistent civil window boundaries |
| Same: planner probe | Skip an empty search interval |
| Same: final candidate | Require an actual event at the proposed instant and existing Apply validation |
| Same: reviewed warnings | Reject unresolved conflicts anywhere in the final plan |
| Same: fixed activities | Reject movement of unrelated fixed commitments; the existing sleep/wind-down generation is handled by sleep preservation |
| Same: sleep | Reject reduced planned sleep on any reviewed date |
| `useScheduleOptions.ts` | Do not create a worker without a proposal/configuration |
| `ScheduleGuide.tsx`: Next | Complete at the final step; otherwise advance |
| Same: keyboard Escape | Exit the guide without closing the underlying schedule proposal |
| Same: keyboard input | Handle arrows only within the guide, preserving other calendar controls and input/select/textarea editing |
| `ScheduleGuideDemo.tsx` | Finish a pointer operation only when a demo drag exists |

Other conditional rendering selects the existing timing mode, disclosure state, verified alternatives, loading/error state or temporary guide stage. No competing placement algorithm or new productivity state machine was added. Original human-written comments and AGENTS.md were preserved.

Changed files in this request (earlier accumulated work remains uncommitted):

- `src/frontend/utils/{adaptive-plan,schedule-clock,schedule-duration,schedule-canvas,schedule-edits,schedule-options,schedule-guide,schedule-demo,data-backup}.ts`
- `src/frontend/hooks/useScheduleOptions.ts`, `src/frontend/workers/schedule-options.ts`
- `src/frontend/components/{VisualSchedule,ScheduleActivityEditor,ScheduleReview,ScheduleCalendar,ScheduleRelative,ScheduleTemplateChoices,ScheduleGuide,ScheduleGuideDemo,ScheduleClock,ScheduleDuration,AdaptiveSchedule,SalahPlanningPanel}.tsx`
- `src/frontend/components/visual-schedule.css`, `schedule-controls.css`
- `src-tauri/src/cloud_backups.rs` (exact optional backup key and regression qual only)
- `quals/{schedule-ux,schedule-options,schedule-guide}.qual.ts`
- `quals/schedule-review.qual.tsx`
- `scripts/qual-schedule-ux-rendered.mts`, `qual-schedule-corrections.mts`, `qual-visual-schedule.mts`
- `docs/schedule-ux-audit.md` and this report

## Preserved behavior and limitations

Existing prayer calculations, protection/buffers, Fajr/Tahajjud, sleep planning, Ramadan/voluntary fasting, seasonal dates, recurrence, stored activity records and enforced Salah logic remain. No Work, wallet/debt, reward, streak, task, account/authentication, notification transport or Cold Turkey policy code was changed. Real-data uploads, automatic backups/synchronization, personal screen locks and privileged enforcement remain inactive. Gate 2 remains deferred.

Native Windows/Tauri GUI acceptance is not claimed: the owner prohibited Computer Use, active-desktop input and automatic executable launch. Assistive-technology testing with a real screen reader is also not claimed. Keyboard, accessible names, focus, reduced-motion preference, pointer input and viewport bounds are qualified in headless browsers. The 15-second suggestion budget and existing 366-day scope limit remain visible limitations.

RustSec was run against the existing local advisory database without fetching. Its informational warnings concern `proc-macro-error`, `zbus_names`, `zvariant`, `zvariant_derive` and the existing non-Windows `glib` path. This is not a warning-free or freshly fetched online Rust audit; previously documented yanked-crate warnings were not re-evaluated by an online registry fetch. Existing Node experimental/module-type, Twind unknown directive/theme and ineffective dynamic-import warnings remain. There was no unrelated dependency migration.

## Final artifact and preservation checks

Final build helper exit: **0**. Product **J.E.Q.Q.I. Dev**, version **0.1.15**, identifier **com.jeqqi.desktop.dev**, 24,591,872 bytes. Authenticode status **NotSigned**, updater artifacts disabled, and **not launched**. The timestamp is UTC.

`C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-overhaul-artifacts-20261108T010236Z\jeqqi-dev-ui-overhaul-20261108T010236Z.exe`

SHA-256: `869FD52DFBDF99E0308EC7B027A592E3E306CD3E0CFB5DA6F710BC3757881C57`.

The copied executable matches its compiled output. All **397 recorded application/build inputs** and **41 controller dependency inputs** match current source, with zero mismatches. The final Dev-built browser assets passed the four UX workflows, including the relative-name/focus refinements; this does not claim native executable acceptance. A preliminary unlaunched build was superseded after the final review corrections. Use the final path above.

Evidence: `src-tauri/target/schedule-ux-final-artifact-verification.json`, `schedule-ux-final-native-metadata.json`, `schedule-ux-controller-inputs.json`, `schedule-ux-final-dev-build.{out,err}.log`, `schedule-ux/dev/results.json` and `schedule-ux/worker-failure-results.json`.

Installed production remains version **0.1.15**, running as PID **47708**, executable SHA-256 **A7D54EFBC1BF3F8343E52932D928E407F7B4FA7C1ABD1076FF713A113CA5FF59**. Its executable is unchanged and no production-profile writes, closure or restart were performed. Ongoing owner activity was left alone; this is not a claim that an actively used profile stopped changing. No commit, version bump, signing, installer, installation, privileged service, live Cold Turkey command, tag, push, release publication or real-data upload occurred.
