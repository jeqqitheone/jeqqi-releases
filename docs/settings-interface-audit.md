# Settings, header and Focus interface audit

This batch continues the uncommitted development checkout. It changes presentation and draft comparison, not productivity formulas, prayer calculations, credentials, integration authorization or production data. The installed v0.1.14 application is outside the development workflow.

## Settings before and after

Before: nine large groups in three masonry columns. Prayer diagnostics, integration configuration and raw Focus YAML competed with ordinary controls. The Islamic Calendar lived inside Integrations. Related wallet controls were embedded in Timer & Session. Some editors compared serialized object property order.

After: seven horizontal, keyboard-accessible category tabs. Exactly one category is displayed. Its cards use a responsive grid with natural heights and shared spacing/control tokens. The header and tabs share a sticky container. Inactive categories remain mounted and hidden, preserving unfinished edits and existing persistence handlers. They are not stacked vertically in the displayed page. Category selection does not save, discard or reset settings.

| Existing setting or action | New home | Persistence and treatment |
| --- | --- | --- |
| Auto Off Duty, idle threshold | General → Timer & Sessions | Existing immediate preference writes; `auto_off_duty` and `auto_off_duty_minutes` unchanged. |
| Session lifecycle and Work:Break ratio | Main timer; optional Focus controls | Same timer handlers and ratio control. No duplicate settings writer or new session-default mechanism. |
| Daily focus goal | General → Goals & Checkpoints | Existing immediate `dailyGoalMinutes` update. |
| Checkpoint presets and custom minutes | General → Goals & Checkpoints | Presets retain immediate saves; custom minutes still require Add. |
| Away and Break reason lists | General → Activity Reasons | Existing editors and per-action saves retained inside disclosures. |
| Break Debt Grace Period | Break Wallet → Wallet Rules | Existing preference and validation retained. |
| Auto-reset schedule and next/last boundary | Break Wallet → Wallet Rules | Explicit Save; reset policy, cursor and history unchanged. |
| Carryover preset, percentage, maximum and expiration preview | Break Wallet → Wallet Rules | Explicit Save and accounting warnings retained. Equivalent object ordering no longer creates a false dirty state. |
| Focus Momentum and Repayment Milestones | Break Wallet → Debt Recovery | Existing explicit Save, enable flags, eligibility, daily cap and ledger unchanged. Previously disabled settings remain disabled. |
| Maximum repayment multiplier | Break Wallet → Debt Recovery | Existing 1.50× limit and policy validation retained. |
| Reward tiers, daily allowance and examples | Break Wallet → Debt Recovery disclosures | Existing inputs, explanations and restrictions retained; detailed mechanics stay secondary. |
| Location search and confirmed coordinates | Salah & Calendar → Prayer / Salah | Existing location selection, validation and persistence unchanged. |
| Calculation method and Asr method | Salah & Calendar → Prayer / Salah | Existing immediate saves; calculation functions unchanged. |
| Manual prayer adjustments and high-latitude rule | Salah & Calendar → Advanced | Existing fields and commit behavior retained. |
| Header visibility, prayer notifications, Adhan and enforcement | Salah & Calendar → Prayer / Salah | Four independent controls retained; no feature enabled automatically. |
| Minimum pause, acknowledgment and Isha timing | Salah & Calendar → Prayer pause and audio | Existing minimum, acknowledgment enforcement and delayed-Isha choices retained. |
| Adhan volume and five prayer mute buttons | Salah & Calendar → Prayer pause and audio | Existing immediate saves; mute targets are square and independent of toast preferences. |
| Advance reminders and detection window | Salah & Calendar → Advanced | Existing values, validation and behavior retained. |
| Salah preview, Adhan and notification checks | Salah & Calendar → Salah diagnostics | Existing handlers retained inside a closed disclosure. Nothing runs merely because it is expanded. |
| Windows notification diagnostics and passage sources | Salah & Calendar → Salah diagnostics | Existing diagnostic/source components retained. No new Quran wording or references were introduced. |
| Week start | Salah & Calendar → Calendar | Existing immediate save; wallet weekday draft still uses the existing week-start callback. |
| Hijri method/adjustment, events, fasting and event notification preferences | Salah & Calendar → Calendar | Existing Islamic Calendar settings component and storage retained. |
| Light, Dark and System | Appearance → Theme & Effects | Existing appearance handler and persistence retained. |
| Presets, daily palette and custom colors | Appearance → Theme & Effects | Existing theme preview and color values retained; custom colors use a compact disclosure/grid. |
| Panel style and timer size | Appearance → Layout & Focus | Same personalization handlers; values were relocated rather than duplicated. |
| Sounds and local media files | Appearance → Sounds | Existing per-event choices, file limits, secure local assets and explicit preview actions retained. |
| Toast text/media and celebrations | Appearance → Toasts & Celebrations | Existing customization and preview actions retained in a disclosure. |
| Motion | Appearance → Motion | Existing Full/Reduced/Off choices retained; Focus also respects the system reduced-motion preference. |
| Notification enable, threshold and six notification types | Notifications | Existing preferences and delivery handlers retained in a compact grid. |
| Permission status and test notification | Notifications | Existing platform-dependent permission and test behavior retained. |
| Google sign-in, backup consent, automatic backup, restore review and cloud sync | Integrations → Google & Cloud | Existing account boundary, consent, conflict handling and secure credential storage retained. No upload or sync was enabled. |
| Canvas connection, institutional token permission, courses, import preview, sync and interval | Integrations → Canvas | One card and one heading in the combined page. Setup details stay collapsed while disconnected. Institutional permission and import confirmation remain required. |
| Notion connection, data source, mapping, preview, conflicts and sync | Integrations → Notion | One card and one heading in the combined page. Existing mapping Save/preview protections remain. |
| Public connection values and Google desktop registration credential | Integrations → Advanced connection setup | Existing fields and Windows Credential Manager boundary retained; technical setup is secondary. |
| Cold Turkey Work Protection configuration and status | Integrations → Cold Turkey Work Protection | Existing disabled/unconfigured and enrollment safeguards retained. Detailed receipts/recovery guidance moved into Advanced protection diagnostics. No service or block was activated. |
| Legacy School YouTube and legacy Cold Turkey data | Existing compatibility code | Already retired from ordinary presentation in the starting uncommitted branch. This batch does not delete its data or activate its replacement. The legacy module and backup compatibility remain. Live protected-service activation is still a separate, unverified operation. |
| Focus CSV, full backup, restore and confirmation | Data & Advanced → Data & Backup | Same export/restore code and warnings. Wipe All Data is visually separated by a danger boundary; its existing typed confirmation remains. |
| Display name and profile information | Data & Advanced → Local Profile | Existing explicit Save and feedback retained. |
| Current version and updater controls | Data & Advanced → Updates | Existing updater implementation unchanged. No update is installed by this development batch. |
| Raw Focus YAML | Data & Advanced → Advanced Focus Mode configuration | Existing explicit Save and verbatim raw editing retained. A stale advanced draft cannot overwrite a newer visual save. |
| Ordinary Focus visibility | Appearance → Layout & Focus | Explicit Save writes the same Focus configuration. It preserves unknown parsed values and communicates that YAML formatting is rewritten. Unsupported advanced structures are shown as an error and are not silently repaired. |

