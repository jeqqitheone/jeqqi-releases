/** @jsxImportSource react */
import { useEffect } from "react";
import type { TaskRecord } from "../../shared/types.ts";
import { behaviorDate } from "../utils/behavior-days.ts";
import { formatDuration, type ProductivityStore } from "../utils/productivity.ts";
import "./economy-notices.css";

export function dueAdvisory(store: ProductivityStore, at: number): TaskRecord[] {
  return store.tasks.filter(task => task.status === "open" && task.dueDate !== null && task.dueDate <= behaviorDate(at));
}
// TODO: human review of the debt forecast and Off Duty advisory copy supplied in the specification.
export function DebtForecast({ balance, fraction }: { balance: number; fraction: number }) {
  return balance < 0 ? <p className="debt-forecast">About {formatDuration(-balance / fraction)} focused Work to debt-free at 1/{Number((1 / fraction).toPrecision(8))}<small>Task bonuses may reduce this.</small></p> : null;
}
export function OffDutyAdvisory({ tasks, onClose }: { tasks: TaskRecord[]; onClose: () => void }) {
  useEffect(() => { const timer = setTimeout(onClose, 5000); return () => clearTimeout(timer); }, [onClose]);
  return <div className="off-duty-advisory notification" role="alert">
    <strong>Work still due</strong><ul>{tasks.slice(0, 5).map(task => <li key={task.id}>{task.title}</li>)}</ul>
    {tasks.length > 5 && <small>+{tasks.length - 5} more</small>}
    <span>{tasks.length} {tasks.length === 1 ? "task still needs" : "tasks still need"} attention.</span>
    <button type="button" onClick={onClose} aria-label="Exit">×</button>
  </div>;
}
