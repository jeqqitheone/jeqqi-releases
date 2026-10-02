/** @jsxImportSource react */
import { useState } from "react";
import type { TimerState } from "../../shared/types.ts";
import { formatMinutes } from "../../shared/utils.ts";
import { behaviorDate } from "../utils/behavior-days.ts";
import { breakBalanceAt } from "../utils/behavior-session.ts";
import { applyManualCommand, manualWalletDelta, manualWalletBalance, validateManualData, type ManualCommand, type ManualData, type ManualEntry } from "../utils/manual-accounting.ts";
import { parseDurationInput, type ProductivityStore } from "../utils/productivity.ts";
import { Button } from "./Button.tsx";
import { Card } from "./Card.tsx";
import { WorkspaceOverlay } from "./WorkspaceOverlay.tsx";

type Mode = "work" | "break" | "wallet";
const labels = { work: "Manual Work", break: "Manual Break", wallet_adjustment: "Break Wallet Adjustment", wallet_reset: "Break Wallet Reset" };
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
}

// TODO: human review of the English accounting copy authorized for this panel.
export function ManualAccounting({ store, timerState, now, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [editor, setEditor] = useState<{ key: string; mode: Mode; entry?: ManualEntry }>({ key: "initial", mode: "work" });
  const [deletion, setDeletion] = useState<ManualCommand | null>(null);
  const nativeBalance = breakBalanceAt(timerState, now);
  const wallet = manualWalletBalance(store, nativeBalance);
  const choose = (mode: Mode, entry?: ManualEntry) => { setDeletion(null); setEditor({ key: crypto.randomUUID(), mode, entry }); };
  const apply = (command: ManualCommand) => { onApply(command); setDeletion(null); setOpen(false); choose("work"); };
  return <section className="manual-accounting-control">
    <div className="text-right"><button type="button" className="quick-adjust" onClick={() => { choose("work"); setOpen(value => !value); }} aria-expanded={open}>Adjust Time</button></div>
    {open && <WorkspaceOverlay title="Adjust Time" onClose={() => setOpen(false)}><Card className="manual-accounting-panel">
      <p className="text-xs text-gray-500 mb-3">Manual entries correct Focus, Break, and the current Break Wallet. Backdated entries also correct the current wallet. They do not count toward Behavior Score or check-in.</p>
      <div className="flex flex-wrap gap-2 mb-3">
        <Button type="button" size="sm" onClick={() => choose("work")}>Add Work</Button>
        <Button type="button" size="sm" onClick={() => choose("break")}>Add Break</Button>
        <Button type="button" size="sm" onClick={() => choose("wallet")}>Adjust Break Wallet</Button>
      </div>
      {deletion === null ? <ManualEditor key={editor.key} store={store} timerState={timerState} wallet={wallet} nativeBalance={nativeBalance} mode={editor.mode} entry={editor.entry} onApply={apply} /> :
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
  return (
      <details className="mt-4" open><summary className="text-sm font-semibold cursor-pointer">Manual entry history</summary>
        {(store.manualEntries ?? []).length === 0 && <p className="text-xs text-gray-500 mt-2">No manual entries yet.</p>}
        {[...(store.manualEntries ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(entry => <div key={entry.id} className="text-sm border-b border-gray-200 py-2">
          <div className="flex justify-between gap-2"><strong>{labels[entry.kind]}{entry.deleted ? " · Deleted" : ""}</strong><span>{signed(manualWalletDelta(entry))} wallet</span></div>
          <div>Effective date: {entry.date}{entry.kind === "work" || entry.kind === "break" ? ` · ${formatMinutes(entry.minutes)}` : ""}</div>
          {entry.kind === "work" && <div>Task: {store.tasks.find(task => task.id === entry.taskId)?.title ?? entry.taskTitle ?? "No task"} · Ratio: {entry.ratio}:1</div>}
          <div className="text-xs text-gray-500">Entered: {new Date(entry.createdAt).toLocaleString()} · Updated: {new Date(entry.updatedAt).toLocaleString()}</div>
          {entry.note && <p className="whitespace-pre-wrap">{entry.note}</p>}
          {children?.(entry)}

        </div>)}
      </details>
  );
}

function ManualEditor({ store, timerState, wallet, nativeBalance, mode, entry, onApply }: Omit<Props, "now"> & { wallet: number; nativeBalance: number; mode: Mode; entry?: ManualEntry }) {
  const [id] = useState(() => crypto.randomUUID());
  const [entryId] = useState(() => entry?.id ?? crypto.randomUUID());
  const [date, setDate] = useState(entry?.date ?? behaviorDate(Date.now()));
  const [duration, setDuration] = useState(entry?.kind === "work" || entry?.kind === "break" ? `${entry.minutes}m` : entry?.kind === "wallet_adjustment" ? `${Math.abs(entry.delta)}m` : "");
  const [taskId, setTaskId] = useState(entry?.kind === "work" ? entry.taskId ?? "" : store.activeTaskId ?? "");
  const [ratio, setRatio] = useState(String(entry?.kind === "work" ? entry.ratio : 1 / timerState.breakFraction));
  const [note, setNote] = useState(entry?.note ?? "");
  const [operation, setOperation] = useState(entry?.kind === "wallet_adjustment" && entry.delta < 0 ? "subtract" : "add");
  const [error, setError] = useState("");
  const [command, setCommand] = useState<ManualCommand | null>(null);
  const preview = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseDurationInput(duration);
    if (operation !== "reset" && (parsed.error || parsed.minutes === null || parsed.minutes <= 0)) {
      setError(parsed.error ?? "Enter a positive duration, such as 1h 30m."); return;
    }
    const minutes = parsed.minutes!;
    const common = { date, note };
    const data: Record<Mode, ManualData> = {
      work: { ...common, kind: "work", minutes, ratio: Number(ratio), taskId: taskId || null, taskTitle: taskId ? store.tasks.find(task => task.id === taskId)?.title ?? (entry?.kind === "work" ? entry.taskTitle : null) : null },
      break: { ...common, kind: "break", minutes },
      wallet: operation === "reset" ? { ...common, kind: "wallet_reset", balanceBefore: wallet } : { ...common, kind: "wallet_adjustment", delta: minutes * (operation === "subtract" ? -1 : 1) },
    };
    // Invalid drafts stay editable; stored records and accounting still fail loudly on invalid input.
    try { validateManualData(data[mode]); }
    catch { setError("Enter a valid local date, positive duration, and positive Work:Break ratio."); return; }
    setError("");
    setCommand(entry ? { action: "edit", id, entryId, revision: entry.revision, data: data[mode] } : { action: "add", id, entryId, data: data[mode] });
  };
  return command === null ? <form aria-label="Manual accounting entry" onSubmit={preview} className="space-y-2">
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-sm">Date<input aria-label="Date" type="date" required value={date} onChange={event => setDate(event.target.value)} className="block w-full" /></label>
      {mode === "wallet" && <label className="text-sm">Wallet action<select aria-label="Wallet action" value={operation} onChange={event => setOperation(event.target.value)} className="block w-full"><option value="add">+ minutes</option><option value="subtract">- minutes</option><option value="reset" disabled={entry !== undefined}>Reset to 0</option></select></label>}
      <label className="text-sm">Duration<input aria-label="Duration" placeholder="1h 30m" disabled={operation === "reset"} required={operation !== "reset"} value={duration} onChange={event => setDuration(event.target.value)} className="block w-full" /></label>
      {mode === "work" && <>
        <label className="text-sm">Task<select aria-label="Task" value={taskId} onChange={event => setTaskId(event.target.value)} className="block w-full"><option value="">No task</option>{store.tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}{entry?.kind === "work" && entry.taskId !== null && !store.tasks.some(task => task.id === entry.taskId) && <option value={entry.taskId}>{entry.taskTitle} (deleted task)</option>}</select></label>
        <label className="text-sm">Work:Break ratio<input aria-label="Work:Break ratio" type="number" min="0" step="any" required value={ratio} onChange={event => setRatio(event.target.value)} className="block w-full" />:1</label>
      </>}
    </div>
    <label className="block text-sm">Note (optional)<textarea aria-label="Note" value={note} onChange={event => setNote(event.target.value)} className="block w-full" /></label>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <button type="submit" className="quick-adjust">Preview</button>
  </form> : <ManualPreview command={command} store={store} wallet={wallet} nativeBalance={nativeBalance} onConfirm={() => onApply(command)} onCancel={() => setCommand(null)} />;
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
