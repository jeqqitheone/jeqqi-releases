import { layoutEditingBuild } from "../utils/layout-tags.ts";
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
  return <div className="lifetime-work-correction" data-layout-id={layoutEditingBuild ? "lifetime-work-c-lifetime-work-co-a30212" : undefined}>
    <button type="button" className="quick-adjust" onClick={() => setOpen(true)} aria-expanded={open} data-layout-id={layoutEditingBuild ? "lifetime-work-c-quick-adjust-b4c2be" : undefined}>Adjust Lifetime Work</button>
    <InfoHelp label="Adjust Lifetime Work" text={help}  layoutId={layoutEditingBuild ? "lifetime-work-c-info-help-927135" : undefined}/>
    {open && <WorkspaceOverlay layoutId={layoutEditingBuild ? "lifetime-work-c-workspace-overla-1db2c8" : undefined} title="Adjust Lifetime Work" onClose={() => setOpen(false)}><Card layoutId={layoutEditingBuild ? "lifetime-work-c-card-db342e" : undefined}>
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
  return <div className="space-y-3" data-layout-id={layoutEditingBuild ? "lifetime-editor-div-084307" : undefined}>
    <p className="text-sm" data-layout-id={layoutEditingBuild ? "lifetime-editor-p-3f36bf" : undefined}>{help}</p>
    {draft === null ? <form data-layout-id={layoutEditingBuild ? "lifetime-editor-historical-work-e1df4d" : undefined} aria-label="Historical Work correction" onSubmit={preview} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2" data-layout-id={layoutEditingBuild ? "lifetime-editor-sm-grid-cols-2-dde3dd" : undefined}>
        <label className="text-sm" data-layout-id={layoutEditingBuild ? "lifetime-editor-date-cdede2" : undefined}>Date<input type="date" aria-label="Date" required value={date} onChange={event => setDate(event.target.value)} className="block w-full"  data-layout-id={layoutEditingBuild ? "lifetime-editor-date-879a65" : undefined}/></label>
        <label className="text-sm" data-layout-id={layoutEditingBuild ? "lifetime-editor-task-703a90" : undefined}>Task<select aria-label="Task" value={taskId} onChange={event => setTaskId(event.target.value)} className="block w-full" data-layout-id={layoutEditingBuild ? "lifetime-editor-task-a9288d" : undefined}>
          <option value="">No task</option>{taskIds.filter(id => id !== null).map(id => <option key={id} value={id!} disabled={!scopes.some(scope => scope.date === date && scope.taskId === id)}>{store.tasks.find(task => task.id === id)?.title ?? id}</option>)}
        </select></label>
      </div>
      <p className="text-sm" data-layout-id={layoutEditingBuild ? "lifetime-editor-historical-work-2cb210" : undefined}>Historical Work available: {duration(available)}</p>
      <label className="block text-sm" data-layout-id={layoutEditingBuild ? "lifetime-editor-remove-tracked-w-c3335b" : undefined}>Remove tracked Work<input aria-label="Remove tracked Work" required value={amount} onChange={event => setAmount(event.target.value)} placeholder="1h 30m" className="block w-full"  data-layout-id={layoutEditingBuild ? "lifetime-editor-remove-tracked-w-ed1886" : undefined}/></label>
      <label className="block text-sm" data-layout-id={layoutEditingBuild ? "lifetime-editor-note-optional-9dcbcb" : undefined}>Note (optional)<textarea aria-label="Note" value={note} onChange={event => setNote(event.target.value)} className="block w-full"  data-layout-id={layoutEditingBuild ? "lifetime-editor-note-2d4000" : undefined}/></label>
      {!valid && <p role="status" className="text-sm" data-layout-id={layoutEditingBuild ? "lifetime-editor-enter-a-positive-a47397" : undefined}>Enter a positive duration no greater than the available correction time.</p>}
      {available === 0 && <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "lifetime-editor-some-older-recor-d19ab6" : undefined}>Some older records don't contain enough detail to calculate this accurately.</p>}
      <button type="submit" className="quick-adjust" disabled={!valid} data-layout-id={layoutEditingBuild ? "lifetime-editor-quick-adjust-c6370a" : undefined}>Preview</button>
    </form> : <div className="space-y-2 text-sm" aria-label="Historical Work correction preview" data-layout-id={layoutEditingBuild ? "lifetime-editor-historical-work-fc6567" : undefined}>
      <strong data-layout-id={layoutEditingBuild ? "lifetime-editor-historical-work-a65a18" : undefined}>Historical Work corrected</strong>
      <div data-layout-id={layoutEditingBuild ? "lifetime-editor-fca4a9" : undefined}>{draft.date} · {store.tasks.find(task => task.id === draft.taskId)?.title ?? "No task"}</div>
      <div data-layout-id={layoutEditingBuild ? "lifetime-editor-work-34043c" : undefined}>{signed(-draft.minutes)} Work</div>
      {audit && <><div data-layout-id={layoutEditingBuild ? "lifetime-editor-break-credit-72d5e4" : undefined}>{signed(-projected!.store.sessionCorrections!.filter(entry => entry.correctionId === id).reduce((sum, entry) => sum + entry.normalCreditReversed!, 0))} Break credit</div>
        {audit.rewardAdjustment! < 0 && <div data-layout-id={layoutEditingBuild ? "lifetime-editor-bonus-61704b" : undefined}>{signed(audit.rewardAdjustment!)} bonus</div>}
        <div data-layout-id={layoutEditingBuild ? "lifetime-editor-wallet-953bc7" : undefined}>Wallet: {signed(before)} → {signed(audit.walletAfter!)}</div></>}
      {draft.note && <p className="whitespace-pre-wrap" data-layout-id={layoutEditingBuild ? "lifetime-editor-whitespace-pre-w-580283" : undefined}>{draft.note}</p>}
      {!allowed && <p role="status" data-layout-id={layoutEditingBuild ? "lifetime-editor-enter-a-positive-d96476" : undefined}>Enter a positive duration no greater than the available correction time.</p>}
      <div className="flex gap-2" data-layout-id={layoutEditingBuild ? "lifetime-editor-div-48251a" : undefined}><Button type="button" size="sm" disabled={!allowed || sent.current} onClick={() => { !sent.current && (sent.current = true, onApply(draft), onClose()); }} layoutId={layoutEditingBuild ? "lifetime-editor-apply-correction-c0a57d" : undefined}>Apply correction</Button><Button type="button" size="sm" onClick={() => setDraft(null)} layoutId={layoutEditingBuild ? "lifetime-editor-cancel-008e21" : undefined}>Cancel</Button></div>
    </div>}
    <LifetimeCorrectionHistory store={store} />
  </div>;
}

