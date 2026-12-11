# Adaptive Schedule compatibility inventory

Recorded before implementation on November 5, 2026. Existing uncommitted features and installed production v0.1.14 remain outside any migration or repair.

| Existing subsystem | Integration boundary and preservation rule |
| --- | --- |
| Work, Break, Away, Off Duty, tracking pause | Keep TimerState and TimerActions authoritative. Schedule generation never writes timer state. Starting an activity during Work requires an explicit existing non-earning tracking pause, not an earned Break. Never auto-resume Work. |
| Active Task, Focus, wallet, debt, recovery, rewards, streak | No scheduler mutation of productivity or accounting ledgers. Qualify raw storage before/after scheduling and activity actions. |
| Salah calculations | Reuse prayerDay, prayerDate and saved PrayerSettings, including adjustments/madhhab/location/time zone. Keep calculated prayer timestamps separate from planned activity times. |
| Islamic midnight and delayed Isha | Reuse lockSchedule/islamicNight. Reserve configured lock time without changing the prescribed Isha entry time. Salah remains higher priority than personal activity prompts. |
| Islamic calendar | Reuse hijriDate and calendar method/adjustment. Calendar projections are not moon-sighting confirmations or proof of observed fasting. |
| Dashboard and header | Preserve workspace-ui.css and existing main-screen structure. No added dashboard tab or header rearrangement. Enter the dedicated schedule through General Settings. |
| Seven Settings categories and full-window Focus | Keep existing category arrangement and Focus visibility/accounting behavior. Add a separate schedule page rather than enlarging the dashboard. |
| Notifications | Use permission-aware existing native/browser notification boundaries. New schedule reminders are opt-in and idempotent. No expired enforcement on restart. |
| Cold Turkey/controller | Generate a separate mock-only selective-access proposal. Never call Start/Stop, unlock, enroll or install a service. Generic Work-block disabling cannot represent selective YouTube permission. Controller activation remains blocked. |
| Cloud | Add no automatic synchronization or upload. Existing disabled consent remains. Local backup support does not constitute cloud-upload consent. |
| Persistence and backup | One versioned schedule store, strict validation, immutable past occurrences/audit and existing full-backup allowlist/restore transaction. Absent legacy data stays absent unless the feature is explicitly saved/enabled. |

Implementation must remain optional and disabled on existing profiles. Proposed defaults are configuration, not actual sleep, fasting, Work or completed activity. Qualification profiles and builds are disposable. No Computer Use, foreground application control, production writes or privileged operations are authorized.
