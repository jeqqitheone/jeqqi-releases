import type { TaskRecord } from "../../shared/types.ts";
import type { ProductivityStore } from "../utils/productivity.ts";
import { formatDuration } from "../utils/productivity.ts";
import { taskElapsed } from "../utils/task-elapsed.ts";
import { InfoHelp } from "./WalletResetHelp.tsx";

const duration=(n:number|null)=>n===null ? "Unavailable":formatDuration(n);
// TODO: human review of specification-provided Elapsed definition and existing history labels.
export function TaskElapsed({store,task,now,details=false}:{store:ProductivityStore;task:TaskRecord;now:number;details?:boolean}) {
  const elapsed=taskElapsed(store,task,now);
  return <span className="task-elapsed" data-task-elapsed={task.id}>
    <span>Elapsed {duration(elapsed.minutes)}</span>
    {details && <><InfoHelp label="Elapsed" text="How much active-duty time passed between first genuinely starting this task and completing it, excluding Off Duty." />
      <span className="task-elapsed-start">Started {elapsed.startedAt===null ? "Unavailable":new Date(elapsed.startedAt).toLocaleString()}</span>
      {task.taskClock?.runs.filter(run=>run.completedAt!==null).map(run=><span className="task-elapsed-snapshot" key={run.startedAt}>
        <span>Completed {new Date(run.completedAt!).toLocaleString()}</span>
        <span>Focused {duration(run.focusedMinutes)} · Elapsed {duration(run.minutes)} · Estimated {duration(run.estimateMinutes)}</span>
        <span>Committed estimate: {duration(run.committedEstimateMinutes)}</span>
      </span>)}
    </>}
  </span>;
}
