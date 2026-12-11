# Interface refinement branch review

Two explicit product `if` statements were added: `TaskName` reconciles a changed saved name into its local draft, and `upgradeCosmetics` returns an already-version-two policy unchanged. The first prevents stale drafts after an external task update; the second makes migration idempotent and prevents repeated grandfathering. The shared help effect's existing guard is simplified from optional-avoidance-or-inactive to inactive only, removing the competing positioning path.

Task-name validation uses a failing assertion at the domain boundary and a disabled Save action for invalid drafts. Stable IDs select the sole changed record. It does not branch into accounting or completion logic. Existing subtask audit logic is reused.

Catalog metadata drives feature thresholds, specific achievement rewards, disabled Equip actions, selection state and validation. The seven explicitly selected preview types render their respective visual/audio samples; they do not grant entitlements. Conditional visual elements include the existing distinction between no cosmetic and a selected one, invalid-name/error feedback and the existing individual media/mute choices. These are requested interface states, not silent input repairs.

The synthesized sound generator has one bounded sample loop and a lookup table. Default/None/custom event sound resolution preserves its existing paths, adding a catalog choice only to the Default path. Existing duplicate-event, Work accounting and Adhan routing are unchanged. The preview playback rejection handler has a local resolution: a visible error while the rest of Appearance remains usable.

Tooltip event state tracks hover, focus and Escape dismissal with one shared placement mechanism. A hover-leave timer bridges the gap to the bubble and is cancelled on reentry/unmount. Existing observer/listener cleanup remains symmetrical. No high z-index exception or modal-specific positioning fallback is added.

Qualification-only branches select synthetic scenarios, count boundary profiles, switch source/frozen builds, collect offscreen versus on-screen geometry and assert expected legacy/modern behaviors. No qualification writes to a production profile or calls genuine enforcement. Release, accounting and controller authorization conditions are unchanged.
