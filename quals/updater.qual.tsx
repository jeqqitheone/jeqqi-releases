import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { UpdatesSection } from "../src/frontend/components/UpdatesSection.tsx";
import { UpdaterService, type UpdateHandle, type UpdaterBoundary, type UpdaterInfo } from "../src/frontend/utils/updater.ts";

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
function fixture(availability: UpdaterInfo["availability"] = "ready") {
  const update: UpdateHandle = {
    version: "0.2.0", body: "Release notes <script>plain text</script>",
    close: vi.fn(async () => {}), download: vi.fn(async () => {}), install: vi.fn(async () => {}),
  };
  const boundary: UpdaterBoundary = {
    info: vi.fn(async () => ({ version: "0.1.10", availability })),
    check: vi.fn(async () => update),
  };
  return { update, boundary, service: new UpdaterService(boundary) };
}
const renderers = new Set<ReactTestRenderer>();
afterEach(() => { act(() => { for (const renderer of renderers) renderer.unmount(); }); renderers.clear(); });
async function mount(boundary: UpdaterBoundary) {
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(<UpdatesSection boundary={boundary} />); });
  renderers.add(renderer);
  return renderer;
}
const content = (renderer: ReactTestRenderer) => JSON.stringify(renderer.toJSON());
const applicationCopy = (renderer: ReactTestRenderer) => renderer.root
  .findAll(node => typeof node.type === "string" && node.props.className !== "text-sm whitespace-pre-wrap break-words")
  .flatMap(node => node.children.filter(child => typeof child === "string")).join(" ");
function expectEnglishUpdaterCopy(renderer: ReactTestRenderer) {
  for (const phrase of ["Versio nova", "Notae emissionis", "Renovatio instituta", "Renovationes", "Configuratio renovationum",
    "Versio applicationis", "Renovatio transferri", "Renovatio institui", "Opes renovationis", "Iterum conare"]) {
    expect(applicationCopy(renderer)).not.toContain(phrase);
  }
}
const button = (renderer: ReactTestRenderer, label: string) => renderer.root.findAllByType("button").find(node => node.children.join("") === label)!;

test.each([
  ["dev", "Updates are disabled in J.E.Q.Q.I. Dev."],
  ["pending", "Update configuration is incomplete: a public key and HTTPS endpoint are required."],
  ["browser", "Updates are available only in the installed application."],
] as const)("%s renders its English availability explanation", async (availability, explanation) => {
  const renderer = await mount(fixture(availability).boundary);
  expect(content(renderer)).toContain(explanation);
  expectEnglishUpdaterCopy(renderer);
});

test.each([
  ["version", "Could not read the application version. Try again.", []],
  ["check", "Could not check for updates. Check your connection and the update endpoint, then try again.", ["Check for Updates"]],
  ["download", "Could not download or verify the update. Nothing was installed. Try again.", ["Check for Updates", "Update Now"]],
  ["install", "Could not install the update. Try again.", ["Check for Updates", "Update Now"]],
  ["cleanup", "Could not release update resources. Try again.", ["Check for Updates", "Later"]],
] as const)("%s failure renders English error copy with Retry", async (phase, explanation, actions) => {
  const f = fixture();
  const operation = { version: f.boundary.info, check: f.boundary.check, download: f.update.download, install: f.update.install, cleanup: f.update.close }[phase];
  vi.mocked(operation).mockRejectedValueOnce(new Error("presentation qual failure"));
  const renderer = await mount(f.boundary);
  for (const action of actions) await act(async () => { await button(renderer, action).props.onClick(); });
  expect(content(renderer)).toContain(explanation);
  expect(button(renderer, "Retry")).toBeDefined();
  expectEnglishUpdaterCopy(renderer);
});

test("update offer and completed installation render English labels without changing release notes", async () => {
  const f = fixture(); f.update.body = "Release author text: Versio nova. Notae emissionis.";
  const renderer = await mount(f.boundary);
  await act(async () => { await button(renderer, "Check for Updates").props.onClick(); });
  expect(applicationCopy(renderer)).toContain("New version:");
  expect(applicationCopy(renderer)).not.toContain("Versio nova");
  expectEnglishUpdaterCopy(renderer);
  expect(renderer.root.findByType("h3").children).toEqual(["Release notes"]);
  expect(content(renderer)).toContain(f.update.body);
  await act(async () => { await button(renderer, "Update Now").props.onClick(); });
  expect(content(renderer)).toContain("Update installed. Reopen J.E.Q.Q.I.");
});

