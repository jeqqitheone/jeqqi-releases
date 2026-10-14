import React, { type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, describe, expect, test, vi } from "vitest";
import { TimerDisplay } from "../src/frontend/components/TimerDisplay.tsx";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { saveState } from "../src/frontend/utils/state-persistence.ts";
import { MINUTE, T0, productivity, timer } from "./fixtures.ts";

const rootCapture = vi.hoisted(() => ({ element: null as unknown }));
vi.mock("react-dom/client", () => ({
  createRoot: () => ({ render: (element: unknown) => { rootCapture.element = element; } }),
}));
vi.mock("../src/frontend/components/TimerDisplay.tsx", () => ({ TimerDisplay: () => null }));
vi.mock("../src/frontend/components/SessionStats.tsx", () => ({ SessionStatsDisplay: () => null }));
vi.mock("../src/frontend/components/ProductivityHub.tsx", () => ({ ProductivityHub: () => null }));

const history = [
  {
    id: "old-begin", type: "debt_began" as const,
    timestamp: new Date(T0 - 20 * MINUTE).toISOString(),
    metadata: { balanceMinutes: -1, ratio: 3 },
  },
  {
    id: "old-away", type: "away_started" as const,
    timestamp: new Date(T0 - 10 * MINUTE).toISOString(),
    metadata: { reason: "Food" },
  },
];
const renderers = new Set<ReactTestRenderer>();
afterEach(() => {
  act(() => { for (const renderer of renderers) renderer.unmount(); });
  renderers.clear();
});

async function mount() {
  vi.stubGlobal("window", {
    setTimeout: globalThis.setTimeout,
    location: { search: "", href: "https://local.invalid/" },
  });
  vi.stubGlobal("document", {
    getElementById: () => ({}),
    documentElement: { classList: { toggle: vi.fn() } },
  });
  vi.stubGlobal("addEventListener", vi.fn());
  vi.stubGlobal("removeEventListener", vi.fn());
  await import("../src/frontend/index.tsx");
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(rootCapture.element as React.ReactElement); });
  renderers.add(renderer);
  const display = () => renderer.root.findByType(TimerDisplay).props as ComponentProps<typeof TimerDisplay>;
  return {
    balance: () => display().savedBreakMinutes,
    notices: () => renderer.root.findAllByProps({ className: "debt-entry-toast notification" }),
    action: async (name: "onTakeBreak" | "onOffDuty" | "onResumeOffDuty" | "onResumeWork") => {
      await act(async () => { display()[name](); });
    },
    unmount: () => {
      act(() => renderer.unmount());
      renderers.delete(renderer);
    },
  };
}

async function at(minutes: number) {
  vi.setSystemTime(T0 + minutes * MINUTE - 1000);
  await act(async () => { vi.advanceTimersByTime(1000); });
}
const events = () => loadProductivity().timelineEvents;
const debtEvents = () => events().filter(event => event.type === "debt_began" || event.type === "debt_repaid");
async function seed(overrides = {}) {
  await saveState(timer({
    mode: "off_duty", savedBreakMinutes: -5, sessionStartedAt: T0 - 30 * MINUTE,
    ...overrides,
  }));
  saveProductivity(productivity({ timelineEvents: structuredClone(history) }));
}

