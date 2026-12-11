# Development checkpoint — December 10, 2026

## Source and installation status

Current Tauri/Cargo application source: **0.1.16**. npm package metadata remains independently **1.0.0**. Installed production was last verified as **0.1.15**. No application was launched, closed, rebuilt, signed, installed or modified for this transition.

The local Git branch is `master`, starting at `ad9f3793181e946e659beeaecd83c65da09dc2d1` (the October 30 owner-local 0.1.13 preparation commit). There are 47 reachable commits across 15 local branches and no tags. The only remote is `releases`, the asset-only `https://github.com/jeqqitheone/jeqqi-releases.git`; no source `origin` existed at inspection. Newer work is in the accumulated uncommitted tree, so pushing the existing HEAD alone would omit it. No commits or history rewrites are performed by this preparation.

## Completed source inventory

- Dashboard/header, internal Tasks scrolling, Calendar foreground overlay and clickable utility controls; seven-category Settings and Focus Mode.
- Independent Salah notifications, audio, header display and lock controls; delayed Isha/Islamic midnight; multi-monitor close protection; calendar/reminders and themes.
- Adaptive Schedule: fasting and seasonal proposals, Salah-aware markers, relative anchors/dependencies, dragging/resizing, Smart Reflow confirmations, recurrence scopes, DST and AM/PM inputs/tutorials. Two-stage Scheduled Activity Pause exists; genuine enforcement remains disabled.
- Existing accounting, manual corrections, reset/carryover ledger, debt-only Focus Momentum and repayment milestones. Recovery settings remain off by default; no retroactive rewards or duplicated Work credit.
- Revised 3%/1%/1% completion bonuses, ordinary five-minute daily special-bonus cap, bounded streak multiplier and 23 one-time milestone rewards; 188 achievements with refined rarity, unified gallery, search/filter/sort and future-history distinctions.
- Latest cosmetic/task-name polish: essential accessibility controls stay available; grandfathered appearances; expanded catalogs, actual achievement-count progression and stable-ID renaming. Latest thresholds supersede earlier handoff requests: see `docs/interface-polish.md` and `src/frontend/utils/achievement-cosmetics.ts` rather than restoring old threshold numbers.
- Locked original estimates, editable remaining-work forecasts and accuracy statistics. Preserve unavailable-history distinctions and historical reward transactions.
- Google/Firebase binding, protected native credentials, backup/chunk models and account-scoped Firestore rules; browser boundary and Hosting configuration. Prior synthetic cloud round-trips are documented. No real-data upload or automatic sync is authorized by this handoff.
- Selective Cold Turkey controller, IPC restrictions, recovery, official-CLI adapter and ACL qualifications. Live unlocked-block Gate 2 is deferred; protected-service/password/production activation has not been approved here.

## Latest recorded evidence and superseded candidates

`docs/interface-polish.md`, `docs/interface-polish-build.json` and `docs/interface-polish-branches.md` record the November 13 cosmetic-polish batch. Its recorded full result is 2,889 JavaScript quals and 78 Rust quals, with 30 rendered cases, eight effect checks, 52 help contexts/248 icons, four rename states and three production-exclusion routes. These are historical results, not a claim that a fresh Cloud environment or hosted Windows runner has passed.

The isolated Dev executable was `src-tauri/target/cosmetics-polish-artifacts-20261113T161520Z/jeqqi-dev-cosmetics-polish-20261113T161520Z.exe`, SHA-256 `10194B4B828FE11572E37A68A0730AAF8BE622343A1E04F4E8B3C1929A2B2848`. Binaries and their local source snapshots stay outside Git. Earlier unsigned 0.1.16 release candidates are superseded; do not sign them. Updated native Windows GUI/audio acceptance and a new production candidate are still needed later.

## Unresolved blockers and limitations

1. **P0: storage quota startup failure.** See `storage-quota-startup.md`. The source still duplicates full history into a localStorage transaction journal. It affects large profiles in both installed 0.1.15 and current Dev. Do not clear or automatically migrate production data. This preparation documents the issue only.
2. Codex Cloud cannot be connected to unpublished local changes. Owner approval, a private source repository, a consolidation commit and approved source publication are still required.
3. Linux browser quals do not prove native Windows notifications, audio, multiple monitors, credential storage, Cold Turkey or Session 0 operation. Keep these acceptance gates explicit.
4. Historical before/after rendered scripts can reference ignored local snapshots. They remain useful local evidence but are not fresh-clone prerequisites. No missing snapshots or actual profiles should be uploaded to satisfy them.
5. No new live Firebase, Canvas, Notion or AI access is needed for ordinary development. Public configuration examples are included; private credentials and owner-specific discovery receipts remain local. Previously authorized live work does not grant blanket future deployment or data-upload approval.

For the current transition's checks, history audit and exact publication commands, see `source-publication-audit.md` and `cloud-development.md`. Older feature reports retain their dates and original evidence; this checkpoint governs current status when older documents describe a superseded candidate.

The handoff's narrowly targeted transitive security updates are recorded in `cloud-transition-validation.md`. They do not change application code, direct dependency declarations or the application version. Six moderate optional-service dependency findings remain; frontend and service audits have no high/critical findings after these updates.
