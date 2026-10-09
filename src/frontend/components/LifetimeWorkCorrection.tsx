/** @jsxImportSource react */
import { useRef, useState } from "react";
import type { TimerState } from "../../shared/types.ts";
import { formatMinutes } from "../../shared/utils.ts";
import { parseDurationInput, type ProductivityStore } from "../utils/productivity.ts";
import { behaviorDate } from "../utils/behavior-days.ts";
import { breakBalanceAt } from "../utils/behavior-session.ts";
import { manualWalletBalance } from "../utils/manual-accounting.ts";
import { correctLifetimeWork, historicalWorkAvailable, historicalWorkScopes, type LifetimeCorrectionCommand } from "../utils/lifetime-corrections.ts";
import { Button } from "./Button.tsx";
import { Card } from "./Card.tsx";
import { WorkspaceOverlay } from "./WorkspaceOverlay.tsx";
import { InfoHelp } from "./WalletResetHelp.tsx";

interface Props { store: ProductivityStore; timerState: TimerState; now: number; onApply: (command: LifetimeCorrectionCommand) => void }
const duration = (minutes: number) => minutes === 0 ? "0m" : formatMinutes(minutes);
const signed = (minutes: number) => (minutes > 0 ? "+" : "") + duration(minutes);
const help = "Remove tracked Work from past sessions when time was recorded but you weren't actually working. Your current session is left unchanged.";

// TODO: human review of the historical Work correction labels and help supplied in the specification.
export function LifetimeWorkCorrection({ store, timerState, now, onApply }: Props) {
  const [open, setOpen] = useState(false);
  return <div className="lifetime-work-correction">
    <button type="button" className="quick-adjust" onClick={() => setOpen(true)} aria-expanded={open}>Adjust Lifetime Work</button>
    <InfoHelp label="Adjust Lifetime Work" text={help} />
    {open && <WorkspaceOverlay title="Adjust Lifetime Work" onClose={() => setOpen(false)}><Card>
      <LifetimeEditor store={store} timerState={timerState} now={now} onApply={onApply} onClose={() => setOpen(false)} />
    </Card></WorkspaceOverlay>}
  </div>;
}

