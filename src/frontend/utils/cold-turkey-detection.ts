import type { ColdTurkeyInfo } from "./cold-turkey-adapter.ts";

export function coldTurkeyDetection(info: ColdTurkeyInfo | null, failure: string | null, native: boolean): { title: string; detail: string | null } {
  const problem = failure ?? info?.error ?? null;
  const errors: Array<[boolean, string]> = [
    [/\b(?:not allowed|permission denied|access denied)\b/i.test(problem ?? ""), "Cold Turkey detection permission was denied."],
    [/\bCommand\b.*\bnot found\b/i.test(problem ?? ""), "Cold Turkey detection command is unavailable."],
    [true, "Cold Turkey detection failed."],
  ];
  const outcomes: Array<[boolean, { title: string; detail: string | null }]> = [
    [!native, { title: "Native Cold Turkey detection is unavailable in browser preview.", detail: "Use isolated J.E.Q.Q.I. Dev to check the installed application. Browser commands remain simulated." }],
    [failure !== null, { title: errors.find(([matches]) => matches)![1], detail: failure }],
    [info === null, { title: "Checking Cold Turkey installation…", detail: null }],
    [info?.executable !== null && info?.executable !== undefined, { title: "Cold Turkey detected", detail: problem }],
    [info?.error === "missing", { title: "Cold Turkey not detected", detail: "The Cold Turkey executable was not found." }],
    [true, { title: errors.find(([matches]) => matches)![1], detail: problem ?? "Native detection returned no executable or error." }],
  ];
  return outcomes.find(([matches]) => matches)![1];
}
