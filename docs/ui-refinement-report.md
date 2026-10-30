# Debt Recovery UI, Salah toast and dashboard alignment

Completed 2026-10-30T13:43:31.124Z. Work continued from the existing uncommitted batch. HEAD remains `6d2eb0a8e79b96336213a5f840110cc1f55bbded`; application version remains **0.1.12**. Installed production and all owner data remain untouched. No commit, version bump, signing, production installation, publication, push, tag, live-cloud configuration change or real-data backup/sync enablement was performed.

## Debt Recovery usability

The three primary controls are **Focus Momentum**, **Repayment Milestones**, and **Maximum Repayment Multiplier**. Their descriptions are exactly the supplied English descriptions. The primary maximum displays the saved cap to two decimal places (default **1.50?**); unsaved editing cannot misrepresent the active maximum. Both feature defaults remain OFF, existing choices are preserved, and debt-size scaling remains disabled.

Existing six tier rates, maximum and daily limit remain configurable under **Customize recovery rewards**, collapsed by default. **How Debt Recovery Works** is also collapsed by default and explains all eight requested steps. Its labelled example is mathematically consistent: six Work minutes at 1/3 gives two normal debt minutes; a 1.20? rate throughout gives 2.4 total, including 0.4 extra, assuming enough debt and cap headroom.

The existing InfoHelp component supplies four Settings tooltips and five Debt Overview tooltips. Actual rendered bounds confirmed circular icons and readable tooltips outside panel clipping. The complete exact descriptions, nine tooltip texts, eight steps and example are in [ui-refinement-copy.json](ui-refinement-copy.json).

**Your repayment now** reads the current timer and ledger every second without saving accounting: the actual ratio, earned Momentum component, next original-principal milestone and net extra repayments for today's earning date. No example reward is shown as earned. Disabled recovery explicitly states that normal Work repayment continues. With no debt it explains why debt-only rewards do not apply. Read failures are labelled Unavailable rather than becoming zero.

The five Debt Overview fields are **Current Break Debt**, **Estimated eligible Work**, **Debt repaid today**, **Current recovery multiplier**, and **Next recovery milestone**. They retain the established calculations, distinguish supported zero, Unavailable and Not applicable, and show genuine progress toward the next threshold. The extra historical Break/debt metrics are under **Break and debt history**. Wrapping, spacing and help affordances use the existing theme and component system.

## Accounting and data preservation

The debt engine, policy transaction, reward formulas, manual accounting, Work corrections, timer actions/policy, wallet reset/carryover, Salah accounting, backup code and layout persistence code were verified **byte-identical** to the phase-start snapshot. This is a presentation pass: no new earnings, second wallet, cap changes, retroactive credit, ledger migration or manufactured historical records.

The 801-file rollback/source snapshot is retained and hash-verified. Thirty-one mechanics/configuration files are protected by exact hashes; existing comments in changed files were checked without treating route-glob strings as comments. Application identity, dependency manifests/lockfiles, updater/signing configuration, AGENTS.md, Firestore rules and the original Qur'an evidence are unchanged. The installed production executable and shortcut still match their phase-start SHA-256 values. Existing saved freeform IDs/schema/template revision remain unchanged.

## Salah toast formatting

The toast body now contains only the existing approved passage and its separate Qur'an reference. **Excerpt** and **Sahih International** were removed from notification bodies for all five prayers, including the shared advance-notification formatter. No prayer title, verse wording, reference, existing ellipsis, selection ID or randomization/occurrence-claim behavior was changed. The five approved passages remain 20:14, 4:103, 2:238, 20:132 and 2:153; the entire 60-message collection is byte-identical.

Translator, edition, excerpt status, references and canonical source URLs remain in structured internal metadata, with visible credit in Settings ? Prayer / Salah ? **Qur?an passage sources**. Existing canonical translation evidence is retained at [prayer-alerts-quran-evidence.json](prayer-alerts-quran-evidence.json). The source URLs are linked there and in the disclosure. This pass does not publish or claim new redistribution rights.

The scheduler, delivery function, Adhan provider, mute behavior, independent switches, calculation parameters, at-most-once claims, lock/close protection and background behavior were verified unchanged. The original randomization/persistence quals and independent lock/audio/notification/header matrix passed. Native checks sent five synthetic cleaned bodies through the registered Toast Dev backend: Windows accepted them and Notification Center matched every exact title/body. Wallet, timer and Salah bytes stayed unchanged. A visible Windows banner was **not** confirmed; delivery/history presence is not a banner claim.

## Default layout alignment

The task browser now begins on the same grid row as Active Task. Top padding that displaced its buttons is removed. A small ResizeObserver attached to the mounted navigation ref reserves only the clearance required by the existing calendar/streak cards. It does not reposition other panels or apply negative margins. Two guards handle an absent DOM ref and explicitly promoted freeform geometry. Saved custom positions take precedence.

