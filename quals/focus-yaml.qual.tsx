import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DEFAULT_YAML, useFocusMode, type UseFocusModeReturn } from "../src/frontend/hooks/useFocusMode.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-management.ts";
import { loadFocusYaml } from "../src/frontend/utils/focus-yaml.ts";

const rootCapture = vi.hoisted(() => ({ element: null as unknown }));
vi.mock("react-dom/client", () => ({
  createRoot: () => ({ render: (element: unknown) => { rootCapture.element = element; } }),
}));

const sections = ["header", "stats", "breakFraction", "resetSession", "history", "helpText", "footer"];
const defaults = [false, false, false, false, false, false, false];
const renderers = new Set<ReactTestRenderer>();
const listeners = new Map<string, (event: { key: string; newValue: string }) => void>();
beforeEach(() => {
  vi.stubGlobal("window", { __STUDIOKARE_USER__: null });
  vi.stubGlobal("document", { getElementById: () => ({}), documentElement: { classList: { toggle: vi.fn() } } });
  vi.stubGlobal("addEventListener", (name: string, handler: (event: { key: string; newValue: string }) => void) => listeners.set(name, handler));
  vi.stubGlobal("removeEventListener", (name: string) => listeners.delete(name));
});
afterEach(() => {
  act(() => { for (const renderer of renderers) renderer.unmount(); });
  renderers.clear();
  listeners.clear();
});

async function mountFocus(raw?: string, authenticated = false) {
  localStorage.setItem("focus_mode_enabled", "true");
  const entries = raw === undefined ? [] : [["focus_mode_config", raw]];
  entries.forEach(([key, value]) => localStorage.setItem(key, value));
  vi.stubGlobal("window", { __STUDIOKARE_USER__: authenticated ? { id: "local-qual", email: "qual@example.invalid" } : null });
  let focus!: UseFocusModeReturn;
  function Harness() { focus = useFocusMode(); return null; }
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(<Harness />); });
  renderers.add(renderer);
  return {
    value: () => focus,
    visibility: () => sections.map(section => focus.isVisible(section)),
    unmount: () => { act(() => renderer.unmount()); renderers.delete(renderer); },
  };
}

async function mountSettings() {
  await import("../src/frontend/settings.tsx");
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(rootCapture.element as React.ReactElement); });
  renderers.add(renderer);
  const focus = () => renderer.root.findAllByType("section").find(section => section.findAllByType("h2").some(heading => heading.children.join("") === "Focus Mode"))!;
  return {
    yaml: () => focus().findByType("textarea").props.value as string,
    save: async (raw: string) => {
      act(() => { focus().findByType("textarea").props.onInput({ target: { value: raw } }); });
      await act(async () => { await focus().findByType("button").props.onClick(); });
    },
    feedback: () => focus().findAllByType("span").map(span => span.children.join("")).join(""),
  };
}

