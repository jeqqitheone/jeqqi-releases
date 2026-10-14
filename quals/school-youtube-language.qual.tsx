import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { SchoolYoutubeAccess } from "../src/frontend/components/SchoolYoutubeAccess.tsx";
import { SchoolYoutubeSettings } from "../src/frontend/components/SchoolYoutubeSettings.tsx";
import type { SchoolYoutubeRuntime } from "../src/frontend/hooks/useSchoolYoutube.ts";
import { newSchoolStore, schoolGrant, schoolEnd, schoolTaskPatch, type SchoolUnavailable, type SchoolEndReason } from "../src/frontend/utils/school-youtube.ts";
import { productivity, timer, T0, MINUTE } from "./fixtures.ts";

const LATIN = [
  "Integratio non habilitata est.",
  "Mandatum pendet; expecta.",
  "Clausuram alteram, solutam, nomine distincto configura. Tempus ad studium datum est, non Break.",
  "Test Stop utitur passu eligibili; statim accessum finit et clausuram restituit. Usus et cooldown servantur.",
  "Haec ratio impetum impedit; securitas contra mutationes voluntarias non est. Exit Cold Turkey ante mandata vera; J.E.Q.Q.I. clausuras alias non mutat.",
];
function runtime(reason: SchoolUnavailable | null = null): SchoolYoutubeRuntime {
  const store = newSchoolStore(); store.settings = { ...store.settings, enabled: true, blockName: "Qual YouTube" };
  const receipt = { success: true, mock: true, exitCode: null, error: null };
  return {
    status: { store, busy: false, ready: true, lastCommand: "start", receipt, failure: null, request: { blockName: store.settings.blockName, action: "start", mock: true, result: receipt } },
    task: schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * MINUTE),
    error: null, info: null, usable: true, dev: true, eligibility: () => ({ reason, until: null }),
    reconcile: vi.fn(async () => {}), retry: vi.fn(async () => {}), grant: vi.fn(async () => {}), end: vi.fn(async () => {}),
    canDisableReal: vi.fn(async () => true),
  };
}
function render(element: React.ReactElement): string {
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(element); });
  const result = JSON.stringify(renderer.toJSON());
  act(() => { renderer.unmount(); });
  return result;
}

