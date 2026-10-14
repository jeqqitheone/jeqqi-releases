import {appendProductivityEvent,type ProductivityStore} from "./productivity.ts";
import {assertLocal} from "./local-records.ts";
export const validSubtaskTitle=(title:string)=>title.trim().length>0&&title.length<=500;
export function renameSubtask(store:ProductivityStore,taskId:string,subtaskId:string,title:string,at:number):ProductivityStore {
  const task=store.tasks.find(item=>item.id===taskId),subtask=task?.subtasks.find(item=>item.id===subtaskId);
  assertLocal(task!==undefined&&subtask!==undefined&&validSubtaskTitle(title)&&Number.isFinite(at));
  return title===subtask.title?store:appendProductivityEvent({...store,tasks:store.tasks.map(item=>item.id===taskId?{...item,subtasks:item.subtasks.map(child=>child.id===subtaskId?{...child,title}:child)}:item)},"subtask_renamed",at,{taskId,subtaskId,before:subtask.title,after:title});
}