const syntax = [
  { name: "generated defaults", raw: DEFAULT_YAML, visible: defaults },
  { name: "block mapping and missing sections", raw: "sections:\n  header: true\n  stats: false\n", visible: [true, false, true, true, true, true, true] },
  { name: "flow mapping", raw: "sections: { header: true, stats: false }", visible: [true, false, true, true, true, true, true] },
  { name: "JSON document", raw: '{"sections":{"header":true,"stats":false}}', visible: [true, false, true, true, true, true, true] },
  { name: "comments and CRLF", raw: "# Configuratio\r\nsections:\r\n  header: true # Visibile\r\n  stats: false\r\n", visible: [true, false, true, true, true, true, true] },
  { name: "case variants of boolean", raw: "sections: { header: True, stats: FALSE, footer: False }", visible: [true, false, true, true, true, true, false] },
  { name: "quoted strings are not booleans", raw: 'sections: { header: "false", stats: \'false\', footer: "true" }', visible: [true, true, true, true, true, true, true] },
  { name: "YAML 1.1 yes/no/on/off remain strings", raw: "sections: { header: no, stats: off, footer: yes }", visible: [true, true, true, true, true, true, true] },
  { name: "null values do not hide sections", raw: "sections: { header: null, stats: ~, footer: }", visible: [true, true, true, true, true, true, true] },
  { name: "unknown fields and block text", raw: "sections: { header: true, stats: false, futurum: false }\nnotes: |\n  1_000 false\n  lineae\n", visible: [true, false, true, true, true, true, true] },
  { name: "anchors and aliases", raw: "hidden: &hidden false\nsections: { header: true, stats: *hidden }", visible: [true, false, true, true, true, true, true] },
  { name: "mapping merge and explicit override", raw: "base: &base { header: false, stats: false }\nsections:\n  <<: *base\n  header: true\n", visible: [true, false, true, true, true, true, true] },
  { name: "merge sequence precedence", raw: "first: &first { header: true, stats: false }\nsecond: &second { header: false, footer: false }\nsections: { <<: [*first, *second] }", visible: [true, false, true, true, true, true, false] },
  { name: "explicit standard tags", raw: "sections: !!map { header: !!bool true, stats: !!bool false, footer: !!str false }", visible: [true, false, true, true, true, true, true] },
  { name: "document markers and directive", raw: "%YAML 1.2\n---\nsections: { header: true, stats: false }\n...\n", visible: [true, false, true, true, true, true, true] },
  { name: "empty mapping", raw: "sections: {}", visible: [true, true, true, true, true, true, true] },
  { name: "previously accepted array", raw: "sections: [false, true]", visible: [true, true, true, true, true, true, true] },
  { name: "standard tags in optional fields", raw: "sections: { header: true, stats: false }\ndate: !!timestamp 2026-10-01\nbytes: !!binary SGVsbG8=\npairs: !!pairs [{ a: 1 }]\nordered: !!omap [{ a: 1 }, { b: 2 }]\nset: !!set { a: null }", visible: [true, false, true, true, true, true, true] },
];
const numeric = [
  "1_000", "-1_000", "+1_000", "0_0", "0b1_0", "0o1_0", "0xA_B",
  "1_2.3_4", ".1_2", "1_2e3", "1e1_0", "'1_000'", "!!str 1_000",
  "!!int 1_000", "!!int -1_000", "!!int 0b1_0", "!!int 0o1_0", "!!int 0xA_B",
  "!!float 1_2.3_4", "!!float .1_2", "!!float 1_2e3", "!!float 1_.0",
  "0", "1.5", "1e3", "0x10", ".inf", ".nan", "1_", "_1",
];
const invalid = [
  "", "sections: [", "sections: { stats: true, stats: false }",
  "sections: {}\n---\nsections: {}", "sections: !ignotum false",
  "sections: !!js/function 'function(){}'", "textus", "[]", "{}",
  "sections: false", "sections: null", "sections: 0",
  "sections: { header: !!int 1_ }", "sections: { header: !!float 1e1_0 }",
];

describe("Focus Mode YAML used by the active editor and hook", () => {
  test.each(syntax)("$name saves verbatim and controls visibility", async ({ raw, visible }) => {
    const settings = await mountSettings();
    await settings.save(raw);
    expect(settings.feedback()).toBe("Saved");
    expect(localStorage.getItem("focus_mode_config")).toBe(raw);
    expect(JSON.parse(localStorage.getItem("jeqqi.preferences")!)).toEqual({ focus_mode_config: raw });
    const app = await mountFocus();
    expect(app.value().rawYaml).toBe(raw);
    expect(app.visibility()).toEqual(visible);
  });

  test.each(numeric)("numeric scalar %s preserves saving and visibility", async scalar => {
    const raw = `sections: { header: ${scalar}, stats: false }\nmetadata: ${scalar}\n`;
    const settings = await mountSettings();
    await settings.save(raw);
    expect(settings.feedback()).toBe("Saved");
    expect(localStorage.getItem("focus_mode_config")).toBe(raw);
    const app = await mountFocus();
    expect(app.value().rawYaml).toBe(raw);
    expect(app.visibility()).toEqual([true, false, true, true, true, true, true]);
  });

  test.each(invalid)("invalid document %j cannot overwrite a saved configuration", async raw => {
    localStorage.setItem("focus_mode_config", DEFAULT_YAML);
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ focus_mode_config: DEFAULT_YAML }));
    const settings = await mountSettings();
    expect(settings.yaml()).toBe(DEFAULT_YAML);
    await settings.save(raw);
    expect(settings.feedback()).not.toBe("Saved");
    expect(localStorage.getItem("focus_mode_config")).toBe(DEFAULT_YAML);
    expect(JSON.parse(localStorage.getItem("jeqqi.preferences")!).focus_mode_config).toBe(DEFAULT_YAML);
    const app = await mountFocus(raw);
    expect(app.visibility()).toEqual(defaults);
  });

  test("the editor generates the same defaults used by the hook", async () => {
    const settings = await mountSettings();
    expect(settings.yaml()).toBe(DEFAULT_YAML);
    const app = await mountFocus();
    expect(app.visibility()).toEqual(defaults);
    expect(app.value().rawYaml).toBe(DEFAULT_YAML);
    act(() => { app.value().toggle(); });
    expect(app.visibility()).toEqual(sections.map(() => true));
    expect(localStorage.getItem("focus_mode_enabled")).toBe("false");
  });

  test("authenticated preferences load locally and preserve extra tagged numeric fields", async () => {
    const raw = "sections: { header: true, stats: false }\nmetadata: !!int 1_000\n";
    localStorage.setItem("jeqqi.preferences", JSON.stringify({ focus_mode_config: raw }));
    const app = await mountFocus(undefined, true);
    expect(app.value().rawYaml).toBe(raw);
    expect(app.visibility()).toEqual([true, false, true, true, true, true, true]);
    expect(localStorage.getItem("focus_mode_config")).toBe(raw);
  });

  test("storage updates apply a new config, retain the last valid config on errors, and toggle visibility", async () => {
    const app = await mountFocus(DEFAULT_YAML);
    const raw = "sections: { header: true, stats: false }\nmetadata: !!float 1_2.3_4";
    act(() => { listeners.get("storage")!({ key: "focus_mode_config", newValue: raw }); });
    expect(app.visibility()).toEqual([true, false, true, true, true, true, true]);
    expect(app.value().rawYaml).toBe(raw);
    act(() => { listeners.get("storage")!({ key: "focus_mode_config", newValue: "sections: [" }); });
    expect(app.visibility()).toEqual([true, false, true, true, true, true, true]);
    act(() => { listeners.get("storage")!({ key: "focus_mode_enabled", newValue: "false" }); });
    expect(app.visibility()).toEqual(sections.map(() => true));
  });

  test("backup and reload preserve original numeric YAML text and visibility", async () => {
    const raw = "sections: { header: true, stats: false }\nmetadata: !!int 1_000\n";
    const settings = await mountSettings();
    await settings.save(raw);
    localStorage.setItem("focus_mode_enabled", "true");
    const backup = JSON.stringify(createFullBackup());
    localStorage.clear();
    restoreFullBackup(backup);
    expect(localStorage.getItem("focus_mode_config")).toBe(raw);
    const app = await mountFocus();
    expect(app.visibility()).toEqual([true, false, true, true, true, true, true]);
    app.unmount();
    const reloaded = await mountFocus();
    expect(reloaded.value().rawYaml).toBe(raw);
    expect(reloaded.visibility()).toEqual([true, false, true, true, true, true, true]);
  });
});