test("active School source rejects every Latin string found and removes School copy-review placeholders", () => {
  const files = [
    "src/frontend/components/SchoolYoutubeAccess.tsx", "src/frontend/components/SchoolYoutubeSettings.tsx",
    "src/frontend/components/SchoolYoutubeReceipt.tsx",
    "src/frontend/hooks/useSchoolYoutube.ts", "src/frontend/utils/school-youtube.ts",
    "src/frontend/utils/school-youtube-copy.ts",
    "src/frontend/utils/school-youtube-controller.ts", "src/frontend/utils/school-youtube-runtime.ts",
    "src/frontend/components/ColdTurkeySection.tsx", "src/frontend/components/ProductivityHub.tsx", "src-tauri/src/cold_turkey.rs",
  ];
  const sources = files.map(file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8")).join("\n");
  for (const latin of LATIN) expect(sources).not.toContain(latin);
  for (const placeholder of [
    "TODO: human review of specification-provided English and the new Latin diagnostic/help copy.",
    "TODO: human review of specification-provided English and new Latin copy in School YouTube settings.",
    "TODO: human review of the School/general block-name isolation diagnostic.",
    "TODO: human review of the specification-provided Requires YouTube label.",
  ]) expect(sources).not.toContain(placeholder);
});

test.each([
  ["disabled", "School YouTube Access is disabled."], ["pending", "Please wait while School YouTube Access updates."],
  ["adapter", "Cold Turkey unavailable"], ["school_task", "Requires a School task"],
  ["requires_youtube", "This task is not marked as requiring YouTube"], ["eligibility_delay", "Available in"],
  ["work", "Start Work to use School YouTube Access"], ["active", "School Access Pass"],
  ["daily_cap", "Daily YouTube limit reached"], ["cooldown", "Cooldown:"],
] as const)("Main eligibility %s renders English", (reason, english) => {
  const text = render(<SchoolYoutubeAccess runtime={runtime(reason)} now={T0} working={true} />);
  expect(text).toContain(english); for (const latin of LATIN) expect(text).not.toContain(latin);
});

test("Settings help is English and describes native breaks and accepted manual bypass", () => {
  const text = render(<SchoolYoutubeSettings runtime={runtime()} generalName="Qual General" now={T0} />);
  for (const english of [
    "Keep this Cold Turkey block ON and locked. Set its break type to Delay, with a 5-second wait and 15-minute break.",
    "Cold Turkey can still provide its own manual break controls. J.E.Q.Q.I. cannot prevent a deliberate manual break request.",
    "This helps prevent impulsive access; it cannot prevent deliberate changes. Exit Cold Turkey before real commands. J.E.Q.Q.I. leaves other blocks unchanged.",
  ]) expect(text).toContain(english);
  for (const latin of LATIN) expect(text).not.toContain(latin);
});

test.each([
  ["expired", "Expired"], ["ended_manually", "Ended manually"], ["task_switched", "Task switched"],
  ["left_work", "Session ended"], ["task_became_ineligible", "Task became ineligible"],
  ["integration_disabled", "Integration disabled or block changed"], ["application_restart_recovery", "App restarted or reloaded"],
  ["adapter_failure", "Cold Turkey error"], ["daily_cap", "Daily limit reached"], ["settings_stricter", "Stricter settings applied"],
] as const)("history presents %s in English without changing its stored identifier", (reason: SchoolEndReason, english) => {
  const value = runtime(); const input = { task: value.task, state: timer({ mode: "working" }), adapterUsable: true, pending: false };
  value.status.store = schoolEnd(schoolGrant(value.status.store, input, 15, "Professor tutorial", T0, "qual-copy"), reason, T0 + MINUTE);
  const before = JSON.stringify(value.status.store);
  const text = render(<SchoolYoutubeSettings runtime={value} generalName="Qual General" now={T0 + MINUTE} />);
  expect(text).toContain(english); expect(JSON.stringify(value.status.store)).toBe(before);
});

test.each([
  ["missing", "Cold Turkey unavailable"], ["tray_running", "Cold Turkey must be exited from the tray"],
  ["invalid_name", "Block name is invalid."], ["discovery_failed", "Cold Turkey unavailable"],
  ["unavailable", "Cold Turkey unavailable"], ["spawn_failed", "Cold Turkey unavailable"],
  ["process_failed", "Cold Turkey setup needs attention"], ["configuration_invalid", "Cold Turkey setup needs attention"],
  ["timeout", "The command outcome is unknown; check Cold Turkey."],
] as const)("School panels show readable English for adapter diagnostic %s", (error, english) => {
  const value = runtime(); value.status.failure = { success: false, mock: true, exitCode: null, error };
  for (const element of [<SchoolYoutubeAccess runtime={value} now={T0} working={true} />, <SchoolYoutubeSettings runtime={value} generalName="Qual General" now={T0} />]) expect(render(element)).toContain(english);
  expect(value.status.failure.error).toBe(error);
});

test("user-authored Latin titles and purposes remain verbatim", () => {
  const value = runtime(); const task = { ...value.task!, title: LATIN[0] };
  value.status.store = schoolGrant(value.status.store, { task, state: timer({ mode: "working" }), adapterUsable: true, pending: false }, 15, LATIN[1], T0, "qual-user-copy");
  const text = render(<SchoolYoutubeAccess runtime={value} now={T0} working={true} />);
  expect(text).toContain(LATIN[0]); expect(text).toContain(LATIN[1]);
});

test("native setup help has an accessible focus/hover tooltip and preserves disabled legacy choices", () => {
  const value = runtime(); value.status.store.settings.durations = [15, 30, 45, 60, 90]; value.dev = false;
  let renderer!: ReactTestRenderer;
  act(() => { renderer = create(<SchoolYoutubeSettings runtime={value} generalName="Qual General" now={T0} />); });
  const info = renderer.root.findByProps({ "aria-label": "About native School YouTube breaks" });
  const tooltip = renderer.root.findByProps({ id: info.props["aria-describedby"] });
  expect(tooltip.props.role).toBe("tooltip");
  expect(tooltip.props.children).toContain("J.E.Q.Q.I. temporarily requests Cold Turkey breaks instead of turning this block off.");
  for (const minutes of [60, 90]) expect(renderer.root.findByProps({ "aria-label": `Allow ${minutes} min School YouTube pass` }).props.disabled).toBe(true);
  expect(JSON.stringify(renderer.toJSON())).not.toContain("School YouTube Dev diagnostics");
  expect(value.status.store.settings.durations).toEqual([15, 30, 45, 60, 90]);
  const css = readFileSync(new URL("../src/frontend/style.css", import.meta.url), "utf8");
  expect(css).toContain('.wallet-reset-help:hover > [role="tooltip"]');
  expect(css).toContain('.wallet-reset-help:focus-within > [role="tooltip"]');
  act(() => renderer.unmount());
});
