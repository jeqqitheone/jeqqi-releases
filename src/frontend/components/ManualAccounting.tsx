/** @jsxImportSource react */
import { useState } from "react";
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
  const nativeBalance = breakBalanceAt(timerState, now);
  const wallet = manualWalletBalance(store, nativeBalance);
  const choose = (mode: Mode, entry?: ManualEntry) => { setDeletion(null); setEditor({ key: crypto.randomUUID(), mode, entry }); };
  const apply = (command: ManualCommand) => { onApply(command); setDeletion(null); setOpen(false); choose("work"); };
  const correct = (kind: CorrectionKind, minutes: number, note?: string) => { onCorrect!(kind, minutes, note); setOpen(false); choose("work"); };
  return <section className="manual-accounting-control">
    <div className="text-right"><button type="button" className="quick-adjust" onClick={() => { choose("work"); setOpen(value => !value); }} aria-expanded={open}>Adjust Time</button></div>
    {open && <WorkspaceOverlay title="Adjust Time" onClose={() => setOpen(false)}><Card className="manual-accounting-panel">
      <div className="adjust-time-actions" role="group" aria-label="Time adjustment action">
        {actions.map(([mode, label]) => <button key={mode} type="button" className="quick-adjust" data-operation={correctionKinds[mode] === undefined ? "add" : "subtract"} aria-pressed={editor.mode === mode && deletion === null} disabled={correctionKinds[mode] !== undefined && onCorrect === undefined} onClick={() => choose(mode)}>{label}</button>)}
      </div>
      {deletion === null ? <ManualEditor key={editor.key} store={store} timerState={timerState} now={now} wallet={wallet} nativeBalance={nativeBalance} mode={editor.mode} entry={editor.entry} onApply={apply} onCorrect={correct} /> :
        <ManualPreview command={deletion} store={store} wallet={wallet} nativeBalance={nativeBalance} onConfirm={() => apply(deletion)} onCancel={() => setDeletion(null)} />}
      <ManualHistory store={store}>{entry => (
          <div className="flex gap-3 mt-1">
            <button type="button" className="text-xs underline" disabled={entry.deleted || entry.kind === "wallet_reset"} title={entry.kind === "wallet_reset" ? "Delete a reset to reverse it; its original balance is fixed." : undefined} onClick={() => choose(entry.kind === "work" ? "work" : entry.kind === "break" ? "break" : "wallet", entry)}>Edit</button>
            <button type="button" className="text-xs underline text-red-600" disabled={entry.deleted} onClick={() => setDeletion({ action: "delete", id: crypto.randomUUID(), entryId: entry.id, revision: entry.revision })}>Delete</button>
          </div>
      )}</ManualHistory>
    </Card></WorkspaceOverlay>}
  </section>;
}

