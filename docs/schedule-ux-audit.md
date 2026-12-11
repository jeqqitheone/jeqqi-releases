# Adaptive Schedule usability audit

November 7, 2026. Inspected the completed Salah-aware implementation before changing application source. Production v0.1.15 and Cold Turkey Gate 2 remain untouched.

Read-only headless evidence: `src-tauri/target/schedule-ux/before/{day,week,month,editor,review}.png` and `audit.json`. These use synthetic records and mocked native effects. The measured "Hours and minutes" accordion is **12px / 400 weight / 18px line height**; "Advanced" and recovery accordions are **16px / 400 / 24px**.

| Area | Existing capability | Usability gap | Intended correction |
| --- | --- | --- | --- |
| Day / Week / Month | Working calendar, drag/resize, dates, internal scrolling | Modes and preview borders rely on explanatory prose | Keep geometry; provide concise indicators and explicit Original/Proposed labels |
| Creation | Custom activity editor and existing routine templates in Preferences | Templates are away from creation; defaults expose attention settings immediately | Offer the existing templates directly in creation; reuse/edit existing routines without duplication |
| Editing | Quick clock/duration, scopes, duplicate/delete custom activities | Scope labels are technical; common reminder choices occupy the basic flow | Plain scope labels and progressive disclosure; retain all controls |
| Timing modes | Fixed, flexible, relative and automatic recommendation already exist | Fixed/flexible windows and reserved buffers are difficult to discover | Explain each mode briefly; keep relative controls and active window visible |
| Conflict resolution | Full planner validation, ranked placements and protected obligations | Recommendations are inert strings | Verify actionable earlier/later/recommended proposals using the same planner |
| Conflict review | Before/after calendar, all affected dates, confirmation and Cancel | Repeats long paragraphs on every date | Group related warnings, emphasize one verified action, expand detailed evidence |
| Recommendation priority | Existing planner score considers preferences, duration and meal spacing | UI does not distinguish a defensible recommendation from alternatives | Reuse scoring, validate full proposals, explain the recommended candidate without claiming a global optimum |
| Salah | Five-prayer constraints, buffers, Friday commitments, actual-time markers, delayed Isha | Details can dominate a review; marker labels must retain their hit-testing behavior | Preserve calculations/protection; show compact conflict information and actionable activity adjustments |
| Sleep / Tahajjud / fasting | Working seasonal planner, sleep shortfalls, Ramadan and voluntary fasting; `NumberField` already delegates duration controls to `ScheduleDuration` | Summary text and several labels still expose long minute counts | Reuse the existing duration controls and format summary text consistently; preserve numeric storage and all fasting rules |
| Clock input | Shared AM/PM formatter; rejects ambiguous times | Requires `:00` for an exact hour | Accept `2pm`, `2 PM`, noon and midnight; normalize only valid input |
| Duration input | Shared natural parser and readable formatter already work | Repeats the canonical duration under its own input; compact format missing | Reuse the formatter, add a concise variant, remove duplicate presentation |
| Typography / controls | Theme tokens and focus styles exist | Accordion inheritance and input sizes vary | Shared role-based schedule tokens across editors, preferences, Salah planning and tutorial |
| Tutorial | Existing dashboard tutorial and reusable placement utility | No dedicated complete Schedule walkthrough; dashboard tutorial is modal and unrelated | Reuse geometry, add a nonblocking offer and ten-step schedule guide with isolated interactive demo state |
| Help / errors | Validation preserves invalid drafts; full diagnostics exist | Primary UI includes technical implementation language; some errors are generic | Short explanations and clear relevant constraints; keep complete evidence expandable |
| Persistence / backup | Established Adaptive and full-backup validation | New tutorial progress needs independent preservation | Separate validated UI-progress key included in full backup; no activity mutations from the guide |
| Enforcement | Personal lock and protected controller remain inactive | Tutorial must not suggest these are operational | Explicitly explain reminder-only behavior and separate future activation requirements |

Inspected components: `VisualSchedule`, `ScheduleCalendar`, `ScheduleActivityEditor`, `ScheduleRelative`, `ScheduleReview`, `ScheduleTemplates`, `SalahPlanningPanel`, `AdaptiveSchedule`, `ScheduleClock`, `ScheduleDuration`, existing `SpotlightTutorial` and their CSS. Inspected consuming code: `adaptive-plan`, `schedule-edits`, `schedule-prayers`, `prayer-schedule-review`, `adaptive-store`, `adaptive-actions`, `adaptive-runtime`, `schedule-clock`, `schedule-duration`, `tutorial`, `tooltip-placement` and `data-backup`.

Implementation must preserve the existing gap/candidate engine, scope validation, priorities, fixed obligations, relative dependencies and prayer buffers. New suggestions are previews until Apply, and only planner-verified candidates may be offered. There is no authorization to weaken prayer windows, alter accounting, launch the Dev executable, activate native restrictions or resume Gate 2.