export function LifetimeCorrectionHistory({ store }: { store: ProductivityStore }) {
  const grouped = new Map<string, NonNullable<ProductivityStore["sessionCorrections"]>>();
  for (const entry of (store.sessionCorrections ?? []).filter(entry => entry.scope === "historical")) grouped.set(entry.correctionId!, [...(grouped.get(entry.correctionId!) ?? []), entry]);
  return <div className="space-y-2" data-layout-id={layoutEditingBuild ? "lifetime-correc-div-4be3c8" : undefined}>{[...grouped.values()].sort((a, b) => b[0].at - a[0].at).map(entries => {
    const first = entries[0];
    const amount = entries.flatMap(entry => entry.slices).reduce((sum, slice) => sum + (slice.end - slice.start) / 60000, 0);
    const normal = entries.reduce((sum, entry) => sum + entry.normalCreditReversed!, 0);
    const tasks = [...new Set(entries.flatMap(entry => entry.slices).map(slice => slice.taskId))].map(id => store.tasks.find(task => task.id === id)?.title ?? "No task");
    return <div key={first.correctionId} className="border-b border-gray-200 py-2 text-sm" data-layout-id={layoutEditingBuild ? "lifetime-correc-div-cc7ef6" : undefined}>
      <strong data-layout-id={layoutEditingBuild ? "lifetime-correc-historical-work-fb6716" : undefined}>Historical Work corrected</strong>
      <div data-layout-id={layoutEditingBuild ? "lifetime-correc-be985b" : undefined}>{first.historicalDate} · {tasks.join(", ")}</div><div data-layout-id={layoutEditingBuild ? "lifetime-correc-work-break-credi-6cc2e6" : undefined}>{signed(-amount)} Work · {signed(-normal)} Break credit</div>
      {first.rewardAdjustment! < 0 && <div data-layout-id={layoutEditingBuild ? "lifetime-correc-bonus-418a38" : undefined}>{signed(first.rewardAdjustment!)} bonus</div>}
      <div data-layout-id={layoutEditingBuild ? "lifetime-correc-wallet-276d55" : undefined}>Wallet: {signed(first.walletBefore!)} → {signed(first.walletAfter!)}</div>
      <div className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "lifetime-correc-session-2c7a41" : undefined}>Session: {entries.map(entry => new Date(entry.sessionStartedAt).toLocaleString()).join(", ")} · {new Date(first.at).toLocaleString()}</div>
      {first.note && <p className="whitespace-pre-wrap" data-layout-id={layoutEditingBuild ? "lifetime-correc-whitespace-pre-w-ae9f01" : undefined}>{first.note}</p>}
    </div>;
  })}</div>;
}
