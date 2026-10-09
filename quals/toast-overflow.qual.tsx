import React from "react";
import { readFileSync } from "node:fs";
import { act, create } from "react-test-renderer";
import { expect, test, vi } from "vitest";
import { Notification } from "../src/frontend/components/Notification.tsx";

const css = readFileSync(new URL("../src/frontend/style.css", import.meta.url), "utf8");
const rule = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].trim() === selector).map(match => match[2]).join(";");

test("normal completion toast wraps without a height cap or internal scroll container", async () => {
  const onClose = vi.fn();
  const message = "All actionable tasks completed. Tasks completed: 12 · 2 h 30 min focused Work";
  let r!: ReturnType<typeof create>;
  act(() => { r = create(<Notification message={message} type="success" onClose={onClose} />); });
  expect(JSON.stringify(r.toJSON())).toContain(message);
  expect(rule(".notification")).toContain("max-width: 100%");
  expect(rule(".notification")).toContain("overflow: visible");
  expect(rule(".notification")).not.toMatch(/overflow(?:-y)?:\s*(auto|scroll|hidden)|max-height:/);
  expect(rule(".notification > div > span:last-child")).toContain("min-width: 0");
  expect(rule(".notification > div > span:last-child")).toContain("white-space: normal");
  await act(async () => vi.advanceTimersByTimeAsync(3300));
  expect(onClose).toHaveBeenCalledTimes(1);
  act(() => r.unmount());
});

test("future toast media scales within its width and height instead of creating a scroller", () => {
  const media = rule(".notification img, .notification video");
  expect(media).toContain("max-width: 100%");
  expect(media).toContain("max-height: min(12rem, 25dvh)");
  expect(media).toContain("object-fit: contain");
  expect(media).toContain("height: auto");
  expect(rule(".notification-lane")).toContain("position: fixed");
});
