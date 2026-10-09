import { expect, test } from "vitest";
import { timer, productivity, T0, MINUTE } from "./fixtures.ts";
import { newSchoolStore, schoolEligibility, schoolSettingsChange, schoolTaskPatch, schoolAdvance, schoolGrant,
  schoolEnd, schoolUsage, schoolRecover, schoolBackup, validateSchoolStore, type SchoolInput } from "../src/frontend/utils/school-youtube.ts";

const task = () => schoolTaskPatch({ ...productivity().tasks[0], category: "School" }, { requiresYoutube: true }, 10, T0 - 10 * MINUTE);
const input = (patch: Partial<SchoolInput> = {}): SchoolInput => ({ task: task(), state: timer({ mode: "working" }), adapterUsable: true, pending: false, ...patch });
const configured = () => ({ ...newSchoolStore(), settings: { ...newSchoolStore().settings, enabled: true, blockName: "Qual YouTube" }, runtimeId: "qual-runtime" });
const grant = (minutes = 15, now = T0) => {
  const store = schoolGrant(configured(), input(), minutes, "Professor tutorial", now, "qual-pass");
  delete store.history[0].native; return store;
};

test("defaults are disabled, strict, 60 daily, 15 cooldown, 10 eligibility and fixed 15/30/45 durations", () => {
  expect(newSchoolStore().settings).toEqual({ enabled: false, blockName: "", strict: true, dailyCap: 60, cooldown: 15, eligibilityDelay: 10, durations: [15, 30, 45] });
});
test.each([
  [null, "school_task"], [{ ...task(), category: "Personal" }, "school_task"], [{ ...task(), category: "Work" }, "school_task"],
  [{ ...task(), requiresYoutube: false }, "requires_youtube"], [schoolTaskPatch({ ...task(), requiresYoutube: false }, { requiresYoutube: true }, 10, T0), "eligibility_delay"],
] as const)("ineligible task %j gives %s", (candidate, reason) => {
  expect(schoolEligibility(configured(), input({ task: candidate }), T0).reason).toBe(reason);
});
test("eligibility requires Work, usable adapter, no pending operation, enabled configuration", () => {
  expect(schoolEligibility(configured(), input(), T0).reason).toBe(null);
  expect(schoolEligibility(configured(), input({ state: timer({ mode: "breaking" }) }), T0).reason).toBe("work");
  expect(schoolEligibility(configured(), input({ adapterUsable: false }), T0).reason).toBe("adapter");
  expect(schoolEligibility(configured(), input({ pending: true }), T0).reason).toBe("pending");
  expect(schoolEligibility(newSchoolStore(), input(), T0).reason).toBe("disabled");
});
test("marking a task sets explicit eligibility; category round trip cannot bypass delay", () => {
  const marked = schoolTaskPatch({ ...task(), requiresYoutube: false }, { requiresYoutube: true }, 10, T0);
  expect(marked.youtubeEligibleAt).toBe(T0 + 10 * MINUTE);
  const work = schoolTaskPatch(marked, { category: "Work" }, 10, T0 + MINUTE);
  expect(work.requiresYoutube).toBe(false); expect(work.youtubeEligibleAt).toBe(null);
  const school = schoolTaskPatch(work, { category: "School", requiresYoutube: true }, 10, T0 + 2 * MINUTE);
  expect(school.youtubeEligibleAt).toBe(T0 + 12 * MINUTE);
});
test.each([15, 30, 45])("grant %s keeps stable ID, fixed expiry, purpose and task snapshot", minutes => {
  const s = grant(minutes); const pass = s.history[0];
  expect(pass).toMatchObject({ id: "qual-pass", taskId: task().id, taskTitle: task().title, startedAt: T0, requestedMinutes: minutes, expiresAt: T0 + minutes * MINUTE, purpose: "Professor tutorial", endedAt: null });
  expect(s.activeId).toBe("qual-pass");
  expect(() => schoolGrant(s, input(), 15, "More tutorial", T0 + MINUTE, "other")).toThrow();
});
test.each([0, 14, 60, Infinity])("arbitrary/unlimited %s duration is rejected", minutes => expect(() => grant(minutes)).toThrow());
test.each(["", " ", "a".repeat(501)])("purpose %j is rejected", purpose => expect(() => schoolGrant(configured(), input(), 15, purpose, T0, "pass")).toThrow());
test("elapsed access counts independently of task Focus and Break Wallet, split at local midnight", () => {
  const midnight = new Date(2026, 9, 2, 0).getTime();
  let s = grant(15, midnight - 5 * MINUTE);
  s.history[0].intervals = [{ startedAt: midnight - 5 * MINUTE, endedAt: midnight + 5 * MINUTE, reason: "left_work" }];
  expect(schoolUsage(s, midnight - 1)).toBeCloseTo(5, 4);
  expect(schoolUsage(s, midnight + 5 * MINUTE)).toBe(5);
  expect(input().state).toEqual(timer({ mode: "working" }));
});
test("manual end begins cooldown; a second request during cooldown is rejected", () => {
  const s = schoolEnd(grant(), "ended_manually", T0 + 5 * MINUTE);
  expect(s.history[0].endReason).toBe("ended_manually");
  expect(s.cooldownUntil).toBe(T0 + 20 * MINUTE);
  expect(schoolEligibility(s, input(), T0 + 10 * MINUTE).reason).toBe("cooldown");
  expect(() => schoolGrant(s, input(), 15, "Tutorial", T0 + 10 * MINUTE, "second")).toThrow();
});
test.each(["breaking", "paused", "tracking_paused", "off_duty"] as const)("legacy %s re-blocks without stretching the original deadline", mode => {
  const s = schoolAdvance(grant(), input({ state: timer({ mode }) }), T0 + 5 * MINUTE);
  expect(s.desired).toBe("start"); expect(s.store.activeId).toBe("qual-pass");
  expect(s.store.history[0].expiresAt).toBe(T0 + 15 * MINUTE);
  expect(schoolAdvance(s.store, input(), T0 + 10 * MINUTE).desired).toBe("stop");
  const expired = schoolAdvance(s.store, input(), T0 + 15 * MINUTE);
  expect(expired.desired).toBe("start"); expect(expired.store.history[0].endReason).toBe("expired");
});
test.each([
  [input({ task: { ...task(), id: "another" } }), "task_switched"],
  [input({ task: null }), "task_switched"],
  [input({ task: { ...task(), requiresYoutube: false } }), "task_became_ineligible"],
  [input({ task: { ...task(), category: "Work" } }), "task_became_ineligible"],
  [input({ state: timer({ mode: "off_duty", sessionEndedAt: T0 + MINUTE }) }), "left_work"],
] as const)("pass is permanently ended for %j with %s", (runtime, reason) => {
  const result = schoolAdvance(grant(), runtime, T0 + 2 * MINUTE);
  expect(result.desired).toBe("start"); expect(result.store.activeId).toBe(null); expect(result.store.history[0].endReason).toBe(reason);
});
test("remaining cap prevents oversized grants, and usage does not reset with Session end", () => {
  let s = schoolEnd(grant(45), "expired", T0 + 45 * MINUTE);
  s.history[0].intervals = [{ startedAt: T0, endedAt: T0 + 42 * MINUTE, reason: "expired" }];
  expect(schoolUsage(s, T0 + 60 * MINUTE)).toBe(42);
  expect(() => schoolGrant(s, input(), 30, "Tutorial", T0 + 60 * MINUTE, "oversized")).toThrow();
  s = schoolGrant(s, input(), 15, "Tutorial", T0 + 60 * MINUTE, "allowed"); expect(s.activeId).toBe("allowed");
});
test.each([
  ["dailyCap", 90], ["cooldown", 5], ["eligibilityDelay", 0], ["strict", false], ["durations", [15, 30, 45, 60]],
] as const)("Strict Mode delays relaxation %s=%j for 24 hours", (key, value) => {
  const s = schoolSettingsChange(configured(), { ...configured().settings, [key]: value }, "General Block", T0);
  expect(s.settings[key]).toEqual(configured().settings[key]);
  expect(s.pending).toMatchObject({ effectiveAt: T0 + 24 * 60 * MINUTE, patch: { [key]: value } });
  const roundTrip = JSON.parse(JSON.stringify(s)); validateSchoolStore(roundTrip);
  const applied = schoolAdvance(roundTrip, input(), T0 + 24 * 60 * MINUTE).store;
  expect(applied.settings[key]).toEqual(value); expect(applied.pending).toBe(null);
});
test.each([["dailyCap", 45], ["cooldown", 30], ["eligibilityDelay", 20], ["enabled", false], ["durations", [15, 30]]] as const)("stricter %s=%j is immediate", (key, value) => {
  const s = schoolSettingsChange(configured(), { ...configured().settings, [key]: value }, "General Block", T0);
  expect(s.settings[key]).toEqual(value); expect(s.pending).toBe(null);
});
test("same-name general block is rejected even before enabling School integration", () => {
  expect(() => schoolSettingsChange(newSchoolStore(), { ...newSchoolStore().settings, blockName: "General Block" }, "General Block", T0)).toThrow();
});
test("restart/backup never restores a pass; usage, cooldown, eligibility and pending settings survive", () => {
  let s = schoolSettingsChange(grant(), { ...configured().settings, dailyCap: 90 }, "General Block", T0);
  s.history[0].intervals = [{ startedAt: T0, endedAt: null, reason: null }];
  s = schoolRecover(s, "new-runtime", T0 + 7 * MINUTE);
  expect(s.activeId).toBe(null); expect(s.history[0].endReason).toBe("application_restart_recovery");
  expect(schoolUsage(s, T0 + 7 * MINUTE)).toBe(7); expect(s.cooldownUntil).toBe(T0 + 22 * MINUTE);
  expect(s.pending?.patch.dailyCap).toBe(90); expect(task().youtubeEligibleAt).toBe(T0);
  const b = schoolBackup(grant(), T0 + MINUTE); expect(b.activeId).toBe(null); expect(b.runtimeId).toBe(null);
});

