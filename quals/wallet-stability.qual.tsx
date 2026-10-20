import React from "react";
import { readFileSync } from "node:fs";
import { act, create } from "react-test-renderer";
import { expect, test } from "vitest";
import { DebtForecast } from "../src/frontend/components/EconomyNotices.tsx";

const css = readFileSync("src/frontend/style.css", "utf8");
const rule = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].trim() === selector).map(m => m[2]).join(";");

test("wallet reserves the same compact footprint for positive, zero and debt", () => {
  expect(rule(".break-wallet")).toContain("min-height: 13rem");
  expect(rule(".break-wallet")).toContain("min-width: 10.5rem");
  expect(rule(".break-wallet")).toContain("max-width: 12rem");
  expect(rule(".break-wallet")).toContain("grid-template-columns: minmax(0, 1fr)");
  expect(rule(".break-wallet")).toContain("minmax(6.3rem, 1fr)");
  expect(rule('.break-wallet[data-state="debt"]')).not.toContain("aspect-ratio");
  expect(rule(".break-wallet")).not.toMatch(/overflow\s*:\s*(hidden|clip|auto|scroll)/);
  expect(rule(".wallet-value")).toContain("white-space: nowrap");
  expect(rule(".wallet-value")).not.toContain("overflow-wrap: anywhere");
});

test("wallet controls reserve forecast space without adding empty forecast content", () => {
  expect(rule(".break-wallet > .reset-session-control")).toContain("justify-content: flex-end");
  expect(rule(".break-wallet > .reset-session-control")).toContain("min-width: 0");
  expect(rule(".working-column .timer-card")).toContain("minmax(0, 2fr) minmax(10.5rem, 1fr)");
  expect(rule(".wallet-heading")).toContain("display: flex");
  expect(rule(".wallet-reset-row")).toContain("align-items: center");
});

test.each([[-5,"30m"],[-45,"4h 30m"],[-72,"7h 12m"],[-180,"18h"],[-600,"60h"]])("large debt %s keeps four precise compact forecast rows", (balance, duration) => {
  const input = Object.freeze({ balance: balance as number, fraction: 1/6 });
  let view!: ReturnType<typeof create>;
  act(() => { view = create(<DebtForecast {...input}/>); });
  try {
    expect(view.root.findByProps({className:"debt-forecast"}).children).toHaveLength(4);
    expect(view.root.findByProps({className:"debt-forecast-duration"}).children.join("")).toBe(duration + " focused Work");
    expect(view.root.findByProps({className:"debt-forecast-ratio"}).children.join("")).toBe("Ratio: 1/6");
    expect(input).toEqual({balance, fraction:1/6});
  } finally { act(() => view.unmount()); }
});

test("Dev freeform wallet sizing is independent of its original content bounds", () => {
  const editor = readFileSync("src/frontend/utils/layout-catalog.ts", "utf8");
  expect(editor).toContain('["break-wallet", "Break Wallet", ".break-wallet", 168, 208]');
  expect(readFileSync("src/frontend/utils/freeform-dom.ts","utf8")).toContain('height:`${canvas.height}px`');
});
