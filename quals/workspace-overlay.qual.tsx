import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { WorkspaceOverlay } from "../src/frontend/components/WorkspaceOverlay.tsx";

let renderer: ReactTestRenderer | undefined;
afterEach(() => { act(() => renderer?.unmount()); renderer = undefined; });

test("overlay has a labelled close control, wraps visible keyboard focus, and restores the opener", () => {
  const opener = { focus: vi.fn() };
  const doc = { activeElement: opener as unknown };
  vi.stubGlobal("document", doc);
  const close = vi.fn();
  act(() => { renderer = create(<WorkspaceOverlay title="Adjust Time" onClose={close}><input /></WorkspaceOverlay>); });
  const dialog = renderer!.root.findByProps({ role: "dialog" });
  expect(dialog.props["aria-labelledby"]).toBe(renderer!.root.findByType("h2").props.id);
  expect(renderer!.root.findByType("button").props.autoFocus).toBe(true);
  const nodes = Array.from({ length: 4 }, (_, i) => ({
    hasAttribute: (name: string) => name === "disabled" && i === 2,
    getClientRects: () => i === 3 ? [] : [{}],
    focus: vi.fn(() => { doc.activeElement = nodes[i]; }),
  }));
  const press = (key: string, shiftKey = false) => {
    const preventDefault = vi.fn();
    dialog.props.onKeyDown({ key, shiftKey, preventDefault, currentTarget: { querySelectorAll: () => nodes } });
    return preventDefault;
  };
  doc.activeElement = nodes[1]; expect(press("Tab")).toHaveBeenCalledOnce(); expect(doc.activeElement).toBe(nodes[0]);
  expect(press("Tab", true)).toHaveBeenCalledOnce(); expect(doc.activeElement).toBe(nodes[1]);
  doc.activeElement = opener; press("Tab"); expect(doc.activeElement).toBe(nodes[0]);
  doc.activeElement = opener; press("Tab", true); expect(doc.activeElement).toBe(nodes[1]);
  expect(nodes[2].focus).not.toHaveBeenCalled(); expect(nodes[3].focus).not.toHaveBeenCalled();
  expect(press("a")).not.toHaveBeenCalled(); expect(close).not.toHaveBeenCalled();
  expect(press("Escape")).toHaveBeenCalledOnce(); expect(close).toHaveBeenCalledOnce();
  act(() => { renderer!.unmount(); }); renderer = undefined;
  expect(opener.focus).toHaveBeenCalledOnce();
});
