/** @jsxImportSource react */
import { useEffect, useState } from "react";
import { initialUpdaterState, tauriUpdater, UpdaterService, type UpdaterBoundary } from "../utils/updater.ts";

// TODO: human review of updater copy; English phrases are supplied by the updater specification, new copy is Latin.
const statuses = {
  loading: "", idle: "", disabled: "", checking: "Checking for updates…",
  current: "J.E.Q.Q.I. is up to date.", available: "", downloading: "Downloading update…",
  installing: "Installing update… J.E.Q.Q.I. will restart.", installed: "Update installed. Reopen J.E.Q.Q.I.", error: "",
};
const disabledMessages = {
  ready: "", dev: "Updates are disabled in J.E.Q.Q.I. Dev.",
  pending: "Update configuration is incomplete: a public key and HTTPS endpoint are required.",
  browser: "Updates are available only in the installed application.",
};
const errors = {
  version: "Could not read the application version. Try again.",
  check: "Could not check for updates. Check your connection and the update endpoint, then try again.",
  download: "Could not download or verify the update. Nothing was installed. Try again.",
  install: "Could not install the update. Try again.",
  cleanup: "Could not release update resources. Try again.",
};
export function UpdatesSection({ boundary = tauriUpdater }: { boundary?: UpdaterBoundary }) {
  const [state, setState] = useState(initialUpdaterState);
  const [service, setService] = useState<UpdaterService | null>(null);
  useEffect(() => {
    const updater = new UpdaterService(boundary);
    setService(updater);
    const unsubscribe = updater.subscribe(setState);
    void updater.initialize();
    return () => { unsubscribe(); void updater.dispose(); };
  }, [boundary]);
  const busy = ["loading", "checking", "downloading", "installing", "installed"].includes(state.status);
  const ready = state.info?.availability === "ready";
  const available = state.status === "available";
  const hasOffer = state.availableVersion !== null && ["available", "downloading", "installing"].includes(state.status);
  const controls = "border border-gray-300 rounded px-3 py-2 text-sm disabled:opacity-40";
  return (
    <section id="updates" className="bg-white rounded-lg border border-gray-200 p-6" aria-labelledby="updates-title">
      <h2 id="updates-title" className="text-lg font-semibold mb-2">Updates</h2>
      <p className="text-sm mb-3">Current version: <strong>{state.info?.version ?? "—"}</strong></p>
      <p role="status" aria-live="polite" className="text-sm mb-3">{statuses[state.status]}{disabledMessages[state.info?.availability ?? "ready"]}</p>
      {hasOffer && <div className="space-y-2 mb-3">
        <p className="text-sm">New version: <strong>{state.availableVersion}</strong></p>
        {state.notes.length > 0 && <div><h3 className="text-sm font-semibold">Release notes</h3><p className="text-sm whitespace-pre-wrap break-words">{state.notes}</p></div>}
        <p className="text-sm">J.E.Q.Q.I. will close while the update is installed.</p>
      </div>}
      {state.status === "downloading" && <div className="mb-3">
        <progress className="w-full" max={100} value={state.percent ?? undefined} aria-label="Downloading update…" />
        {state.percent !== null && <p className="text-sm">{state.percent}%</p>}
      </div>}
      {state.errorPhase !== null && <p role="alert" className="text-sm text-red-600 mb-3">{errors[state.errorPhase]}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={controls} disabled={!ready || busy} onClick={() => service?.check()}>Check for Updates</button>
        {hasOffer && <>
          <button type="button" className={`${controls} bg-blue-600 text-white`} disabled={!ready || !available} onClick={() => service?.install()}>Update Now</button>
          <button type="button" className={controls} disabled={!available} onClick={() => service?.later()}>Later</button>
        </>}
        {state.status === "error" && <button type="button" className={controls} onClick={() => service?.retry()}>Retry</button>}
      </div>
    </section>
  );
}
