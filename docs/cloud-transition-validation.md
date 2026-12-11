# Cloud transition validation — December 10, 2026

This preparation changes instructions, exclusions, handoff tooling, qualification/workflow configuration and dependency lockfiles. No application or controller source changed. No installed executable, profile, credential vault, live cloud record or existing block was accessed or modified. No commit, push, tag, application launch, signing, installation or deployment was performed.

## Checks performed

| Check | Observed result |
| --- | --- |
| Original Git history and all reachable file blobs | 47 commits, 2,048 unique blobs; no confirmed credential leak; five inspected false positives |
| Commit metadata and refs secret scan | No findings |
| Current publication-copy secret scan | Same five inspected false positives; no confirmed secret |
| Portable JavaScript gate | 2,885 quals passed in 199 files |
| Windows-only signature and service-packaging quals | Seven quals passed; synthetic fixtures only, no service/vendor operations |
| New Cloud workflow plus existing signed-workflow quals | Six passed; included in the portable total |
| Typecheck | Passed |
| Desktop frontend production build | Passed |
| Browser build | Passed without the private local environment file in the fresh copy |
| Service core after lockfile updates | Seven passed |
| Firestore emulator after lockfile updates | 12 passed on `demo-jeqqi-cloud`; denial output is expected for rejected cases |
| Bash setup-script syntax | Passed using Git Bash without running a GUI |
| Direct dependency declarations | Unchanged in both package manifests |
| Original AGENTS.md and README.md text | Retained as prefixes; only new handoff sections appended |
| Application/controller source integrity | No changes relative to this preparation's initial source manifest |

The fresh review copy is created from the audited candidate files with a separate local Git metadata copy and independently installed dependencies. It has no `.env.web.local`, production profile, ignored historical source snapshot or original project node_modules. Its 2,885 portable quals, typecheck and both frontend builds passed after the dependency updates. These checks ran on Windows; they do not constitute a Linux runtime or hosted GitHub Actions execution.

The first offline dependency installation failed because the npm cache lacked packages. Normal locked registry installation succeeded; this was a cache limitation, not a source or profile defect. Reinstallation in the original development folders also encountered cleanup warnings for existing generated dependency directories; dependencies were restored with ordinary npm installation and validated. No process was stopped to unlock files.

## Dependency security findings and scoped corrections

The initial npm audits found one critical vulnerable module in the frontend tree and two critical/seven moderate module findings in the service tree. Targeted transitive lockfile updates resolved all critical findings while preserving direct dependency declarations and application versions:

- `websocket-driver` 0.7.5 → 0.8.3 in both trees, with required `websocket-extensions` 0.1.4 → 0.3.0.
- Service `cross-spawn` 7.0.6 → 7.1.2 and `fast-xml-parser` 5.11.2 → 5.12.1, with their compatible transitive updates.
- Compatible service metadata/gax/transport dependencies were refreshed by the targeted npm resolution. No forced major override or direct dependency upgrade was added.

The resulting frontend audit reports **zero vulnerabilities**. The service audit reports **six moderate module findings**, no high/critical findings: `gaxios`, `gcp-metadata`, `google-gax`, `rimraf`, `glob` and `minimatch`. These include transitive advisory propagation through a nested Firestore API dependency. npm's nonbreaking audit-fix dry run proposed no changes. Do not claim all dependencies are clean or waive these findings; resolve the remaining dependency chain in a scoped follow-up before exposing the optional service to live traffic. The prepared CI uses an explicit high-severity audit failure threshold and still prints moderate findings.

Existing nonfatal build warnings remain: a statically and dynamically imported auth module, a browser chunk over 500 kB, and Node's native TypeScript/module-type notices. No warning was hidden or timeout increased to produce a pass.

## What remains unverified

The hosted Ubuntu/Windows workflow cannot run before the separately approved source push. The Cloud setup VM has not been created or connected. Windows native GUI/audio/monitor acceptance and protected-controller activation are not implied by browser or service quals. App/controller Rust source is unchanged, so the earlier 78-Rust-qual evidence is retained rather than represented as a new Rust run. No new Windows installer was built for this handoff.

The documented localStorage quota failure is **unfixed** and remains a production-update blocker. Neither this transition nor successful synthetic quals justify changing or clearing the owner's saved data.

No new application `if` statements, persistence fallbacks or runtime settings were introduced. The local handoff helper uses assertions to reject unsafe publication paths; Cloud qualification excludes exactly two named Windows-only files while preserving their mandatory Windows coverage.

Local audit-only extraction scripts branch on Git object type and detected byte patterns so binary/commit/tree data and findings are classified correctly. Those scripts remain in ignored audit output, do not run in the app and do not suppress scanner findings.