describe("Focus YAML schema retains patched parser protections", () => {
  test("merging __proto__ cannot change the result prototype", () => {
    const parsed = loadFocusYaml("base: &base { __proto__: { polluted: true } }\nsections: { <<: *base, header: true }") as { sections: Record<string, unknown> };
    expect(Object.getPrototypeOf(parsed.sections)).toBe(Object.prototype);
    expect(parsed.sections.polluted).toBeUndefined();
    expect(Object.hasOwn(parsed.sections, "__proto__")).toBe(true);
    expect(parsed.sections.header).toBe(true);
    expect(Object.prototype).not.toHaveProperty("polluted");
  });

  test("the merge sequence limit remains 100 sources", () => {
    const raw = (count: number) => `sections: { <<: [${Array(count).fill("{}").join(",")}], stats: false }`;
    expect(loadFocusYaml(raw(100))).toEqual({ sections: { stats: false } });
    expect(() => loadFocusYaml(raw(101))).toThrow(/abnormal merge sequence size/);
  });

  test("the total merge-key budget remains enabled", () => {
    const base = Array.from({ length: 100 }, (_, index) => `k${index}: true`).join(",");
    const raw = `base: &base { ${base} }\nsections: { header: true }\nmetadata: [${Array(101).fill("{ <<: *base }").join(",")}]`;
    expect(() => loadFocusYaml(raw)).toThrow(/maxTotalMergeKeys/);
  });

  test("empty sources count toward the merge budget", () => {
    const group = `{ <<: [${Array(100).fill("{}").join(",")}] }`;
    const raw = `sections: { header: true }\nmetadata: [${Array(101).fill(group).join(",")}]`;
    expect(() => loadFocusYaml(raw)).toThrow(/maxTotalMergeKeys/);
  });

  test("the parser nesting limit remains enabled", () => {
    const raw = `sections: { header: true }\nmetadata: ${"[".repeat(105)}0${"]".repeat(105)}`;
    expect(() => loadFocusYaml(raw)).toThrow(/maxDepth/);
  });

  test("ordered maps retain unique-key validation", () => {
    const raw = `sections: { header: true }\nmetadata: !!omap [${Array.from({ length: 32 }, (_, index) => `{ k${index}: ${index} }`).join(",")}]`;
    expect((loadFocusYaml(raw) as { metadata: unknown[] }).metadata).toHaveLength(32);
    expect(() => loadFocusYaml("sections: {}\nmetadata: !!omap [{ a: 1 }, { a: 2 }]")).toThrow(/cannot resolve/);
  });
});