test("installed version is obtained from the boundary; mounting never checks or downloads", async () => {
  const f = fixture();
  const renderer = await mount(f.boundary);
  expect(content(renderer)).toContain("0.1.10");
  expect(f.boundary.info).toHaveBeenCalledOnce();
  expect(f.boundary.check).not.toHaveBeenCalled();
  expect(f.update.download).not.toHaveBeenCalled();
});
test("checking renders immediately and duplicate checks are ignored", async () => {
  const f = fixture(); const pending = deferred<UpdateHandle | null>();
  vi.mocked(f.boundary.check).mockReturnValue(pending.promise);
  const renderer = await mount(f.boundary);
  let work!: Promise<void>;
  await act(async () => { work = button(renderer, "Check for Updates").props.onClick(); });
  expect(content(renderer)).toContain("Checking for updates…");
  expect(button(renderer, "Check for Updates").props.disabled).toBe(true);
  await act(async () => { await button(renderer, "Check for Updates").props.onClick(); });
  expect(f.boundary.check).toHaveBeenCalledOnce();
  await act(async () => { pending.resolve(null); await work; });
  expect(content(renderer)).toContain("J.E.Q.Q.I. is up to date.");
});
test("a found update displays both versions and notes as text, with no automatic download", async () => {
  const f = fixture(); const renderer = await mount(f.boundary);
  await act(async () => { await button(renderer, "Check for Updates").props.onClick(); });
  expect(content(renderer)).toContain("0.1.10"); expect(content(renderer)).toContain("0.2.0");
  expect(content(renderer)).toContain(f.update.body);
  expect(renderer.root.findAllByType("script")).toHaveLength(0);
  expect(content(renderer)).toContain("J.E.Q.Q.I. will close while the update is installed.");
  expect(button(renderer, "Update Now").props.disabled).toBe(false);
  expect(f.update.download).not.toHaveBeenCalled();
});
test("Later closes once and Check → Later → Check works", async () => {
  const f = fixture(); await f.service.initialize(); await f.service.check();
  await f.service.later(); expect(f.update.close).toHaveBeenCalledOnce();
  expect(f.service.snapshot.status).toBe("idle");
  await f.service.check(); expect(f.boundary.check).toHaveBeenCalledTimes(2);
  await f.service.dispose(); expect(f.update.close).toHaveBeenCalledTimes(2);
});
test("a new check closes a previously retained update before acquiring another", async () => {
  const f = fixture(); await f.service.initialize(); await f.service.check(); await f.service.check();
  expect(f.update.close).toHaveBeenCalledOnce();
  expect(f.boundary.check).toHaveBeenCalledTimes(2); await f.service.dispose();
});
test.each(["offline", "endpoint unavailable", "malformed response"])("check error %s stays local and Retry succeeds", async error => {
  const f = fixture(); vi.mocked(f.boundary.check).mockRejectedValueOnce(new Error(error));
  const renderer = await mount(f.boundary);
  await act(async () => { await button(renderer, "Check for Updates").props.onClick(); });
  expect(renderer.root.findAllByProps({ role: "alert" })).toHaveLength(1);
  await act(async () => { await button(renderer, "Retry").props.onClick(); });
  expect(content(renderer)).toContain("0.2.0");
});
test.each(["invalid signature", "download failed"])("%s prevents install and Retry rechecks after closing the resource", async error => {
  const f = fixture(); vi.mocked(f.update.download).mockRejectedValueOnce(new Error(error));
  await f.service.initialize(); await f.service.check(); await f.service.install();
  expect(f.service.snapshot.status).toBe("error"); expect(f.service.snapshot.errorPhase).toBe("download");
  expect(f.update.install).not.toHaveBeenCalled();
  await f.service.check(); expect(f.update.close).toHaveBeenCalledOnce();
  expect(f.service.snapshot.status).toBe("available"); await f.service.dispose();
});
test("install errors retain an error state and close downloaded bytes through Update.close", async () => {
  const f = fixture(); vi.mocked(f.update.install).mockRejectedValueOnce(new Error("install failed"));
  await f.service.initialize(); await f.service.check(); await f.service.install();
  expect(f.service.snapshot.errorPhase).toBe("install");
  await f.service.dispose(); expect(f.update.close).toHaveBeenCalledOnce();
});
test("known download length yields real percentages, throttles duplicate percentages, and installs with supported restart", async () => {
  const f = fixture(); const downloading = deferred<void>(); const installing = deferred<void>();
  let events!: Parameters<UpdateHandle["download"]>[0];
  vi.mocked(f.update.download).mockImplementation(async callback => { events = callback; await downloading.promise; });
  vi.mocked(f.update.install).mockReturnValue(installing.promise);
  await f.service.initialize(); await f.service.check();
  const observe = vi.fn(); f.service.subscribe(observe);
  const work = f.service.install();
  events({ event: "Started", data: { contentLength: 1000 } });
  events({ event: "Progress", data: { chunkLength: 420 } });
  expect(f.service.snapshot.percent).toBe(42);
  const renders = observe.mock.calls.length;
  for (let i = 0; i < 9; i++) events({ event: "Progress", data: { chunkLength: 1 } });
  expect(observe).toHaveBeenCalledTimes(renders);
  await f.service.install(); expect(f.update.download).toHaveBeenCalledOnce();
  downloading.resolve(); await Promise.resolve(); await Promise.resolve();
  expect(f.service.snapshot.status).toBe("installing");
  expect(f.update.install).toHaveBeenCalledWith({ restartAfterInstall: true });
  installing.resolve(); await work; expect(f.update.close).toHaveBeenCalledOnce();
});
test.each([undefined, 0])("length %s gives indeterminate UI with no fabricated percentage", async length => {
  const f = fixture(); const pending = deferred<void>();
  vi.mocked(f.update.download).mockImplementation(async events => {
    events({ event: "Started", data: { contentLength: length } });
    events({ event: "Progress", data: { chunkLength: 42 } }); await pending.promise;
  });
  const renderer = await mount(f.boundary);
  await act(async () => { await button(renderer, "Check for Updates").props.onClick(); });
  let work!: Promise<void>;
  await act(async () => { work = button(renderer, "Update Now").props.onClick(); });
  expect(renderer.root.findByType("progress").props.value).toBeUndefined();
  expect(button(renderer, "Update Now").props.disabled).toBe(true);
  await act(async () => { pending.resolve(); await work; });
});
test.each(["dev", "pending", "browser"] as const)("%s cannot check, download or install even by calling the service directly", async availability => {
  const f = fixture(availability); await f.service.initialize(); await f.service.check(); await f.service.install();
  expect(f.boundary.check).not.toHaveBeenCalled(); expect(f.update.download).not.toHaveBeenCalled();
  expect(f.update.install).not.toHaveBeenCalled();
  const renderer = await mount(f.boundary);
  expect(button(renderer, "Check for Updates").props.disabled).toBe(true);
});
test("unmount while checking closes the late resource without publishing or downloading", async () => {
  const f = fixture(); const pending = deferred<UpdateHandle | null>();
  vi.mocked(f.boundary.check).mockReturnValue(pending.promise);
  await f.service.initialize(); const work = f.service.check();
  await f.service.dispose(); pending.resolve(f.update); await work;
  expect(f.update.close).toHaveBeenCalledOnce(); expect(f.update.download).not.toHaveBeenCalled();
});
test("unmount during download waits for completion then closes without installing", async () => {
  const f = fixture(); const pending = deferred<void>(); vi.mocked(f.update.download).mockReturnValue(pending.promise);
  await f.service.initialize(); await f.service.check(); const work = f.service.install();
  await f.service.dispose(); expect(f.update.close).not.toHaveBeenCalled();
  pending.resolve(); await work; expect(f.update.install).not.toHaveBeenCalled(); expect(f.update.close).toHaveBeenCalledOnce();
});
test("mounted cleanup closes a retained resource", async () => {
  const f = fixture(); const renderer = await mount(f.boundary);
  await act(async () => { await button(renderer, "Check for Updates").props.onClick(); });
  await act(async () => { renderer.unmount(); }); renderers.delete(renderer);
  expect(f.update.close).toHaveBeenCalledOnce();
});
test("version detection failure renders a retryable local error", async () => {
  const f = fixture(); vi.mocked(f.boundary.info).mockRejectedValueOnce(new Error("native unavailable"));
  const renderer = await mount(f.boundary);
  expect(renderer.root.findAllByProps({ role: "alert" })).toHaveLength(1);
  await act(async () => { await button(renderer, "Retry").props.onClick(); });
  expect(content(renderer)).toContain("0.1.10"); expect(f.boundary.check).not.toHaveBeenCalled();
});
test("cleanup failure is visible and a subsequent check retries cleanup before checking", async () => {
  const f = fixture(); vi.mocked(f.update.close).mockRejectedValueOnce(new Error("resource close failed"));
  await f.service.initialize(); await f.service.check(); await f.service.later();
  expect(f.service.snapshot.errorPhase).toBe("cleanup"); await f.service.check();
  expect(f.update.close).toHaveBeenCalledTimes(2); expect(f.boundary.check).toHaveBeenCalledTimes(2);
  await f.service.dispose();
});

