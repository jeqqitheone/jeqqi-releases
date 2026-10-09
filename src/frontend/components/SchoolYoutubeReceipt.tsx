/** @jsxImportSource react */
import type { SchoolStatus } from "../utils/school-youtube-controller.ts";

export function SchoolYoutubeReceipt({ status, dev }: { status: SchoolStatus; dev: boolean }) {
  const { request, store } = status;
  const result = request?.result;
  const outcome = result == null ? "Pending" : ({
    start: !result.success ? "Could not start block" : result.mock ? "Start simulated" : "Start process exited 0",
    stop: !result.success ? "Could not stop block" : result.mock ? "Stop simulated" : "Stop process exited 0",
    grant_delay_break: !result.success ? "Could not continue access" : result.mock ? "Grant simulated" : "Grant process exited 0",
    revoke_delay_break: !result.success ? "Could not revoke native break" : result.mock ? "Revoke simulated" : "Revoke process exited 0",
  })[request!.action];
  const args = result?.dispatch?.args;
  return <div className="school-youtube-receipt" aria-live="polite">
    <div>Last command: {request === null ? "—" : `${outcome} · ${JSON.stringify(request.blockName)}`}{result?.mock && " · Simulated"}</div>
    <small>External block state: Unverified. A successful process exit does not verify the external block state.</small>
    {dev && <details className="school-youtube-dispatch"><summary>School YouTube Dev diagnostics</summary>
      <div>School YouTube configured block: <code>{JSON.stringify(store.settings.blockName)}</code></div>
      {store.pending?.patch.blockName !== undefined && <div>Pending block name: <code>{JSON.stringify(store.pending.patch.blockName)}</code> · Effective: {new Date(store.pending.effectiveAt).toLocaleString()}</div>}
      <div>Requested action: {request?.action.toUpperCase() ?? "—"}</div>
      <div>Pass ID: {request?.passId ?? "—"}</div>
      <div>Slice number: {request?.slice ?? "—"}</div>
      <div>Attempt ID: {request?.attemptId ?? "—"}</div>
      <div>Adapter mode: {request === null ? "—" : result && result.dispatch === undefined ? "UNKNOWN" : (result?.mock ?? request.mock) ? "MOCK" : "REAL"}{request && result == null && " (requested)"}</div>
      <div>Target block argument: <code>{request === null ? "—" : JSON.stringify(request.blockName)}</code></div>
      <div>Process arguments: <code>{result == null ? "Pending" : args === undefined ? "No native receipt" : args === null ? "No process dispatched" : JSON.stringify(args)}</code></div>
      <div>Exit code: {result?.exitCode ?? "—"}</div>
      <div>Error: {result?.error ?? "—"}</div>
      <small>Arguments come from the native process attempt. A spawn failure or timeout does not confirm execution.</small>
    </details>}
  </div>;
}