test("mixed duration changes remove old options immediately while additions wait", () => {
  const s = schoolSettingsChange(configured(), { ...configured().settings, durations: [15, 60] }, "General Block", T0);
  expect(s.settings.durations).toEqual([15]); expect(s.pending?.patch.durations).toEqual([15, 60]);
  const savedAgain = schoolSettingsChange(s, { ...s.settings, ...s.pending!.patch }, "General Block", T0 + MINUTE);
  expect(savedAgain.pending?.effectiveAt).toBe(T0 + 24 * 60 * MINUTE);
});
test("cancel Strict OFF by explicitly choosing ON, without waiting for the pending change", () => {
  const pending = schoolSettingsChange(configured(), { ...configured().settings, strict: false }, "General Block", T0);
  const cancelled = schoolSettingsChange(pending, { ...pending.settings, strict: true }, "General Block", T0 + MINUTE);
  expect(cancelled.settings.strict).toBe(true); expect(cancelled.pending).toBe(null);
});
test("stricter cap/duration/delay settings can end the active pass immediately", () => {
  for (const patch of [{ dailyCap: 30 }, { durations: [15] }, { eligibilityDelay: 30 }]) {
    const initial = grant(45);
    const s = schoolSettingsChange(initial, { ...initial.settings, ...patch }, "General Block", T0 + MINUTE);
    expect(schoolAdvance(s, input(), T0 + MINUTE).store.activeId).toBe(null);
  }
});
test("turning Strict Mode off after its delay never extends the current fixed pass", () => {
  const s = schoolSettingsChange(grant(), { ...configured().settings, strict: false, dailyCap: 90 }, "General Block", T0);
  expect(s.history[0].expiresAt).toBe(T0 + 15 * MINUTE);
  const applied = schoolAdvance(s, input(), T0 + 24 * 60 * MINUTE);
  expect(applied.store.settings.strict).toBe(false); expect(applied.store.activeId).toBe(null);
});
test("legacy tasks stay untouched by unrelated edits and default to no YouTube eligibility", () => {
  const legacy = productivity().tasks[0];
  expect(schoolTaskPatch(legacy, { dueTime: "10:30" }, 10, T0)).toEqual({ ...legacy, dueTime: "10:30" });
  expect(schoolEligibility(configured(), input({ task: { ...legacy, category: "School" } }), T0).reason).toBe("requires_youtube");
});