No persisted setting was deleted. Duplicate Canvas/Notion headings are suppressed only when their existing components are hosted inside the combined integration cards; their standalone defaults remain available. Safety, restoration and credential warnings remain reachable. No new automatic synchronization, recovery bonus or enforcement setting is enabled by navigation or layout changes.

## Save comparison and compatibility

Location, wallet/carryover, recovery, Notion mapping and legacy integration drafts now use semantic comparison for JSON settings. Object key insertion order is ignored; array order, own-property presence, null values and actual values remain significant. The wallet regression qualification checks reordered carryover properties through the real component, verifies no Unsaved Changes warning, and confirms saving does not move the reset boundary or change the store.

Visual Focus options and advanced YAML share the existing preference/local configuration. Successful visual saves refresh a clean advanced editor. Visual saves read the latest configuration and preserve unrelated values. An already edited advanced draft is retained and rejected if a newer configuration would otherwise be overwritten. Raw YAML remains the appropriate editor for arbitrary legacy structures and comments; visual saves explicitly disclose formatting changes.

## Dashboard composition

The default desktop header is one three-column, two-row CSS grid. Branding, Salah and the two utility tiles occupy the first row. Focus, the existing workspace navigation and utility actions occupy the second. Navigation is portaled from the same live ProductivityHub, preserving its state and button order. The active task and task workspace then share the next content boundary.

