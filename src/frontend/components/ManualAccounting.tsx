import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import { useState } from "react";
import { createPortal } from "react-dom";
import type { TimerState } from "../../shared/types.ts";
import { formatMinutes } from "../../shared/utils.ts";
import { behaviorDate } from "../utils/behavior-days.ts";
import { breakBalanceAt } from "../utils/behavior-session.ts";
import { applyManualCommand, manualWalletDelta, manualWalletBalance, validateManualData, type ManualCommand, type ManualData, type ManualEntry } from "../utils/manual-accounting.ts";
import { parseDurationInput, type ProductivityStore } from "../utils/productivity.ts";
import { canResetWallet } from "../utils/timer-policy.ts";
import { Button } from "./Button.tsx";
import { Card } from "./Card.tsx";
import { WorkspaceOverlay } from "./WorkspaceOverlay.tsx";
import { WalletResetHelp } from "./WalletResetHelp.tsx";
import { correctionAvailable, correctSession, type CorrectionKind } from "../utils/session-corrections.ts";
import { assertLocal } from "../utils/local-records.ts";
import { planWorkAdjustment,canReverseWork } from "../utils/work-adjustments.ts";
import { refundedBreak } from "../utils/work-correction-data.ts";

type Mode = "work" | "break" | "wallet" | "subtractWork" | "subtractBreak";
type CorrectionDraft = { action: "subtract"; kind: CorrectionKind; minutes: number; note: string };
type Draft = ManualCommand | CorrectionDraft;
const correctionKinds: Partial<Record<Mode, CorrectionKind>> = { subtractWork: "work", subtractBreak: "break" };
const actions: Array<[Mode, string]> = [["work", "Add Work"], ["subtractWork", "Subtract Work"], ["break", "Add Break"], ["subtractBreak", "Subtract Break"], ["wallet", "Adjust Break Wallet"]];
const labels = { work: "Manual Work", break: "Manual Break", wallet_adjustment: "Break Wallet Adjustment", wallet_reset: "Break Wallet Reset" };
const historyLabels = { work: "Added Work", break: "Added Break", wallet_adjustment: "Adjusted Break Wallet", wallet_reset: "Reset Break Wallet" };
const amounts = (data: ManualData | null) => ({
  focus: data?.kind === "work" ? data.minutes : 0,
  rest: data?.kind === "break" ? data.minutes : 0,
  wallet: data === null ? 0 : manualWalletDelta(data),
});
const durationText = (minutes: number) => minutes === 0 ? "0m" : formatMinutes(minutes);
const signed = (minutes: number) => `${minutes > 0 ? "+" : ""}${durationText(minutes)}`;

interface Props {
  store: ProductivityStore;
  timerState: TimerState;
  now: number;
  onApply: (command: ManualCommand) => void;
  onCorrect?: (kind: CorrectionKind, minutes: number, note?: string) => void;
}