export function ManualHistory({ store, children }: { store: ProductivityStore; children?: (entry: ManualEntry) => React.ReactNode }) {
  const manual = (store.manualEntries ?? []).map(entry => ({ id: `manual:${entry.id}`, at: Date.parse(entry.createdAt), content: <div className="text-sm border-b border-gray-200 py-2">
    <div className="flex justify-between gap-2"><strong>{historyLabels[entry.kind]}{entry.deleted ? " · Deleted" : ""}</strong><span>{signed(manualWalletDelta(entry))} wallet</span></div>
    <div>Effective date: {entry.date}{entry.kind === "work" || entry.kind === "break" ? ` · ${formatMinutes(entry.minutes)}` : ""}</div>
    {entry.kind === "work" && <div>Task: {store.tasks.find(task => task.id === entry.taskId)?.title ?? entry.taskTitle ?? "No task"} · Ratio: {entry.ratio}:1</div>}
    <div className="text-xs text-gray-500">Entered: {new Date(entry.createdAt).toLocaleString()} · Updated: {new Date(entry.updatedAt).toLocaleString()}</div>
    {entry.note && <p className="whitespace-pre-wrap">{entry.note}</p>}{children?.(entry)}
  </div> }));
  const corrections = (store.sessionCorrections ?? []).filter(entry => entry.scope !== "historical").map(entry => {
    const amount = entry.slices.reduce((sum, slice) => sum + (slice.end - slice.start) / 60000, 0);
    const delta = entry.slices.reduce((sum, slice) => sum + (slice.end - slice.start) / 60000 * (entry.kind === "work" ? -slice.fraction : 1), 0);
    const tasks = [...new Set(entry.slices.map(slice => slice.taskId))].map(id => store.tasks.find(task => task.id === id)?.title ?? "No task");
    return { id: `correction:${entry.id}`, at: entry.at, content: <div className="text-sm border-b border-gray-200 py-2">
      <div className="flex justify-between gap-2"><strong>{entry.kind === "work" ? "Subtracted Work" : "Subtracted Break"}</strong><span>{signed(delta)} wallet</span></div>
      <div>{durationText(amount)} · {new Date(entry.at).toLocaleString()}</div>
      <div>Session: {new Date(entry.sessionStartedAt).toLocaleString()}</div>
      {entry.kind === "work" && <div>Task: {tasks.join(", ")}</div>}
      {entry.note && <p className="whitespace-pre-wrap">{entry.note}</p>}
    </div> };
  });
  const entries = [...manual, ...corrections].sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
  return <details className="adjust-time-history" open><summary className="text-sm font-semibold cursor-pointer">Adjustment history</summary>
    {entries.length === 0 && <p className="text-xs text-gray-500 mt-2">No adjustments yet.</p>}
    {entries.map(entry => <div key={entry.id}>{entry.content}</div>)}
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
      work: { ...common, kind: "work", minutes, ratio: Number(ratio), taskId: taskId || null, taskTitle: taskId ? store.tasks.find(task => task.id === taskId)?.title ?? (entry?.kind === "work" ? entry.taskTitle : null) : null },
      break: { ...common, kind: "break", minutes },
      wallet: operation === "reset" ? { ...common, kind: "wallet_reset", balanceBefore: wallet } : { ...common, kind: "wallet_adjustment", delta: minutes * (operation === "subtract" ? -1 : 1) },
    };
    // Invalid drafts stay editable; stored records and accounting still fail loudly on invalid input.
    const manualData = data[mode as "work" | "break" | "wallet"];
    try { correctionKind === undefined ? validateManualData(manualData) : assertLocal(validCorrection); }
    catch { setError(correctionKind === undefined ? "Enter a valid local date, positive duration, and positive Work:Break ratio." : "Enter a positive duration no greater than the available correction time."); return; }
    setError("");
    setCommand(correctionKind !== undefined ? { action: "subtract", kind: correctionKind, minutes, note } : entry ? { action: "edit", id, entryId, revision: entry.revision, data: manualData } : { action: "add", id, entryId, data: manualData });
  };
  return command === null ? <form aria-label="Adjust Time entry" onSubmit={preview} className="space-y-2">
    <div className="grid gap-2 sm:grid-cols-2">
      {correctionKind === undefined && <label className="text-sm">Date<input aria-label="Date" type="date" required value={date} onChange={event => setDate(event.target.value)} className="block w-full" /></label>}
      {correctionKind !== undefined && <div className="adjust-time-session">Current session · Available {correctionKind === "work" ? "Work" : "Break"}: {durationText(available)}{correctionKind === "work" && <div>Current task: {store.tasks.find(task => task.id === store.activeTaskId)?.title ?? "No task"}</div>}</div>}
      {mode === "wallet" && <label className="text-sm">Wallet action<select aria-label="Wallet action" value={operation} onChange={event => setOperation(event.target.value)} className="block w-full"><option value="add">+ minutes</option><option value="subtract">- minutes</option><option value="reset" disabled={entry !== undefined || !canResetWallet()}>Reset to 0</option></select></label>}
      <label className="text-sm">Duration<input aria-label="Duration" placeholder="1h 30m" disabled={operation === "reset"} required={operation !== "reset"} value={duration} onChange={event => setDuration(event.target.value)} className="block w-full" /></label>
      {mode === "work" && <>
        <label className="text-sm">Task<select aria-label="Task" value={taskId} onChange={event => setTaskId(event.target.value)} className="block w-full"><option value="">No task</option>{store.tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}{entry?.kind === "work" && entry.taskId !== null && !store.tasks.some(task => task.id === entry.taskId) && <option value={entry.taskId}>{entry.taskTitle} (deleted task)</option>}</select></label>
        <label className="text-sm">Work:Break ratio<input aria-label="Work:Break ratio" type="number" min="0" step="any" required value={ratio} onChange={event => setRatio(event.target.value)} className="block w-full" />:1</label>
      </>}
    </div>
    {mode === "wallet" && <WalletResetHelp />}
    <label className="block text-sm">Note (optional)<textarea aria-label="Note" value={note} onChange={event => setNote(event.target.value)} className="block w-full" /></label>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {correctionKind !== undefined && !validCorrection && <p role="status" className="text-sm">Enter a positive duration no greater than the available correction time.</p>}
    <button type="submit" className="quick-adjust" disabled={correctionKind !== undefined && !validCorrection}>Preview</button>
  </form> : command.action === "subtract" ? <CorrectionPreview command={command} store={store} timerState={timerState} now={now} wallet={wallet} onConfirm={() => onCorrect!(command.kind, command.minutes, command.note)} onCancel={() => setCommand(null)} /> : <ManualPreview command={command} store={store} wallet={wallet} nativeBalance={nativeBalance} onConfirm={() => onApply(command)} onCancel={() => setCommand(null)} />;
}