| Desktop viewport | Salah | Former first-tab offset from Active Task | New offset |
|---|---|---:|---:|
| 1916?1006 | Visible | -21.92px | 0.00px |
| 1920?1030 | Visible | -21.86px | 0.00px |
| 1382?850 | Visible | -12.55px | 0.00px |
| 1000?760 | Visible | -28.41px | 0.00px |
| 960?700 | Visible | -28.41px | 0.00px |
| 1916?1006 | Hidden | 25.20px | 0.00px |
| 1920?1030 | Hidden | 25.50px | 0.00px |
| 1382?850 | Hidden | 3.61px | 0.00px |
| 1000?760 | Hidden | -28.41px | 0.00px |
| 960?700 | Hidden | -28.41px | 0.00px |

All ten desktop combinations now measure **0px**. Branding, Salah, Focus, Active Task, timer, wallet, streak, calendar, login, tutorial and gear retained their measured positions/sizes. The task workspace moves vertically only as needed for the requested tab placement and utility-card clearance. Tab order, consistent heights, padding, borders and comfortable workspace spacing are preserved. No outer-page scrollbar appeared; the existing internal task-list scrolling remains.

All five navigation buttons were clicked and verified against their actual workspace view for both Salah variants, in Dev and production builds. Rendered task dragging, move controls, auto-to-Manual sorting, saved navigation coordinates across reload, default restoration and the conditional editor/restart suite passed. No owner overrides were read, rewritten or reset. Explicit synthetic canvas coordinates survived byte-for-byte across reload.

## Validation and fresh native check

- **2,328 JavaScript quals / 158 files**, including accounting, wallet, recovery, history, manual correction, restart and backup/restore coverage.
- **64 Rust**, **7 service**, **12 Firestore emulator** quals; no live cloud records used.
- TypeScript, Vite production/Dev builds, locked Cargo release check and isolated executable build passed. Whitespace/diff check passed.
- **126 rendered checks**: debt UI/themes/settings/tooltips 22; compiled Dev dashboard/navigation 23; production dashboard/navigation 21; conditional/freeform/restart 25; Salah presentation/themes 17; browser real-media/notification matrix 16; production Dev exclusion 2.
- Native fresh executable startup succeeded with a new disposable qualification profile. Native maximized **1382?726** at approximately 1.39 device-pixel ratio measured **0px** alignment with Salah visible and hidden. Native default windowed **720?547** retained the existing narrow stacked composition, with no outer-page scrollbar. Synthetic Work stayed zero, the timer remained paused, wallet remained ?30 minutes, and no lock was active.
- Native Close input was interrupted by desktop activity; its frontend close API lacked permission. The existing application Quit command ended the disposable process with **exit code 0**, retaining normal Salah exit protection. No forced termination or permission change was used. The debug starter's disconnect cleanup returned 1 after the child app's logged exit 0; it is not counted as a passing qual or an application crash.
- Audits: root npm **0**, cloud npm **0**, Cargo vulnerability entries **0**. Existing Cargo informational/unmaintained, glib unsoundness and yanked-package warnings remain recorded in [ui-refinement-validation.json](ui-refinement-validation.json), and are not claimed resolved.
- The English language gate passed with zero violations. The final counts are recorded in the validation JSON. No accidental Latin prose was introduced; intentional Islamic terminology, verified quotations, identifiers and original comments remain.

## Deliverable

[jeqqi-dev-ui-refinement-20261030T130025Z.exe](C:/Users/jabib/Documents/thirdTimerDesktop/src-tauri/target/isolated-dev/release/jeqqi-dev-ui-refinement-20261030T130025Z.exe)

SHA-256: `E77BB5878949D2D9B2A38A850471B193C7AFF46D87B9490BD7DBE14E5ED84B08`

Product **J.E.Q.Q.I. Dev 0.1.12**, identifier **com.jeqqi.desktop.dev**. The uniquely named unsigned executable matches the successful executable-only build and was tested only with disposable synthetic data. No installer was run. Both temporary native windows are closed. Production was not restarted.

The phase-only file list is [ui-refinement-changed-files.json](ui-refinement-changed-files.json), exact copy is [ui-refinement-copy.json](ui-refinement-copy.json), and measurements/limits are in [ui-refinement-validation.json](ui-refinement-validation.json). Original bytes, logs, synthetic profile paths and raw measurements are retained under `C:\Users\jabib\Documents\thirdTimerDesktop\src-tauri\target\ui-refinement-20261030T122650`.

The remaining presentation limitation is unconfirmed OS banner appearance. Browser rendering and Native Notification Center content checks are reported separately. No manual approval, production action or feature enablement is pending.