// TODO: human review of the English accounting copy authorized for this panel.
export function ManualAccounting({ store, timerState, now, onApply, onCorrect }: Props) {
  const [open, setOpen] = useState(false);
  const [editor, setEditor] = useState<{ key: string; mode: Mode; entry?: ManualEntry }>({ key: "initial", mode: "work" });
  const [deletion, setDeletion] = useState<ManualCommand | null>(null);
  const [applyError,setApplyError]=useState("");
  const nativeBalance = breakBalanceAt(timerState, now);
  const wallet = manualWalletBalance(store, nativeBalance);
  const choose = (mode: Mode, entry?: ManualEntry) => { setApplyError(""); setDeletion(null); setEditor({ key: crypto.randomUUID(), mode, entry }); };
  const apply = (command: ManualCommand) => {
    setApplyError("");
    try { onApply(command); setDeletion(null); setOpen(false); choose("work"); }
    catch(error) { setApplyError(`Correction could not be applied. ${error instanceof Error?error.message:String(error)}`); }
  };
  const correct = (kind: CorrectionKind, minutes: number, note?: string) => { onCorrect!(kind, minutes, note); setOpen(false); choose("work"); };
  return <section className="manual-accounting-control" data-layout-id={layoutEditingBuild ? "manual-accounti-manual-accountin-7f62d2" : undefined}>
    <div className="text-right" data-layout-id={layoutEditingBuild ? "manual-accounti-div-2a7bd9" : undefined}><button type="button" className="quick-adjust" onClick={() => { choose("work"); setOpen(value => !value); }} aria-expanded={open} data-layout-id={layoutEditingBuild ? "manual-accounti-quick-adjust-fb221e" : undefined}>Adjust Time</button></div>
    {open && createPortal(<WorkspaceOverlay layoutId={layoutEditingBuild ? "manual-accounti-workspace-overla-54c963" : undefined} title="Adjust Time" onClose={() => setOpen(false)}><Card className="manual-accounting-panel" layoutId={layoutEditingBuild ? "manual-accounti-manual-accountin-1acff6" : undefined}>
      <div className="adjust-time-actions" role="group" aria-label="Time adjustment action" data-layout-id={layoutEditingBuild ? "manual-accounti-time-adjustment-694a96" : undefined}>
        {actions.map(([mode, label]) => <button key={mode} type="button" className="quick-adjust" data-operation={correctionKinds[mode] === undefined ? "add" : "subtract"} aria-pressed={editor.mode === mode && deletion === null} disabled={correctionKinds[mode] !== undefined && onCorrect === undefined} onClick={() => choose(mode)} data-layout-context={layoutEditingBuild ? mode : undefined} data-layout-id={layoutEditingBuild ? "manual-accounti-quick-adjust-2fbaf1" : undefined}>{label}</button>)}
      </div>
      {deletion === null ? <ManualEditor key={editor.key} store={store} timerState={timerState} now={now} wallet={wallet} nativeBalance={nativeBalance} mode={editor.mode} entry={editor.entry} onApply={apply} onCorrect={correct} /> :
        <ManualPreview command={deletion} store={store} wallet={wallet} nativeBalance={nativeBalance} onConfirm={() => apply(deletion)} onCancel={() => setDeletion(null)} />}
      {applyError&&<p role="alert" className="text-sm text-red-600" data-layout-id={layoutEditingBuild ? "manual-accounti-p-40f6d3" : undefined}>{applyError}</p>}
      <ManualHistory store={store}>{entry => (
          <div className="flex gap-3 mt-1" data-layout-id={layoutEditingBuild ? "manual-accounti-div-8aaad4" : undefined}>
            <button type="button" className="text-xs underline" disabled={entry.deleted || entry.kind === "wallet_reset" || entry.kind==="wallet_adjustment"&&entry.correctionFor!==undefined || entry.kind==="work"&&(entry.correction?.slices.length??0)>0} title={entry.kind === "wallet_reset" ? "Delete a reset to reverse it; its original balance is fixed." : entry.kind==="work"&&(entry.correction?.slices.length??0)>0?"Delete to reverse this correction, then add the replacement.":undefined} onClick={() => choose(entry.kind === "work" ? "work" : entry.kind === "break" ? "break" : "wallet", entry)} data-layout-id={layoutEditingBuild ? "manual-accounti-edit-7e4f22" : undefined}>Edit</button>
            <button type="button" className="text-xs underline text-red-600" disabled={entry.deleted||entry.kind==="wallet_adjustment"&&entry.correctionFor!==undefined||!canReverseWork(store,entry.id)} title={!canReverseWork(store,entry.id)?"Reverse the newer Break correction first.":entry.kind==="wallet_adjustment"&&entry.correctionFor!==undefined?"Part of a Work correction; it reverses with that correction.":undefined} onClick={() => setDeletion({ action: "delete", id: crypto.randomUUID(), entryId: entry.id, revision: entry.revision })} data-layout-id={layoutEditingBuild ? "manual-accounti-delete-3f1676" : undefined}>Delete</button>
          </div>
      )}</ManualHistory>
    </Card></WorkspaceOverlay>,document.body)}
  </section>;
}