function LifetimeEditor({ store, timerState, now, onApply, onClose }: Props & { onClose: () => void }) {
  const scopes = historicalWorkScopes(store, timerState, now);
  const [id] = useState(() => crypto.randomUUID());
  const [date, setDate] = useState(scopes[0]?.date ?? behaviorDate(now));
  const [taskId, setTaskId] = useState(scopes[0]?.taskId ?? "");
  const [amount, setAmount] = useState("5m");
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState<LifetimeCorrectionCommand | null>(null);
  const sent = useRef(false);
  const scope = { date, taskId: taskId === "" ? null : taskId };
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date + "T00:00:00"));
  const available = dateValid ? historicalWorkAvailable(store, timerState, scope, now) : 0;
  const parsed = parseDurationInput(amount);
  const valid = parsed.error === null && parsed.minutes !== null && parsed.minutes > 0 && parsed.minutes <= available;
  const taskIds = [...new Set(scopes.map(scope => scope.taskId))];
  const preview = (event: React.FormEvent) => { event.preventDefault(); valid && setDraft({ ...scope, id, minutes: parsed.minutes!, note }); };
  const allowed = draft !== null && draft.minutes <= historicalWorkAvailable(store, timerState, draft, now);
  const projected = allowed ? correctLifetimeWork(store, timerState, draft!, now) : null;
  const before = manualWalletBalance(store, breakBalanceAt(timerState, now));
  const audit = projected?.store.sessionCorrections?.find(entry => entry.correctionId === id);
  return <div className="space-y-3">
    <p className="text-sm">{help}</p>
    {draft === null ? <form aria-label="Historical Work correction" onSubmit={preview} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-sm">Date<input type="date" aria-label="Date" required value={date} onChange={event => setDate(event.target.value)} className="block w-full" /></label>
        <label className="text-sm">Task<select aria-label="Task" value={taskId} onChange={event => setTaskId(event.target.value)} className="block w-full">
          <option value="">No task</option>{taskIds.filter(id => id !== null).map(id => <option key={id} value={id!} disabled={!scopes.some(scope => scope.date === date && scope.taskId === id)}>{store.tasks.find(task => task.id === id)?.title ?? id}</option>)}
        </select></label>
      </div>
      <p className="text-sm">Historical Work available: {duration(available)}</p>
      <label className="block text-sm">Remove tracked Work<input aria-label="Remove tracked Work" required value={amount} onChange={event => setAmount(event.target.value)} placeholder="1h 30m" className="block w-full" /></label>
      <label className="block text-sm">Note (optional)<textarea aria-label="Note" value={note} onChange={event => setNote(event.target.value)} className="block w-full" /></label>
      {!valid && <p role="status" className="text-sm">Enter a positive duration no greater than the available correction time.</p>}
      {available === 0 && <p className="text-xs text-gray-500">Some older records don't contain enough detail to calculate this accurately.</p>}
      <button type="submit" className="quick-adjust" disabled={!valid}>Preview</button>
    </form> : <div className="space-y-2 text-sm" aria-label="Historical Work correction preview">
      <strong>Historical Work corrected</strong>
      <div>{draft.date} · {store.tasks.find(task => task.id === draft.taskId)?.title ?? "No task"}</div>
      <div>{signed(-draft.minutes)} Work</div>
      {audit && <><div>{signed(-projected!.store.sessionCorrections!.filter(entry => entry.correctionId === id).reduce((sum, entry) => sum + entry.normalCreditReversed!, 0))} Break credit</div>
        {audit.rewardAdjustment! < 0 && <div>{signed(audit.rewardAdjustment!)} bonus</div>}
        <div>Wallet: {signed(before)} → {signed(audit.walletAfter!)}</div></>}
      {draft.note && <p className="whitespace-pre-wrap">{draft.note}</p>}
      {!allowed && <p role="status">Enter a positive duration no greater than the available correction time.</p>}
      <div className="flex gap-2"><Button type="button" size="sm" disabled={!allowed || sent.current} onClick={() => { !sent.current && (sent.current = true, onApply(draft), onClose()); }}>Apply correction</Button><Button type="button" size="sm" onClick={() => setDraft(null)}>Cancel</Button></div>
    </div>}
    <LifetimeCorrectionHistory store={store} />
  </div>;
}

export function LifetimeCorrectionHistory({ store }: { store: ProductivityStore }) {
  const grouped = new Map<string, NonNullable<ProductivityStore["sessionCorrections"]>>();
  for (const entry of (store.sessionCorrections ?? []).filter(entry => entry.scope === "historical")) grouped.set(entry.correctionId!, [...(grouped.get(entry.correctionId!) ?? []), entry]);
  return <div className="space-y-2">{[...grouped.values()].sort((a, b) => b[0].at - a[0].at).map(entries => {
    const first = entries[0];
    const amount = entries.flatMap(entry => entry.slices).reduce((sum, slice) => sum + (slice.end - slice.start) / 60000, 0);
    const normal = entries.reduce((sum, entry) => sum + entry.normalCreditReversed!, 0);
    const tasks = [...new Set(entries.flatMap(entry => entry.slices).map(slice => slice.taskId))].map(id => store.tasks.find(task => task.id === id)?.title ?? "No task");
    return <div key={first.correctionId} className="border-b border-gray-200 py-2 text-sm">
      <strong>Historical Work corrected</strong>
      <div>{first.historicalDate} · {tasks.join(", ")}</div><div>{signed(-amount)} Work · {signed(-normal)} Break credit</div>
      {first.rewardAdjustment! < 0 && <div>{signed(first.rewardAdjustment!)} bonus</div>}
      <div>Wallet: {signed(first.walletBefore!)} → {signed(first.walletAfter!)}</div>
      <div className="text-xs text-gray-500">Session: {entries.map(entry => new Date(entry.sessionStartedAt).toLocaleString()).join(", ")} · {new Date(first.at).toLocaleString()}</div>
      {first.note && <p className="whitespace-pre-wrap">{first.note}</p>}
    </div>;
  })}</div>;
}
