import { layoutEditingBuild } from "../utils/layout-tags.ts";
import type {ProductivityStore} from '../utils/productivity.ts';
import type {TimerState} from '../../shared/types.ts';

export function FocusSessionHeading({store,state,now,visible}:{store:ProductivityStore;state:TimerState;now:number;visible:(section:string)=>boolean}) {
 const task=store.tasks.find(task=>task.id===store.activeTaskId);
 const elapsed=state.mode==='working'&&store.openTaskStartedAt!==null?(now-store.openTaskStartedAt)/60000:0;
 const next=store.checkpointMinutes.find(value=>value>elapsed);
 // TODO: human review of the compact task and checkpoint presentation.
 return <div data-layout-id={layoutEditingBuild ? "focussessionheading-div-6a425a53" : undefined} className="focus-session-heading"><div data-layout-id={layoutEditingBuild ? "focussessionheading-div-b5d1f205" : undefined} hidden={!visible('task')}><h1 data-layout-id={layoutEditingBuild ? "focussessionheading-h1-a7f52955" : undefined}>{task?.title??'No active task'}</h1><p data-layout-id={layoutEditingBuild ? "focussessionheading-p-37e571de" : undefined} hidden={!visible('category')}>{task?.category}</p></div><p data-layout-id={layoutEditingBuild ? "focussessionheading-p-31f98a49" : undefined} hidden={!visible('checkpoint')}>{next?`Next focus checkpoint: ${next}m`:'No checkpoint pending'}</p></div>;
}