describe("Debt events in the real App lifecycle", () => {
  test.each(["off_duty", "paused", "working", "breaking"] as const)(
    "hydrating an indebted %s timer preserves existing events", async mode => {
      await seed({
        mode,
        workStartTime: mode === "working" ? T0 : null,
        breakStartTime: mode === "breaking" ? T0 : null,
      });
      const app = await mount();
      expect(app.balance()).toBe(-5);
      expect(events().slice(0, history.length)).toEqual(history);
      expect(debtEvents()).toHaveLength(1);
    },
  );

  test("repeated reloads do not duplicate the already-open episode", async () => {
    await seed();
    for (let reload = 0; reload < 4; reload++) {
      const app = await mount();
      expect(app.balance()).toBe(-5);
      expect(events()).toEqual(history);
      app.unmount();
    }
  });

  test("backup restore onto a clean profile keeps an existing open episode unchanged", async () => {
    await seed();
    const backup = JSON.stringify(createFullBackup());
    localStorage.clear();
    restoreFullBackup(backup);
    const app = await mount();
    expect(app.balance()).toBe(-5);
    expect(events()).toEqual(history);
    app.unmount();
    await mount();
    expect(events()).toEqual(history);
  });

  test("legacy negative data without a trustworthy begin event gets no invented history", async () => {
    await seed();
    saveProductivity(productivity({ timelineEvents: [] }));
    const app = await mount();
    expect(app.balance()).toBe(-5);
    expect(events()).toEqual([]);
    app.unmount();
    await mount();
    expect(events()).toEqual([]);
  });

  test.each([0, 1])("a voluntary Break at balance %i delays debt until grace expires", async balance => {
    await seed({ mode: "working", workStartTime: T0, savedBreakMinutes: balance });
    saveProductivity(productivity());
    const app = await mount();
    await app.action("onTakeBreak");
    await at(balance + 1);
    expect(app.balance()).toBe(0);
    expect(debtEvents()).toHaveLength(0);
    await at(balance + 2);
    expect(debtEvents().map(event => event.type)).toEqual(["debt_began"]);
  });

  test.each([3, 6])("Work repayment at %i minutes emits exactly one debt_repaid", async minutes => {
    await seed({ savedBreakMinutes: -1 });
    const app = await mount();
    expect(events()).toEqual(history);
    await app.action("onResumeOffDuty");
    await at(minutes);
    expect(app.balance()).toBe(minutes / 3 - 1);
    expect(debtEvents().map(event => event.type)).toEqual(["debt_began", "debt_repaid"]);
    await at(minutes + 1);
    expect(debtEvents()).toHaveLength(2);
    expect(events().slice(0, history.length)).toEqual(history);
  });

  test("repaying legacy debt logs repayment without fabricating its missing start", async () => {
    await seed({ savedBreakMinutes: -1 });
    saveProductivity(productivity({ timelineEvents: [] }));
    const app = await mount();
    await app.action("onResumeOffDuty");
    await at(3);
    expect(app.balance()).toBe(0);
    expect(debtEvents().map(event => event.type)).toEqual(["debt_repaid"]);
    await at(4);
    expect(debtEvents()).toHaveLength(1);
  });

  test("Break starts at zero after historical debt repayment and grace survives reload", async () => {
    await seed({ savedBreakMinutes: -1 });
    const app = await mount();
    await app.action("onResumeOffDuty");
    await at(3);
    await app.action("onTakeBreak");
    await at(4);
    expect(debtEvents().map(event => event.type)).toEqual(["debt_began", "debt_repaid"]);
    await app.action("onOffDuty");
    await at(5);
    const before = events();
    app.unmount();
    const reloaded = await mount();
    expect(reloaded.balance()).toBe(0);
    expect(events()).toEqual(before);
  });
});


test.each([1, 0, -1])("restoring wallet %s with debt history never replays an entry toast", async balance => {
  await seed({savedBreakMinutes:balance});const app=await mount();expect(app.notices()).toHaveLength(0);
  await at(1);expect(app.notices()).toHaveLength(0);
});

test("live debt toast respects grace, one episode, dismissal, repayment and a later new crossing", async () => {
  await seed({mode:"working",workStartTime:T0,savedBreakMinutes:1/60});saveProductivity(productivity());
  const app=await mount();await app.action("onTakeBreak");
  await at(1/60);expect(app.balance()).toBe(0);expect(app.notices()).toHaveLength(0);
  await at(61/60);expect(app.balance()).toBe(0);expect(app.notices()).toHaveLength(0);
  await at(62/60);expect(app.balance()).toBeCloseTo(-1/60);expect(app.notices()).toHaveLength(1);
  await at(63/60);expect(app.notices()).toHaveLength(1);
  await act(async () => { vi.advanceTimersByTime(4000); await Promise.resolve(); });expect(app.notices()).toHaveLength(0);
  await app.action("onResumeWork");await at(90/60);expect(app.balance()).toBeGreaterThanOrEqual(0);expect(app.notices()).toHaveLength(0);
  await app.action("onTakeBreak");await at(160/60);expect(app.notices()).toHaveLength(1);
  expect(debtEvents().map(e=>e.type)).toEqual(["debt_began","debt_repaid","debt_began"]);
});