test.each([undefined, null, ""])("official nullable/absent release notes %s still offer the update", async notes => {
  const f = fixture(); (f.update as { body: unknown }).body = notes;
  await f.service.initialize(); await f.service.check();
  expect(f.service.snapshot.status).toBe("available"); expect(f.service.snapshot.notes).toBe("");
  await f.service.dispose();
});
test.each([
  { event: "Started", data: { contentLength: -1 } },
  { event: "Started", data: { contentLength: NaN } },
  { event: "Progress", data: { chunkLength: -1 } },
  { event: "Progress", data: { chunkLength: 101 } },
] as const)("invalid asynchronous progress %j is a local failure and prevents installation", async invalid => {
  const f = fixture(); const pending = deferred<void>();
  let events!: Parameters<UpdateHandle["download"]>[0];
  vi.mocked(f.update.download).mockImplementation(async callback => { events = callback; await pending.promise; });
  await f.service.initialize(); await f.service.check(); const work = f.service.install();
  events({ event: "Started", data: { contentLength: 100 } });
  expect(() => events(invalid)).not.toThrow();
  pending.resolve(); await work;
  expect(f.service.snapshot.errorPhase).toBe("download"); expect(f.update.install).not.toHaveBeenCalled();
  await f.service.dispose();
});


test("English update offer labels persist through downloading, verification and installation", async () => {
  const f = fixture(); const download = deferred<void>(); const install = deferred<void>();
  vi.mocked(f.update.download).mockImplementation(async events => {
    events({ event: "Started", data: { contentLength: 100 } });
    events({ event: "Progress", data: { chunkLength: 42 } });
    await download.promise;
  });
  vi.mocked(f.update.install).mockReturnValue(install.promise);
  const renderer = await mount(f.boundary);
  expect(applicationCopy(renderer)).toContain("Current version:");
  await act(async () => { await button(renderer, "Check for Updates").props.onClick(); });
  for (const label of ["New version:", "Release notes", "Update Now", "Later"]) expect(applicationCopy(renderer)).toContain(label);
  expectEnglishUpdaterCopy(renderer);
  let work!: Promise<void>;
  await act(async () => { work = button(renderer, "Update Now").props.onClick(); });
  expect(applicationCopy(renderer)).toContain("Downloading update\u2026");
  expect(renderer.root.findByType("progress").props).toMatchObject({ value: 42, "aria-label": "Downloading update\u2026" });
  expect(applicationCopy(renderer)).toContain("New version:");
  expectEnglishUpdaterCopy(renderer);
  await act(async () => { download.resolve(); });
  expect(applicationCopy(renderer)).toContain("Installing update\u2026 J.E.Q.Q.I. will restart.");
  expect(applicationCopy(renderer)).toContain("New version:");
  expectEnglishUpdaterCopy(renderer);
  await act(async () => { install.resolve(); await work; });
  expect(applicationCopy(renderer)).toContain("Update installed. Reopen J.E.Q.Q.I.");
  expectEnglishUpdaterCopy(renderer);
});