function CorrectionPreview({ command, store, timerState, now, wallet, onConfirm, onCancel }: { command: CorrectionDraft; store: ProductivityStore; timerState: TimerState; now: number; wallet: number; onConfirm: () => void; onCancel: () => void }) {
  const available = correctionAvailable(store, timerState, command.kind, now);
  const allowed = command.minutes <= available;
  const projected = allowed ? correctSession(store, timerState, command.kind, command.minutes, now, command.note) : null;
  const result = projected === null ? null : manualWalletBalance(projected.store, projected.state.savedBreakMinutes);
  return <div className="text-sm space-y-2" aria-label="Session correction preview">
    <strong>{command.kind === "work" ? "Subtract Work" : "Subtract Break"}</strong>
    <p>{command.kind === "work" ? `Remove ${durationText(command.minutes)} of Work from the current session and reverse the associated break credit.` : `Remove ${durationText(command.minutes)} of Break from the current session and restore ${durationText(command.minutes)} to the Break Wallet.`}</p>
    {result !== null && <><div>Wallet correction: {signed(result - wallet)}</div><div>Result: {durationText(result)}</div></>}
    {command.note && <p className="whitespace-pre-wrap">{command.note}</p>}
    {!allowed && <p role="status">This correction is no longer available in the current session.</p>}
    <div className="flex gap-2"><Button type="button" size="sm" disabled={!allowed} onClick={onConfirm}>Confirm</Button><Button type="button" size="sm" onClick={onCancel}>Cancel</Button></div>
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
  return <div className="text-sm space-y-2" aria-label="Manual accounting preview">
    <strong>{command.action === "delete" ? "Delete manual entry and reverse its accounting?" : current?.kind === "wallet_reset" ? "Reset Break Wallet to 0?" : current === null ? "Manual entry" : labels[current.kind]}</strong>
    {current?.kind === "work" && <><div>Work added: {formatMinutes(current.minutes)}</div><div>Break earned: {formatMinutes(current.minutes / current.ratio)}</div><div>Task: {current.taskTitle ?? "No task"}</div><div>{`Ratio: ${current.ratio}:1`}</div></>}
    {current?.kind === "break" && <div>Break added: {formatMinutes(current.minutes)}</div>}
    <div>Effective date: {(current ?? existing)?.date}</div>
    <div>Focus correction: {signed(next.focus - prior.focus)} · Break correction: {signed(next.rest - prior.rest)}</div>
    <div>Current Break Wallet: {signed(wallet)}</div>
    <div>Wallet correction: {signed(delta)}</div>
    {current?.kind === "wallet_reset" && <p>{wallet >= 0 ? `This will discard ${Math.abs(wallet)} minutes of available Break.` : `This will clear ${Math.abs(wallet)} minutes of Break debt.`}</p>}
    <div>{`Result: ${durationText(result)}`}</div>
    {(current ?? existing)?.note && <p className="whitespace-pre-wrap">{(current ?? existing)?.note}</p>}
    <div className="flex gap-2"><Button type="button" size="sm" onClick={onConfirm}>Confirm</Button><Button type="button" size="sm" onClick={onCancel}>Cancel</Button></div>
  </div>;
}
