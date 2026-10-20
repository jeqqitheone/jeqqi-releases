import React from "react";
import { act, create } from "react-test-renderer";
import { expect, test } from "vitest";
import { awayDefaults, awayReasons, validateAwayReasons } from "../src/frontend/utils/away-reasons.ts";
import { AwayReasonsSettings } from "../src/frontend/components/AwayReasonsSettings.tsx";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { productivity } from "./fixtures.ts";

test("Away reasons default without rewriting legacy data and reject blank, long or duplicate identities", () => {
  const store = productivity();
  expect(awayReasons(store).map(reason => reason.text)).toEqual(["Food", "Bathroom", "Ibadah", "Gym", "School", "Interruption", "Needed to step away"]);
  expect(store).not.toHaveProperty("awayReasons");
  for (const text of ["", "   ", "x".repeat(81), "Other", "Skip"]) {
    expect(() => validateAwayReasons([{ id: "a", text, enabled: true }])).toThrow();
  }
  expect(() => validateAwayReasons([awayDefaults()[0], awayDefaults()[0]])).toThrow();
});

test("rename, ordering, hiding, adding, restoring and backup preserve historical saved reason text", () => {
  const initial = productivity();
  initial.timelineEvents = [{ id: "away", type: "away_started", timestamp: new Date().toISOString(), metadata: { reason: "Food" } }];
  saveProductivity(initial);
  let r!: ReturnType<typeof create>;
  act(() => { r = create(<AwayReasonsSettings />); });
  const button = (label: string) => r.root.findAllByType("button").find(item => item.props["aria-label"] === label || item.props.children === label)!;
  const input = (label: string) => r.root.findByProps({ "aria-label": label });
  act(() => input("Reason Food").props.onChange({ currentTarget: { value: "Lunch" } }));
  act(() => r.root.findAllByType("form")[0].props.onSubmit({ preventDefault() {} }));
  expect(loadProductivity().awayReasons![0].text).toBe("Lunch");
  act(() => button("Move Lunch down").props.onClick());
  expect(loadProductivity().awayReasons![1].text).toBe("Lunch");
  act(() => button("Hide Lunch").props.onClick());
  expect(loadProductivity().awayReasons![1].enabled).toBe(false);
  act(() => input("New reason").props.onChange({ currentTarget: { value: "Walk" } }));
  act(() => r.root.findAllByType("form").at(-1)!.props.onSubmit({ preventDefault() {} }));
  expect(loadProductivity().awayReasons!.at(-1)!.text).toBe("Walk");
  const backup = createFullBackup();
  act(() => button("Restore defaults").props.onClick());
  expect(loadProductivity().awayReasons).toEqual(awayDefaults());
  restoreFullBackup(JSON.stringify(backup));
  expect(loadProductivity().awayReasons!.at(-1)!.text).toBe("Walk");
  expect(loadProductivity().timelineEvents).toEqual(initial.timelineEvents);
  act(() => r.unmount());
});
