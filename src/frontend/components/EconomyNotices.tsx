import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import { useEffect } from "react";
import type { TaskRecord } from "../../shared/types.ts";
import { behaviorDate } from "../utils/behavior-days.ts";
import { type ProductivityStore } from "../utils/productivity.ts";
import { compactRewardDuration } from "./RewardSummary.tsx";
import "./economy-notices.css";

export const debtForecastDuration = (minutes: number) => compactRewardDuration(minutes >= 60 ? Math.floor(minutes) : minutes);

export function dueAdvisory(store: ProductivityStore, at: number): TaskRecord[] {
  return store.tasks.filter(task => task.status === "open" && task.dueDate !== null && task.dueDate <= behaviorDate(at));
}
// TODO: human review of the debt forecast and Off Duty advisory copy supplied in the specification.
export function DebtForecast({ balance, fraction, focusedMinutes=-balance/fraction, recovery=false }: { balance: number; fraction: number;focusedMinutes?:number;recovery?:boolean }) {
  return balance < 0 ? <div className="debt-forecast" data-layout-id={layoutEditingBuild ? "debt-forecast-debt-forecast-498651" : undefined}>
    <span className="debt-forecast-label" data-layout-id={layoutEditingBuild ? "debt-forecast-debt-forecast-la-a29e25" : undefined}>Debt-free estimate</span>
    <span className="debt-forecast-duration" data-layout-id={layoutEditingBuild ? "debt-forecast-debt-forecast-du-7d888b" : undefined}>{debtForecastDuration(focusedMinutes)} focused Work</span>
    <small className="debt-forecast-ratio" data-layout-id={layoutEditingBuild ? "debt-forecast-debt-forecast-ra-368566" : undefined}>Ratio: 1/{Number((1 / fraction).toPrecision(8))}</small>
    <small data-layout-id={layoutEditingBuild ? "debt-forecast-bonuses-may-redu-1fce4e" : undefined}>{recovery?'Includes capped recovery':'Bonuses may reduce this'}</small>
  </div> : null;
}
export function OffDutyAdvisory({ tasks, onClose }: { tasks: TaskRecord[]; onClose: () => void }) {
  useEffect(() => { const timer = setTimeout(onClose, 5000); return () => clearTimeout(timer); }, [onClose]);
  return <div className="off-duty-advisory notification" role="alert" data-layout-id={layoutEditingBuild ? "off-duty-adviso-off-duty-advisor-75703b" : undefined}>
    <strong data-layout-id={layoutEditingBuild ? "off-duty-adviso-work-still-due-fab43b" : undefined}>Work still due</strong><ul data-layout-id={layoutEditingBuild ? "off-duty-adviso-ul-7a3172" : undefined}>{tasks.slice(0, 5).map(task => <li key={task.id} data-layout-id={layoutEditingBuild ? "off-duty-adviso-li-ce652c" : undefined}>{task.title}</li>)}</ul>
    {tasks.length > 5 && <small data-layout-id={layoutEditingBuild ? "off-duty-adviso-more-f6df1f" : undefined}>+{tasks.length - 5} more</small>}
    <span data-layout-id={layoutEditingBuild ? "off-duty-adviso-attention-704e1b" : undefined}>{tasks.length} {tasks.length === 1 ? "task still needs" : "tasks still need"} attention.</span>
    <button type="button" onClick={onClose} aria-label="Exit" data-layout-id={layoutEditingBuild ? "off-duty-adviso-exit-3e420d" : undefined}>×</button>
  </div>;
}

// TODO: human review of the specification-provided debt-entry notification copy.
export function DebtEntryNotice({ onClose }: { onClose: () => void }) {
  useEffect(() => { const timer = setTimeout(onClose, 4000); return () => clearTimeout(timer); }, [onClose]);
  return <div className="debt-entry-toast notification" role="alert" data-layout-id={layoutEditingBuild ? "debt-entry-noti-debt-entry-toast-7af2e3" : undefined}>
    <strong data-layout-id={layoutEditingBuild ? "debt-entry-noti-break-debt-start-c083a9" : undefined}>Break debt started</strong>
    <span data-layout-id={layoutEditingBuild ? "debt-entry-noti-work-will-repay-0fee74" : undefined}>Work will repay it before adding spendable break.</span>
  </div>;
}
