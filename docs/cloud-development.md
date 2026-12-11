# Private GitHub and Codex Cloud handoff

This is a local preparation, not publication approval. No GitHub repository, push, Cloud environment, Firebase deployment or Windows release was created by this task. Keep the existing Windows installation and all profiles local.

## Publish the complete source only after owner approval

Create a new **private, empty** GitHub repository, for example `jeqqi-source`. Do not initialize it with a README, license or gitignore. Do not use `jeqqitheone/jeqqi-releases`, which is the updater's asset repository. Enable two-factor authentication and grant the ChatGPT GitHub connection access only to this source repository. Review GitHub Actions permissions before the first push; the prepared automatic workflow builds unsigned review artifacts and does not install them.

The following commands are instructions for the later approved publication. Replace `YOUR_GITHUB_OWNER` with the actual owner. Run from this existing repository, not from the review-copy folder. Git Credential Manager should handle GitHub authentication; never put a token in a remote URL or command.

```powershell
Set-Location 'C:\Users\jabib\Documents\thirdTimerDesktop'
git status --short
git remote -v
node scripts/prepare-cloud-handoff.mts
git add --all
git diff --cached --check
git diff --cached --stat
git status --short
```

Inspect the staged source before committing. Confirm there are no profiles, `.env.web.local`, credentials, backups, local audit outputs or build artifacts. The obsolete `codex-changes.diff` has been untracked while its local file and historical versions remain intact. The owner-specific Notion discovery receipt is excluded in the shared gitignore as well as the old local exclusion. Synthetic fixtures and required application audio/icons remain source assets.

```powershell
git commit -m 'Preserve accumulated v0.1.16 development and prepare private cloud workflow'
git remote add origin 'https://github.com/YOUR_GITHUB_OWNER/jeqqi-source.git'
git push -u origin master
git push origin --all
git ls-remote --heads origin
```

Run `remote add` once; inspect an existing `origin` before changing it. The second push preserves all 15 audited local branches. There were no tags at inspection; do not create a release tag. Do not use `--mirror`, force-push, overwrite an unrelated repository or push source to `releases`. Compare remote branch tips with `git for-each-ref refs/heads/` after publishing. Preserve the local original-history bundle and its manifest; do not push that bundle as a repository file. New commits or files created after the audit require another scan before uploading them.

## Configure Codex Cloud

Current official guidance supports **Work in → Cloud → Select environment → Create environment**, or **Settings → Codex Cloud → Environments → Create environment**. Connect GitHub when prompted and choose the new private source repository and `master`. Ask setup to use Node **24.22.1** and run:

```bash
bash scripts/cloud-setup.sh
npm run quals:cloud
npm run typecheck
npm run build
npm run build:web
npm --prefix cloud run quals
```

Review the actual setup report, resolve failures and publish the prepared environment for reuse. Keep its access restricted to the owner. Publishing an environment is distinct from publishing application code or Firebase Hosting. Cloud tasks and saved state do not replace committing important progress to the private source repository.

Start with package-manager network access only. npm needs `registry.npmjs.org`; Rust tooling, if used, needs the official Rust/crates download hosts. Firestore emulator quals additionally download a checksum-pinned JAR from `storage.googleapis.com` and require Java 21 or later. Do not provide Firebase administrator credentials, private signing keys, Desktop OAuth secrets, account tokens, local profiles or VPN access to the owner's computer. Ordinary development uses mocks and synthetic records without live secrets. Public browser configuration can be supplied later using `.env.web.example`; keep cloud upload disabled.

Official setup reference: [Codex Cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments). Local-only personal skills are not automatically transferred; the repository's AGENTS.md and these documents carry the durable instructions. Historical chat and ignored local artifacts are not a substitute for this handoff.

## What each validation gate proves

`npm run quals:cloud` runs the language gate and portable JavaScript quals with two workers. It explicitly excludes two Windows-dependent files: `quals/local-signature.qual.ts` builds/executes a Windows `.exe`, and `quals/work-protection-package.qual.ts` invokes Windows PowerShell packaging quals. Exclusion is a declared platform boundary, not a pass. The Windows workflow runs both through the full `quals` command, prefetching the verifier's dependencies before its intentionally offline build.

`npm run build` is the desktop **frontend** build, not a Windows binary. `npm run build:web` uses browser aliases and requires no desktop secret. `npm --prefix cloud run quals` tests the optional service core. With Java and the emulator download available, `npm --prefix cloud run quals:rules` runs synthetic Firestore access/isolation quals against `demo-jeqqi-cloud`, not the live project. Do not run Firebase deployment commands during setup.

Many historical rendered scripts hard-code headless Edge's `msedge` channel. Linux Cloud does not gain that channel merely by installing Chromium. Before using those scripts in Cloud, deliberately port browser selection and install pinned Playwright browsers/dependencies; preserve coverage and label native behavior separately. Some historical `--before` comparisons need ignored source snapshots. Do not upload original profiles or snapshots to force those checks to run. Windows CI and genuine native acceptance remain necessary for native-only behavior.

## Automated Windows builds

`.github/workflows/cloud-validation.yml` prepares Ubuntu browser validation and a separate `windows-latest` job. It uses Node 24.22.1, Rust 1.98.1, Tauri CLI 2.12.0, locked dependencies, read-only repository permissions and full-SHA Action pins. Its Windows steps include:

```powershell
cargo fetch --manifest-path tools/verify-local-signature/Cargo.toml --locked
npm.cmd run release:validate
npm.cmd run quals -- --maxWorkers=2
npm.cmd run typecheck
cargo test --manifest-path src-tauri/Cargo.toml --locked
cargo test --manifest-path controller/Cargo.toml --locked --features qualification
cargo check --manifest-path src-tauri/Cargo.toml --locked
npm.cmd run tauri:build -- --ci --config .github/tauri-ci.conf.json -- --locked
```

The CI-only configuration disables updater artifact signing without changing production identity or the real updater public key/configuration. The job never runs the app, installer, service or vendor block commands. It retains only the unsigned NSIS installer for seven days. Review GitHub Actions usage/storage limits in the private repository; a successful local YAML qual is not proof of hosted-runner success. Run **Cloud source and unsigned Windows build** manually if needed after the approved push and inspect both jobs.

The pre-existing `windows-release.yml` remains manual, tag-validated and `release-signing` environment-gated. Its outdated Node pin was corrected and Action refs pinned; it is not invoked by this transition. Leave signing secrets unset. If later enabling it, configure required environment reviewers before adding any secrets. Prefer the already established secure owner-local signing process unless separately authorized. No automatic release publication or installation is configured.

## First Cloud task

Ask Codex to read AGENTS.md and the checkpoint, run the portable baseline, and propose a QDD plan for `docs/storage-quota-startup.md`. Require synthetic large-profile fixtures, preserved accounting/rollback guarantees and no production access. The quota defect is an application storage limitation; moving development to Cloud does not repair the installed app.