export function ManualHistory({ store, children }: { store: ProductivityStore; children?: (entry: ManualEntry) => React.ReactNode }) {
  const manual = (store.manualEntries ?? []).map(entry => ({ id: `manual:${entry.id}`, at: Date.parse(entry.createdAt), content: <div className="text-sm border-b border-gray-200 py-2" data-layout-id={layoutEditingBuild ? "manual-history-div-8d6533" : undefined}>
    <div className="flex justify-between gap-2" data-layout-id={layoutEditingBuild ? "manual-history-div-4f1ec0" : undefined}><strong data-layout-id={layoutEditingBuild ? "manual-history-strong-a33f1f" : undefined}>{entry.kind==="work"&&entry.correction?"Manual correction":historyLabels[entry.kind]}{entry.deleted ? " · Deleted" : ""}</strong><span data-layout-id={layoutEditingBuild ? "manual-history-wallet-11d7bd" : undefined}>{signed(manualWalletDelta(entry))} wallet</span></div>
    {entry.kind==="work"&&entry.correction&&<WorkCorrectionDetails data={entry}/>}
    <div data-layout-id={layoutEditingBuild ? "manual-history-effective-date-e664aa" : undefined}>Effective date: {entry.date}{entry.kind === "work" || entry.kind === "break" ? ` · ${formatMinutes(entry.minutes)}` : ""}</div>
    {entry.kind === "work" && <div data-layout-id={layoutEditingBuild ? "manual-history-task-ratio-1-75e3d4" : undefined}>Task: {store.tasks.find(task => task.id === entry.taskId)?.title ?? entry.taskTitle ?? "No task"} · Ratio: {entry.ratio}:1</div>}
    <div className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "manual-history-entered-updated-0ce6f3" : undefined}>Entered: {new Date(entry.createdAt).toLocaleString()} · Updated: {new Date(entry.updatedAt).toLocaleString()}</div>
    {entry.note && <p className="whitespace-pre-wrap" data-layout-id={layoutEditingBuild ? "manual-history-whitespace-pre-w-b52930" : undefined}>{entry.note}</p>}{children?.(entry)}
  </div> }));
  const corrections = (store.sessionCorrections ?? []).filter(entry => entry.scope !== "historical").map(entry => {
    const amount = entry.slices.reduce((sum, slice) => sum + (slice.end - slice.start) / 60000, 0);
    const delta = entry.slices.reduce((sum, slice) => sum + (slice.end - slice.start) / 60000 * (entry.kind === "work" ? -slice.fraction : 1), 0);
    const tasks = [...new Set(entry.slices.map(slice => slice.taskId))].map(id => store.tasks.find(task => task.id === id)?.title ?? "No task");
    return { id: `correction:${entry.id}`, at: entry.at, content: <div className="text-sm border-b border-gray-200 py-2" data-layout-id={layoutEditingBuild ? "manual-history-div-e36f37" : undefined}>
      <div className="flex justify-between gap-2" data-layout-id={layoutEditingBuild ? "manual-history-div-585090" : undefined}><strong data-layout-id={layoutEditingBuild ? "manual-history-strong-040dd7" : undefined}>{entry.kind === "work" ? "Subtracted Work" : "Subtracted Break"}</strong><span data-layout-id={layoutEditingBuild ? "manual-history-wallet-cd8c36" : undefined}>{signed(delta)} wallet</span></div>
      <div data-layout-id={layoutEditingBuild ? "manual-history-189882" : undefined}>{durationText(amount)} · {new Date(entry.at).toLocaleString()}</div>
      <div data-layout-id={layoutEditingBuild ? "manual-history-session-28aadf" : undefined}>Session: {new Date(entry.sessionStartedAt).toLocaleString()}</div>
      {entry.kind === "work" && <div data-layout-id={layoutEditingBuild ? "manual-history-task-78df90" : undefined}>Task: {tasks.join(", ")}</div>}
      {entry.note && <p className="whitespace-pre-wrap" data-layout-id={layoutEditingBuild ? "manual-history-whitespace-pre-w-b52930" : undefined}>{entry.note}</p>}
    </div> };
  });
  const entries = [...manual, ...corrections].sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
  return <details className="adjust-time-history" open data-layout-id={layoutEditingBuild ? "manual-history-adjust-time-hist-bca022" : undefined}><summary className="text-sm font-semibold cursor-pointer" data-layout-id={layoutEditingBuild ? "manual-history-cursor-pointer-2cacd4" : undefined}>Adjustment history</summary>
    {entries.length === 0 && <p className="text-xs text-gray-500 mt-2" data-layout-id={layoutEditingBuild ? "manual-history-no-adjustments-y-d2fb1c" : undefined}>No adjustments yet.</p>}
    {entries.map(entry => <div key={entry.id} data-layout-id={layoutEditingBuild ? "manual-history-div-c12a61" : undefined}>{entry.content}</div>)}
  </details>;
}