The default uses no negative header margins or JavaScript clearance offsets. Narrow windows wrap the prayer bar and navigation into additional rows. Dashboard scrolling remains inside the content/task workspace, not the outer page. Existing custom overrides may intentionally differ from the default measurements.

The old source IDs and compatible source ancestry are retained for relocated controls. New category wrappers are transparent to descendant layout identity. Original Settings parent anchors remain available for controls moved between categories. Stored layout blobs and template revisions are not rewritten by this batch. Focus suspends the Dev painter without deleting its saved state; leaving Focus restores the ordinary editor.

A genuine editor edge issue was found during pointer qualification: the move grip sat 19 pixels above a card whose new top was only eight pixels from the viewport edge. The grip is now clamped within the viewport independently of the card's position. Existing movement, scaling, persistence, layers, instance/template overrides and restoration are still qualified.

## Focus composition and behavior

Focus reuses the same TimerContainer, TimerDisplay, action callbacks and wallet projection. The timer/session component is not replaced on entry or exit. The task/checkpoint subscriptions and Salah gate remain alive. The task workspace is visually hidden while Focus is active.

The full content viewport contains an exit row, active task/category/checkpoint, centered large timer and session state, the existing primary actions, and a compact actual wallet/debt indicator. It does not request OS fullscreen. Compact/Standard/Large timer preferences remain bounded by available space. Optional reset controls retain the existing weekday restriction and confirmation; optional stats and ratio controls retain the existing handlers.

New defaults hide statistics and configuration panels. Existing explicit and partial YAML configurations retain their legacy visibility interpretation. Large streak/calendar cards and the task workspace are intentionally absent from the new Focus presentation. The header visibility option retains the prayer bar without disabling calculations, notifications, Adhan or enforcement.

Working, Break, Away, Paused, Off Duty and Ready states retain their established action paths and semantic theme colors. Reduced motion suppresses animations. No Work, debt repayment, credit, session ending, task completion or Cold Turkey operation is created by changing Focus presentation.

## Guard and branch audit

New application guards are limited to: the two JSON equality base cases; ignoring non-navigation tab keys; retaining a dirty advanced draft on configuration refresh; accepting a valid refreshed Focus configuration; validating the original parent of a relocated element; and choosing a portal only when its host exists. Unsupported visual YAML is reported and disabled, not repaired. Presentation conditions select optional Focus elements and Dev metadata only. The move-grip repair uses arithmetic viewport bounds, not special cases for individual cards.

The Dev build helper rejects the wrong isolated identity, failed compilation, changed source inputs or mismatched copied bytes. It records source hashes and does not launch, sign, install or publish its output. Qualification fixtures initialize only disposable storage and reject unexpected IPC. Existing timer, wallet, prayer and integration state rules are not supplemented with UI-specific accounting exceptions.

See the consolidated validation report for exact totals, screenshots, measurements, artifact path and remaining platform limits.
