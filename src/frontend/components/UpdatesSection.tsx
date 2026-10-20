import { layoutEditingBuild } from "../utils/layout-tags.ts";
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
    <section id="updates" className="bg-white rounded-lg border border-gray-200 p-6" aria-labelledby="updates-title" data-layout-id={layoutEditingBuild ? "updates-section-p-6-fbdeca" : undefined}>
      <h2 id="updates-title" className="text-lg font-semibold mb-2" data-layout-id={layoutEditingBuild ? "updates-section-updates-573b2f" : undefined}>Updates</h2>
      <p className="text-sm mb-3" data-layout-id={layoutEditingBuild ? "updates-section-current-version-0e7c50" : undefined}>Current version: <strong data-layout-id={layoutEditingBuild ? "updates-section-strong-8c1726" : undefined}>{state.info?.version ?? "—"}</strong></p>
      <p role="status" aria-live="polite" className="text-sm mb-3" data-layout-id={layoutEditingBuild ? "updates-section-p-79625b" : undefined}>{statuses[state.status]}{disabledMessages[state.info?.availability ?? "ready"]}</p>
      {hasOffer && <div className="space-y-2 mb-3" data-layout-id={layoutEditingBuild ? "updates-section-div-619976" : undefined}>
        <p className="text-sm" data-layout-id={layoutEditingBuild ? "updates-section-new-version-4721aa" : undefined}>New version: <strong data-layout-id={layoutEditingBuild ? "updates-section-strong-4e2979" : undefined}>{state.availableVersion}</strong></p>
        {state.notes.length > 0 && <div data-layout-id={layoutEditingBuild ? "updates-section-div-e0ef79" : undefined}><h3 className="text-sm font-semibold" data-layout-id={layoutEditingBuild ? "updates-section-release-notes-ae6844" : undefined}>Release notes</h3><p className="text-sm whitespace-pre-wrap break-words" data-layout-id={layoutEditingBuild ? "updates-section-whitespace-pre-w-1b31c3" : undefined}>{state.notes}</p></div>}
        <p className="text-sm" data-layout-id={layoutEditingBuild ? "updates-section-j-e-q-q-i-will-c-5384d2" : undefined}>J.E.Q.Q.I. will close while the update is installed.</p>
      </div>}
      {state.status === "downloading" && <div className="mb-3" data-layout-id={layoutEditingBuild ? "updates-section-div-71c1f5" : undefined}>
        <progress className="w-full" max={100} value={state.percent ?? undefined} aria-label="Downloading update…"  data-layout-id={layoutEditingBuild ? "updates-section-downloading-upda-1b059e" : undefined}/>
        {state.percent !== null && <p className="text-sm" data-layout-id={layoutEditingBuild ? "updates-section-304cbb" : undefined}>{state.percent}%</p>}
      </div>}
      {state.errorPhase !== null && <p role="alert" className="text-sm text-red-600 mb-3" data-layout-id={layoutEditingBuild ? "updates-section-p-a43a3b" : undefined}>{errors[state.errorPhase]}</p>}
      <div className="flex flex-wrap gap-2" data-layout-id={layoutEditingBuild ? "updates-section-flex-wrap-fbd1fd" : undefined}>
        <button type="button" className={controls} disabled={!ready || busy} onClick={() => service?.check()} data-layout-id={layoutEditingBuild ? "updates-section-check-for-update-db9d65" : undefined}>Check for Updates</button>
        {hasOffer && <>
          <button type="button" className={`${controls} bg-blue-600 text-white`} disabled={!ready || !available} onClick={() => service?.install()} data-layout-id={layoutEditingBuild ? "updates-section-update-now-8fed1e" : undefined}>Update Now</button>
          <button type="button" className={controls} disabled={!available} onClick={() => service?.later()} data-layout-id={layoutEditingBuild ? "updates-section-later-ebf463" : undefined}>Later</button>
        </>}
        {state.status === "error" && <button type="button" className={controls} onClick={() => service?.retry()} data-layout-id={layoutEditingBuild ? "updates-section-retry-6928a0" : undefined}>Retry</button>}
      </div>
    </section>
  );
}