function ManualEditor({ store, timerState, now, wallet, nativeBalance, mode, entry, onApply, onCorrect }: Props & { wallet: number; nativeBalance: number; mode: Mode; entry?: ManualEntry }) {
  const correctionKind = correctionKinds[mode];
  const available = correctionKind === undefined ? 0 : correctionAvailable(store, timerState, correctionKind, now);
  const [id] = useState(() => crypto.randomUUID());
  const [entryId] = useState(() => entry?.id ?? crypto.randomUUID());
  const [date, setDate] = useState(entry?.date ?? behaviorDate(Date.now()));
  const [duration, setDuration] = useState(correctionKind !== undefined ? "5m" : entry?.kind === "work" || entry?.kind === "break" ? `${entry.minutes}m` : entry?.kind === "wallet_adjustment" ? `${Math.abs(entry.delta)}m` : "");
  const [taskId, setTaskId] = useState(entry?.kind === "work" ? entry.taskId ?? "" : store.activeTaskId ?? "");
  const [ratio, setRatio] = useState(String(entry?.kind === "work" ? entry.ratio : 1 / timerState.breakFraction));
  const [note, setNote] = useState(entry?.note ?? "");
  const [operation, setOperation] = useState(entry?.kind === "wallet_adjustment" && entry.delta < 0 ? "subtract" : "add");
  const [error, setError] = useState("");
  const [command, setCommand] = useState<Draft | null>(null);
  const [treatment,setTreatment]=useState<"auto"|"reclassify"|"additional">("auto"),[timing,setTiming]=useState("unspecified"),[start,setStart]=useState(""),[end,setEnd]=useState("");
  const [scope,setScope]=useState<"session"|"historical">(timerState.sessionStartedAt===null?"historical":"session");
  const parsedDuration = parseDurationInput(duration);
  const validCorrection = parsedDuration.error === null && parsedDuration.minutes !== null && parsedDuration.minutes > 0 && parsedDuration.minutes <= available;
  const preview = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseDurationInput(duration);
    if (operation !== "reset" && (parsed.error || parsed.minutes === null || parsed.minutes <= 0)) {
      setError(parsed.error ?? "Enter a positive duration, such as 1h 30m."); return;
    }
    const minutes = parsed.minutes!;
    const common = { date, note };
    const data: Record<"work" | "break" | "wallet", ManualData> = {
      work: { ...common, kind: "work", minutes, ratio: Number(ratio), taskId: taskId || null, taskTitle: taskId ? store.tasks.find(task => task.id === taskId)?.title ?? (entry?.kind === "work" ? entry.taskTitle : null) : null,...(entry?.kind==="work"&&entry.correction?{correction:entry.correction}:{}) },
      break: { ...common, kind: "break", minutes },
      wallet: operation === "reset" ? { ...common, kind: "wallet_reset", balanceBefore: wallet } : { ...common, kind: "wallet_adjustment", delta: minutes * (operation === "subtract" ? -1 : 1) },
    };
    // Invalid drafts stay editable; stored records and accounting still fail loudly on invalid input.
    const manualData = data[mode as "work" | "break" | "wallet"];
    try {
      const before=timerState.workStartTime??timerState.sessionStartedAt;
      const range=timing==="exact"?{start:+new Date(start),end:+new Date(end)}:timing==="before"?{start:Number(before)-minutes*60000,end:Number(before)}:undefined;
      const planned=mode==="work"&&entry===undefined?planWorkAdjustment(store,timerState,data.work as Extract<ManualData,{kind:"work"}>,Date.now(),{treatment,scope:date===behaviorDate(Date.now())?scope:"historical",...(treatment==="additional"&&range!==undefined?{range}:{})}):manualData;
      correctionKind === undefined ? validateManualData(planned) : assertLocal(validCorrection);
      mode==="work"&&(data.work=planned);
    }
    catch { setError(correctionKind === undefined ? "Enter a valid local date, positive duration, and positive Work:Break ratio." : "Enter a positive duration no greater than the available correction time."); return; }
    setError("");
    setCommand(correctionKind !== undefined ? { action: "subtract", kind: correctionKind, minutes, note } : entry ? { action: "edit", id, entryId, revision: entry.revision, data: data[mode as "work"|"break"|"wallet"] } : { action: "add", id, entryId, data: data[mode as "work"|"break"|"wallet"] });
  };
  return command === null ? <form data-layout-id={layoutEditingBuild ? "manual-editor-adjust-time-entr-26391c" : undefined} aria-label="Adjust Time entry" onSubmit={preview} className="space-y-2">
    <div className="grid gap-2 sm:grid-cols-2" data-layout-id={layoutEditingBuild ? "manual-editor-sm-grid-cols-2-315b55" : undefined}>
      {correctionKind === undefined && <label className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-date-0c00e0" : undefined}>Date<input aria-label="Date" type="date" required value={date} onChange={event => setDate(event.target.value)} className="block w-full"  data-layout-id={layoutEditingBuild ? "manual-editor-date-aebf65" : undefined}/></label>}
      {correctionKind !== undefined && <div className="adjust-time-session" data-layout-id={layoutEditingBuild ? "manual-editor-adjust-time-sess-25f4bb" : undefined}>Current session · Available {correctionKind === "work" ? "Work" : "Break"}: {durationText(available)}{correctionKind === "work" && <div data-layout-id={layoutEditingBuild ? "manual-editor-current-task-d1bc84" : undefined}>Current task: {store.tasks.find(task => task.id === store.activeTaskId)?.title ?? "No task"}</div>}</div>}
      {mode === "wallet" && <label className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-wallet-action-8637ed" : undefined}>Wallet action<select aria-label="Wallet action" value={operation} onChange={event => setOperation(event.target.value)} className="block w-full" data-layout-id={layoutEditingBuild ? "manual-editor-wallet-action-e4ed4f" : undefined}><option value="add">+ minutes</option><option value="subtract">- minutes</option><option value="reset" disabled={entry !== undefined || !canResetWallet()}>Reset to 0</option></select></label>}
      <label className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-duration-b5e732" : undefined}>Duration<input aria-label="Duration" placeholder="1h 30m" disabled={operation === "reset"} required={operation !== "reset"} value={duration} onChange={event => setDuration(event.target.value)} className="block w-full"  data-layout-id={layoutEditingBuild ? "manual-editor-duration-dbb180" : undefined}/></label>
      {mode === "work" && <>
        <label className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-task-7187e4" : undefined}>Task<select aria-label="Task" value={taskId} onChange={event => setTaskId(event.target.value)} className="block w-full" data-layout-id={layoutEditingBuild ? "manual-editor-task-5d50ef" : undefined}><option value="">No task</option>{store.tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}{entry?.kind === "work" && entry.taskId !== null && !store.tasks.some(task => task.id === entry.taskId) && <option value={entry.taskId}>{entry.taskTitle} (deleted task)</option>}</select></label>
        <label className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-work-break-ratio-ebb30d" : undefined}>Work:Break ratio<input aria-label="Work:Break ratio" type="number" min="0" step="any" required value={ratio} onChange={event => setRatio(event.target.value)} className="block w-full"  data-layout-id={layoutEditingBuild ? "manual-editor-work-break-ratio-067ca6" : undefined}/>:1</label>
        {entry===undefined&&<><label className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-apply-to-1d14cf" : undefined}>Apply to<select aria-label="Apply to" value={date===behaviorDate(Date.now())?scope:"historical"} onChange={event=>setScope(event.target.value as typeof scope)} data-layout-id={layoutEditingBuild ? "manual-editor-apply-to-892de2" : undefined}><option value="session" disabled={timerState.sessionStartedAt===null||date!==behaviorDate(Date.now())}>Current session</option><option value="historical">Historical Work</option></select></label><label className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-apply-as-1faeb1" : undefined}>Apply as<select aria-label="Apply as" value={treatment} onChange={event=>setTreatment(event.target.value as typeof treatment)} data-layout-id={layoutEditingBuild ? "manual-editor-apply-as-ba0310" : undefined}><option value="auto">Use recent tracked time when available</option><option value="reclassify">Correct recently misclassified tracked time</option><option value="additional">Add missing historical Work</option></select></label>
        {treatment==="additional"&&<><label className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-work-timing-9fd691" : undefined}>Work timing<select aria-label="Work timing" value={timing} onChange={event=>setTiming(event.target.value)} data-layout-id={layoutEditingBuild ? "manual-editor-work-timing-d98086" : undefined}><option value="unspecified">Time not specified</option><option value="before" disabled={timerState.sessionStartedAt===null}>Immediately before current tracked period</option><option value="exact">Start/end time</option></select></label>{timing==="exact"&&<><label data-layout-id={layoutEditingBuild ? "manual-editor-start-time-ffb129" : undefined}>Start time<input aria-label="Start time" type="datetime-local" required value={start} onChange={event=>setStart(event.target.value)} data-layout-id={layoutEditingBuild ? "manual-editor-start-time-02846b" : undefined}/></label><label data-layout-id={layoutEditingBuild ? "manual-editor-end-time-4b8461" : undefined}>End time<input aria-label="End time" type="datetime-local" required value={end} onChange={event=>setEnd(event.target.value)} data-layout-id={layoutEditingBuild ? "manual-editor-end-time-018bc0" : undefined}/></label></>}</>}
        </>}
      </>}
    </div>
    {mode === "wallet" && <WalletResetHelp />}
    <label className="block text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-note-optional-25ff58" : undefined}>Note (optional)<textarea aria-label="Note" value={note} onChange={event => setNote(event.target.value)} className="block w-full"  data-layout-id={layoutEditingBuild ? "manual-editor-note-af8622" : undefined}/></label>
    {error && <p role="alert" className="text-sm text-red-600" data-layout-id={layoutEditingBuild ? "manual-editor-p-1c3c55" : undefined}>{error}</p>}
    {correctionKind !== undefined && !validCorrection && <p role="status" className="text-sm" data-layout-id={layoutEditingBuild ? "manual-editor-enter-a-positive-440ce7" : undefined}>Enter a positive duration no greater than the available correction time.</p>}
    <button type="submit" className="quick-adjust" disabled={correctionKind !== undefined && !validCorrection} data-layout-id={layoutEditingBuild ? "manual-editor-quick-adjust-737f17" : undefined}>Preview</button>
  </form> : command.action === "subtract" ? <CorrectionPreview command={command} store={store} timerState={timerState} now={now} wallet={wallet} onConfirm={() => onCorrect!(command.kind, command.minutes, command.note)} onCancel={() => setCommand(null)} /> : <ManualPreview command={command} store={store} wallet={wallet} nativeBalance={nativeBalance} onConfirm={() => onApply(command)} onCancel={() => setCommand(null)} />;
}

