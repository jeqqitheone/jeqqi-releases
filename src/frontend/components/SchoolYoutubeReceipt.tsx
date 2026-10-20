import { useDevFeatures } from "../utils/dev-presentation.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import type { SchoolStatus } from "../utils/school-youtube-controller.ts";

export function SchoolYoutubeReceipt({ status, dev }: { status: SchoolStatus; dev: boolean }) {
  const devVisible=useDevFeatures();
  const { request, store } = status;
  const result = request?.result;
  const outcome = result == null ? "Pending" : ({
    start: !result.success ? "Could not start block" : result.mock ? "Start simulated" : "Start process exited 0",
    stop: !result.success ? "Could not stop block" : result.mock ? "Stop simulated" : "Stop process exited 0",
    grant_delay_break: !result.success ? "Could not continue access" : result.mock ? "Grant simulated" : "Grant process exited 0",
    revoke_delay_break: !result.success ? "Could not revoke native break" : result.mock ? "Revoke simulated" : "Revoke process exited 0",
  })[request!.action];
  const args = result?.dispatch?.args;
  return <div className="school-youtube-receipt" aria-live="polite" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-r-2958a3" : undefined}>
    <div data-layout-id={layoutEditingBuild ? "school-youtube-last-command-04d9d9" : undefined}>Last command: {request === null ? "—" : `${outcome} · ${JSON.stringify(request.blockName)}`}{result?.mock && " · Simulated"}</div>
    <small data-layout-id={layoutEditingBuild ? "school-youtube-external-block-s-022389" : undefined}>External block state: Unverified. A successful process exit does not verify the external block state.</small>
    {dev && devVisible && <details className="school-youtube-dispatch" data-layout-id={layoutEditingBuild ? "school-youtube-school-youtube-d-a700e8" : undefined}><summary data-layout-id={layoutEditingBuild ? "school-youtube-school-you-tube-42c905" : undefined}>School YouTube Dev diagnostics</summary>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-school-you-tube-c8108c" : undefined}>School YouTube configured block: <code data-layout-id={layoutEditingBuild ? "school-youtube-code-c90bfc" : undefined}>{JSON.stringify(store.settings.blockName)}</code></div>
      {store.pending?.patch.blockName !== undefined && <div data-layout-id={layoutEditingBuild ? "school-youtube-pending-block-na-e4db85" : undefined}>Pending block name: <code data-layout-id={layoutEditingBuild ? "school-youtube-code-5c8b67" : undefined}>{JSON.stringify(store.pending.patch.blockName)}</code> · Effective: {new Date(store.pending.effectiveAt).toLocaleString()}</div>}
      <div data-layout-id={layoutEditingBuild ? "school-youtube-requested-action-a1bf9c" : undefined}>Requested action: {request?.action.toUpperCase() ?? "—"}</div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-pass-id-ff8715" : undefined}>Pass ID: {request?.passId ?? "—"}</div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-slice-number-d79d0f" : undefined}>Slice number: {request?.slice ?? "—"}</div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-attempt-id-b067b2" : undefined}>Attempt ID: {request?.attemptId ?? "—"}</div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-adapter-mode-d1c26e" : undefined}>Adapter mode: {request === null ? "—" : result && result.dispatch === undefined ? "UNKNOWN" : (result?.mock ?? request.mock) ? "MOCK" : "REAL"}{request && result == null && " (requested)"}</div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-target-block-arg-749cda" : undefined}>Target block argument: <code data-layout-id={layoutEditingBuild ? "school-youtube-code-59ae74" : undefined}>{request === null ? "—" : JSON.stringify(request.blockName)}</code></div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-process-argument-280077" : undefined}>Process arguments: <code data-layout-id={layoutEditingBuild ? "school-youtube-code-b1315a" : undefined}>{result == null ? "Pending" : args === undefined ? "No native receipt" : args === null ? "No process dispatched" : JSON.stringify(args)}</code></div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-exit-code-a4ad92" : undefined}>Exit code: {result?.exitCode ?? "—"}</div>
      <div data-layout-id={layoutEditingBuild ? "school-youtube-error-f54b6b" : undefined}>Error: {result?.error ?? "—"}</div>
      <small data-layout-id={layoutEditingBuild ? "school-youtube-arguments-come-f-fce82f" : undefined}>Arguments come from the native process attempt. A spawn failure or timeout does not confirm execution.</small>
    </details>}
  </div>;
}
