import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { load } from "js-yaml";
import { expect, test } from "vitest";

interface Step { name?: string; uses?: string; run?: string; env?: Record<string, string>; with?: Record<string, unknown> }
interface Workflow { on: Record<string, unknown>; permissions: Record<string, string>; jobs: Record<string, { "runs-on": string; environment: string; steps: Step[] }> }
const text = readFileSync(new URL("../.github/workflows/windows-release.yml", import.meta.url), "utf8");
const workflow = load(text) as Workflow;
const job = workflow.jobs.candidate;
test("release candidates are manual only, environment-gated, and cannot publish or push", () => {
  expect(Object.keys(workflow.on)).toEqual(["workflow_dispatch"]);
  expect(workflow.permissions).toEqual({ contents: "read" });
  expect(job["runs-on"]).toBe("windows-latest");
  expect(job.environment).toBe("release-signing");
  expect(text).not.toMatch(/git push|gh release|GH_TOKEN|RELEASE_ASSETS_TOKEN|contents: write/);
  const checkout = job.steps.find(step => step.uses?.startsWith("actions/checkout@"))!;
  expect(checkout.with?.["persist-credentials"]).toBe(false);
  expect(checkout.with).not.toHaveProperty("repository");
});
test("the workflow's source-repository guard rejects the asset-only host before checkout", () => {
  const guard = job.steps[0];
  expect(guard.env).toEqual({ SOURCE_REPOSITORY: "${{ github.repository }}" });
  const code = guard.run!.match(/^node -e '([^']+)'$/)![1];
  expect(spawnSync(process.execPath, ["-e", code], { env: { ...process.env, SOURCE_REPOSITORY: "jeqqitheone/jeqqi-releases" } }).status).not.toBe(0);
  expect(spawnSync(process.execPath, ["-e", code], { env: { ...process.env, SOURCE_REPOSITORY: "owner/source-qual-fixture" } }).status).toBe(0);
});
test("only the signed-build step receives signing secrets and only release artifacts are staged", () => {
  const secretSteps = job.steps.filter(step => Object.keys(step.env ?? {}).some(key => key.startsWith("TAURI_SIGNING_")));
  expect(secretSteps).toHaveLength(1);
  expect(secretSteps[0].env).toEqual({
    TAURI_SIGNING_PRIVATE_KEY: "${{ secrets.TAURI_SIGNING_PRIVATE_KEY }}",
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: "${{ secrets.TAURI_SIGNING_PRIVATE_KEY_PASSWORD }}",
  });
  expect(secretSteps[0].run).toContain("--ci -- --locked");
  expect(text).toContain("node scripts/release-version.mts $env:RELEASE_TAG");
  expect(text).toContain("node scripts/updater-manifest.mts");
  const upload = job.steps.find(step => step.uses?.startsWith("actions/upload-artifact@"))!;
  expect(upload.with?.path).toBe("${{ steps.manifest.outputs.installer }}\n${{ steps.manifest.outputs.installer }}.sig\nsrc-tauri/target/release/bundle/nsis/latest.json\n");
  expect(upload.with?.["if-no-files-found"]).toBe("error");
});