function CorrectionPreview({ command, store, timerState, now, wallet, onConfirm, onCancel }: { command: CorrectionDraft; store: ProductivityStore; timerState: TimerState; now: number; wallet: number; onConfirm: () => void; onCancel: () => void }) {
  const available = correctionAvailable(store, timerState, command.kind, now);
  const allowed = command.minutes <= available;
  const projected = allowed ? correctSession(store, timerState, command.kind, command.minutes, now, command.note) : null;
  const result = projected === null ? null : manualWalletBalance(projected.store, projected.state.savedBreakMinutes);
  return <div className="text-sm space-y-2" aria-label="Session correction preview" data-layout-id={layoutEditingBuild ? "correction-prev-session-correcti-102a37" : undefined}>
    <strong data-layout-id={layoutEditingBuild ? "correction-prev-strong-724464" : undefined}>{command.kind === "work" ? "Subtract Work" : "Subtract Break"}</strong>
    <p data-layout-id={layoutEditingBuild ? "correction-prev-p-8191b4" : undefined}>{command.kind === "work" ? `Remove ${durationText(command.minutes)} of Work from the current session and reverse the associated break credit.` : `Remove ${durationText(command.minutes)} of Break from the current session and restore ${durationText(command.minutes)} to the Break Wallet.`}</p>
    {result !== null && <><div data-layout-id={layoutEditingBuild ? "correction-prev-wallet-correctio-70e54b" : undefined}>Wallet correction: {signed(result - wallet)}</div><div data-layout-id={layoutEditingBuild ? "correction-prev-result-e1098b" : undefined}>Result: {durationText(result)}</div></>}
    {command.note && <p className="whitespace-pre-wrap" data-layout-id={layoutEditingBuild ? "correction-prev-whitespace-pre-w-de93a6" : undefined}>{command.note}</p>}
    {!allowed && <p role="status" data-layout-id={layoutEditingBuild ? "correction-prev-this-correction-20da17" : undefined}>This correction is no longer available in the current session.</p>}
    <div className="flex gap-2" data-layout-id={layoutEditingBuild ? "correction-prev-div-06a0d0" : undefined}><Button type="button" size="sm" disabled={!allowed} onClick={onConfirm} layoutId={layoutEditingBuild ? "correction-prev-confirm-c5c579" : undefined}>Confirm</Button><Button type="button" size="sm" onClick={onCancel} layoutId={layoutEditingBuild ? "correction-prev-cancel-14234b" : undefined}>Cancel</Button></div>
  </div>;
}

