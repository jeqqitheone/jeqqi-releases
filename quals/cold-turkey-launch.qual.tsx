import React from "react";
import { act, create } from "react-test-renderer";
import { expect, test } from "vitest";
import { SchoolYoutubeReceipt } from "../src/frontend/components/SchoolYoutubeReceipt.tsx";
import { newSchoolStore } from "../src/frontend/utils/school-youtube.ts";
import type { SchoolStatus } from "../src/frontend/utils/school-youtube-controller.ts";

function render(action: "start" | "stop", dev = true, pending = false) {
  const receipt = { success: true, mock: false, exitCode: 0, error: null,
    dispatch: { blockName: "Qual YouTube", action, args: [`-${action}`, "Qual YouTube"] as [string, string] } };
  const status: SchoolStatus = { store: newSchoolStore(), busy: pending, ready: true, failure: null,
    lastCommand: action, receipt: pending ? null : receipt,
    request: { blockName: "Qual YouTube", action, mock: false, result: pending ? null : receipt } };
  let renderer!: ReturnType<typeof create>;
  act(() => { renderer = create(<SchoolYoutubeReceipt status={status} dev={dev} />); });
  const text = JSON.stringify(renderer.toJSON()); act(() => renderer.unmount()); return text;
}

test.each(["start", "stop"] as const)("zero-exit %s receipt describes process completion, never verified external state", action => {
  const text = render(action);
  expect(text).toContain(`${action === "start" ? "Start" : "Stop"} process exited 0`);
  expect(text).not.toContain("Start succeeded"); expect(text).not.toContain("Stop succeeded");
  expect(text).toContain("External block state: Unverified");
});

test("Dev diagnostics retain permanent provenance without investigation-only fields", () => {
  const text = render("start");
  for (const value of ["Requested action:", "START", "Adapter mode:", "REAL", "Target block argument:", "Process arguments:", "-start", "Qual YouTube", "Exit code:", "Error:"]) expect(text).toContain(value);
  for (const value of ["Native attempt ID:", "Native launch log:", "Launch trace error:"]) expect(text).not.toContain(value);
});

test("real receipts retain process-only wording outside Dev diagnostics", () => {
  const text = render("start", false);
  expect(text).not.toContain("School YouTube Dev diagnostics");
  expect(text).toContain("Start process exited 0");
  expect(text).toContain("External block state: Unverified");
});

test("pending requests cannot display an earlier process completion", () => {
  const text = render("start", true, true);
  expect(text).toContain("Pending");
  expect(text).not.toContain("Start process exited 0");
});
