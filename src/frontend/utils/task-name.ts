import {assertLocal} from './local-records.ts';
import type {ProductivityStore} from './productivity.ts';
export const validTaskName=(name:string)=>name.trim().length>0&&name.length<=500;
export function renameTask(store:ProductivityStore,id:string,name:string):ProductivityStore {
 assertLocal(validTaskName(name)&&store.tasks.some(t=>t.id===id));
 return {...store,tasks:store.tasks.map(t=>t.id===id?{...t,title:name.trim()}:t)};
}