function ManualPreview({ command, store, wallet, nativeBalance, onConfirm, onCancel }: { command: ManualCommand; store: ProductivityStore; wallet: number; nativeBalance: number; onConfirm: () => void; onCancel: () => void }) {
  const existing = store.manualEntries?.find(entry => entry.id === command.entryId) ?? null;
  const data = command.action === "delete" ? null : command.data;
  const current = data?.kind === "wallet_reset" && command.action === "add" ? { ...data, balanceBefore: wallet } : data;
  const next = amounts(current); const prior = amounts(command.action === "add" ? null : existing);
  const projected = applyManualCommand(store, command.action === "add" && current !== null ? { ...command, data: current } : command, Date.now(), nativeBalance);
  const result = manualWalletBalance(projected, nativeBalance);
  const delta = result - wallet;
  return <form data-layout-id={layoutEditingBuild ? "manual-preview-manual-accountin-90c350" : undefined} className="text-sm space-y-2" aria-label="Manual accounting preview" onSubmit={event=>{event.preventDefault();onConfirm();}}>
    <strong data-layout-id={layoutEditingBuild ? "manual-preview-strong-085bb6" : undefined}>{command.action === "delete" ? "Delete manual entry and reverse its accounting?" : current?.kind === "wallet_reset" ? "Reset Break Wallet to 0?" : current === null ? "Manual entry" : labels[current.kind]}</strong>
    {current?.kind === "work" && <><div data-layout-id={layoutEditingBuild ? "manual-preview-work-added-374c26" : undefined}>Work added: {formatMinutes(current.minutes)}</div><div data-layout-id={layoutEditingBuild ? "manual-preview-break-earned-f8b3b3" : undefined}>Break earned: {formatMinutes(current.minutes / current.ratio)}</div><div data-layout-id={layoutEditingBuild ? "manual-preview-task-18ecdf" : undefined}>Task: {current.taskTitle ?? "No task"}</div><div data-layout-id={layoutEditingBuild ? "manual-preview-div-2b56e7" : undefined}>{`Ratio: ${current.ratio}:1`}</div></>}
    {current?.kind==="work"&&current.correction&&<WorkCorrectionDetails data={current}/>}
    {current?.kind === "break" && <div data-layout-id={layoutEditingBuild ? "manual-preview-break-added-169464" : undefined}>Break added: {formatMinutes(current.minutes)}</div>}
    <div data-layout-id={layoutEditingBuild ? "manual-preview-effective-date-a1890a" : undefined}>Effective date: {(current ?? existing)?.date}</div>
    <div data-layout-id={layoutEditingBuild ? "manual-preview-focus-correction-51bd28" : undefined}>Focus correction: {signed(next.focus - prior.focus)} · Break correction: {signed(next.rest - prior.rest)}</div>
    <div data-layout-id={layoutEditingBuild ? "manual-preview-current-break-wa-933fbe" : undefined}>Current Break Wallet: {signed(wallet)}</div>
    <div data-layout-id={layoutEditingBuild ? "manual-preview-wallet-correctio-6eb2a4" : undefined}>Wallet correction: {signed(delta)}</div>
    {current?.kind === "wallet_reset" && <p data-layout-id={layoutEditingBuild ? "manual-preview-p-ff002e" : undefined}>{wallet >= 0 ? `This will discard ${Math.abs(wallet)} minutes of available Break.` : `This will clear ${Math.abs(wallet)} minutes of Break debt.`}</p>}
    <div data-layout-id={layoutEditingBuild ? "manual-preview-div-af2db9" : undefined}>{`Result: ${durationText(result)}`}</div>
    {(current ?? existing)?.note && <p className="whitespace-pre-wrap" data-layout-id={layoutEditingBuild ? "manual-preview-whitespace-pre-w-b5a831" : undefined}>{(current ?? existing)?.note}</p>}
    <div className="flex gap-2" data-layout-id={layoutEditingBuild ? "manual-preview-div-df7a71" : undefined}><Button type="submit" size="sm" onClick={event=>{event?.preventDefault();onConfirm();}} layoutId={layoutEditingBuild ? "manual-preview-confirm-472987" : undefined}>Confirm</Button><Button type="button" size="sm" onClick={onCancel} layoutId={layoutEditingBuild ? "manual-preview-cancel-17f308" : undefined}>Cancel</Button></div>
  </form>;
}