test("increasing cooldown immediately extends a cooldown already in progress", () => {
  const ended = schoolEnd(grant(), "ended_manually", T0 + 5 * MINUTE);
  const changed = schoolSettingsChange(ended, { ...ended.settings, cooldown: 30 }, "General Block", T0 + 10 * MINUTE);
  expect(changed.cooldownUntil).toBe(T0 + 35 * MINUTE);
});

test("legacy pending task/timer source keeps an existing pass blocked until authoritative input settles", () => {
  const blocked = schoolAdvance(grant(), input({ pending: true }), T0 + MINUTE);
  expect(blocked.desired).toBe("start"); expect(blocked.store.activeId).toBe("qual-pass");
  expect(schoolAdvance(blocked.store, input(), T0 + 2 * MINUTE).desired).toBe("stop");
});

test("persisted history rejects external fields and overlapping exposure intervals", () => {
  const external = grant(); Object.assign(external.history[0], { sites: ["youtube.com"] });
  expect(() => validateSchoolStore(external)).toThrow();
  const overlap = grant(); overlap.history[0].intervals = [
    { startedAt: T0, endedAt: T0 + 5 * MINUTE, reason: "left_work" },
    { startedAt: T0 + MINUTE, endedAt: null, reason: null },
  ];
  expect(() => validateSchoolStore(overlap)).toThrow();
});
