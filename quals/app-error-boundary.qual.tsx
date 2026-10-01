import React from "react";
import { act, create } from "react-test-renderer";
import { expect, test, vi } from "vitest";
import { AppErrorBoundary } from "../src/frontend/components/AppErrorBoundary.tsx";

test("the App Error Boundary leaves successful content intact", () => {
  let rendered!: ReturnType<typeof create>;
  act(() => { rendered = create(<AppErrorBoundary><p>Opus</p></AppErrorBoundary>); });
  expect(rendered.toJSON()).toEqual({ type: "p", props: {}, children: ["Opus"] });
  act(() => rendered.unmount());
});

test("a render exception shows its original stack and a reload control rather than an empty root", () => {
  const error = new Error("Data localia invalida sunt.");
  const reload = vi.fn();
  vi.stubGlobal("window", { location: { reload } });
  const reporting = vi.spyOn(console, "error").mockImplementation(() => {});
  const Broken = (): React.ReactElement => { throw error; };
  let rendered!: ReturnType<typeof create>;
  act(() => { rendered = create(<AppErrorBoundary><Broken /></AppErrorBoundary>); });
  expect(rendered.toJSON()).not.toBeNull();
  expect(rendered.root.findByType("pre").props.children).toBe(error.stack);
  expect(rendered.root.findByType("h1").props.children).toBe("J.E.Q.Q.I. encountered an error");
  expect(rendered.root.findByProps({ role: "alert" }).props.children).toBe("Your data has not been deleted. Reload the app to try again.");
  expect(rendered.root.findByType("button").props.children).toBe("Reload J.E.Q.Q.I.");
  expect(reporting).toHaveBeenCalled();
  act(() => rendered.root.findByType("button").props.onClick());
  expect(reload).toHaveBeenCalledOnce();
  act(() => rendered.unmount());
});
