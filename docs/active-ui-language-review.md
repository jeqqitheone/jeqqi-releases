# Active UI language review

Initial branch: `release/0.1.6`; initial working tree: clean. Application version remains 0.1.6.

## Findings

No remaining application-owned Latin was found in the current active frontend copy. The review inventoried text candidates across frontend components, runtime message utilities, shared labels, HTML/manifest sources, and native diagnostics. It covered Main, Settings/Advanced, updater maps and offers, notifications/toasts, dialogs, loading/error/empty states, tasks, analytics, History, onboarding, help, and runtime-generated labels.

The known phrase `Versio nova:` originated in the update-offer paragraph of `src/frontend/components/UpdatesSection.tsx` (original updater commit `25f0004`). Commit `c9aa1fb` already replaced it with `New version:`. No display-text replacement was needed in this pass. No application code, comments, version declarations, configuration, persisted data, or accounting behavior was changed.

Latin intentionally retained:

- Non-rendered human-written comments, including earlier TODO references to Latin copy.
- User-authored text, imported/persisted history, compatibility fixtures, and external release-author notes.
- Three native-only panic diagnostics in `src-tauri/src/idle.rs`: `Tempus systematis invalidum est.` (two occurrences), `Informatio de ultima actione systematis legi non potest.`, and `Haec functio Windows requirit.`. These are internal expect/assert/panic payloads rather than current frontend-rendered messages.

## Rendered regression coverage

`quals/updater.qual.tsx` explicitly rejects `Versio nova` in application-owned text and requires `New version:` in the offer, download, and installation states. The coverage also checks English current-version, release-notes, action, progress/accessibility, and installed/reopen copy. Existing rendered quals exercise checking/up-to-date, configuration errors, version/check/download-verification/install/cleanup errors with Retry, and Dev/browser-disabled explanations. Signature verification remains inside the existing download operation; no separate UI state was introduced.

External release notes deliberately contain `Versio nova` and `Notae emissionis` and remain verbatim. `quals/personal-ui.qual.tsx` extends the existing Main/Settings/workspace regression phrases and confirms that a Latin task title is still displayed and that its persisted productivity data remains unchanged.

A mutation qualification temporarily restored the old offer label. Both updater offer-label regressions failed as expected, after which the UI source was restored byte-for-byte.

## Validation

- JavaScript quals: 722 passed across 31 files.
- Rust quals: 11 passed, with the locked dependency graph.
- Frontend typecheck, Vite build, and `cargo check --locked`: passed.
- Isolated Dev debug compile: passed with `--no-bundle` and `--locked`; no installer was created.
- Dependency audit: zero vulnerabilities.
- `git diff --check`: passed.

## Runtime review limitation

Native Computer Use failed to connect to its pipe after retry and session recovery. Browser discovery returned no providers. Manual isolated Dev visual review could not be performed. Rendered component states were qualified with in-memory boundaries; no real updater check, download, install, or production interaction was performed. Main, Settings, tasks, analytics, notifications, and updater presentation remain unverified by native screenshots in this pass.

No production build/installation, signing-key access, version bump, GitHub release, commit, or push was performed.
