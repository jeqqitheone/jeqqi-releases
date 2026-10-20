import { layoutEditingBuild } from "../utils/layout-tags.ts";
import type { TaskRecord } from "../../shared/types.ts";
import type { ProductivityStore } from "../utils/productivity.ts";
import { formatDuration } from "../utils/productivity.ts";
import { taskElapsed,projectedTaskRuns } from "../utils/task-elapsed.ts";
import { InfoHelp } from "./WalletResetHelp.tsx";

const duration=(n:number|null)=>n===null ? "Unavailable":formatDuration(n);
// TODO: human review of specification-provided Elapsed definition and existing history labels.
export function TaskElapsed({store,task,now,details=false}:{store:ProductivityStore;task:TaskRecord;now:number;details?:boolean}) {
  const elapsed=taskElapsed(store,task,now);
  return <span className="task-elapsed" data-task-elapsed={task.id} data-layout-id={layoutEditingBuild ? "task-elapsed-task-elapsed-4dc3cf" : undefined}>
    <span data-layout-id={layoutEditingBuild ? "task-elapsed-elapsed-4c93e7" : undefined}>Elapsed {elapsed.incomplete&&elapsed.minutes!==null?"≥ ":""}{duration(elapsed.minutes)}</span>
    {elapsed.incomplete&&elapsed.minutes!==null&&<span className="text-xs" data-layout-id={layoutEditingBuild ? "task-elapsed-recorded-time-an-ceaed0" : undefined}>Recorded time; an unobserved interval is excluded.</span>}
    {details && <><InfoHelp label="Elapsed" text="How much active-duty time passed between first genuinely starting this task and completing it, excluding Off Duty."  layoutId={layoutEditingBuild ? "task-elapsed-info-help-9ecf61" : undefined}/>
      <span className="task-elapsed-start" data-layout-id={layoutEditingBuild ? "task-elapsed-task-elapsed-sta-6ef366" : undefined}>Started {elapsed.startedAt===null ? "Unavailable":new Date(elapsed.startedAt).toLocaleString()}</span>
      {projectedTaskRuns(store,task).filter(run=>run.completedAt!==null).map(run=><span className="task-elapsed-snapshot" key={run.startedAt} data-layout-id={layoutEditingBuild ? "task-elapsed-task-elapsed-sna-7050d6" : undefined}>
        <span data-layout-id={layoutEditingBuild ? "task-elapsed-completed-772350" : undefined}>Completed {new Date(run.completedAt!).toLocaleString()}</span>
        <span data-layout-id={layoutEditingBuild ? "task-elapsed-focused-elapsed-915411" : undefined}>Focused {duration(run.focusedMinutes)} · Elapsed {duration(run.minutes)} · Estimated {duration(run.estimateMinutes)}</span>
        <span data-layout-id={layoutEditingBuild ? "task-elapsed-committed-estima-cdfe02" : undefined}>Committed estimate: {duration(run.committedEstimateMinutes)}</span>
      </span>)}
    </>}
  </span>;
}