function WorkCorrectionDetails({data}:{data:Extract<ManualData,{kind:"work"}>}) {
 const names={tracking_paused:"Pause",paused:"Away",breaking:"Break",untracked:"Added historical Work"};
 return <div className="work-correction-details" data-layout-id={layoutEditingBuild ? "work-correction-work-correction-bf4831" : undefined}><div data-layout-id={layoutEditingBuild ? "work-correction-div-3f4246" : undefined}>{data.correction!.sessionStartedAt===null?"Historical Work":"Session Work"}</div><div data-layout-id={layoutEditingBuild ? "work-correction-div-863ed9" : undefined}>{data.correction!.treatment==="reclassify"?"Correct recently misclassified tracked time":"Added historical Work"}</div>{data.correction!.slices.map(slice=><div key={`${slice.start}:${slice.end}`} data-layout-id={layoutEditingBuild ? "work-correction-64a71b" : undefined}>{names[slice.from]} · {new Date(slice.start).toLocaleString()}–{new Date(slice.end).toLocaleString()}</div>)}{data.correction!.slices.length===0&&<p data-layout-id={layoutEditingBuild ? "work-correction-time-not-specifi-503530" : undefined}>Time not specified. Work totals are corrected; Elapsed uses recorded time.</p>}{refundedBreak(data.correction)>0&&<div data-layout-id={layoutEditingBuild ? "work-correction-break-restored-e1fadf" : undefined}>Break restored: {durationText(refundedBreak(data.correction))}</div>}</div>;
}
