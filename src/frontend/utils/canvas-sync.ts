import type {TaskRecord} from "../../shared/types.ts";
import {createTask,type ProductivityStore} from "./productivity.ts";
import {assertLocal} from "./local-records.ts";
import {canvasIdentity,validateCanvasLink,type CanvasLink} from "./canvas-records.ts";
export interface CanvasSnapshot {origin:string;courses:Array<{id:string;name:string}>;completeCourses:string[];assignments:CanvasLink[]}
export interface CanvasRow {identity:string;taskId:string|null;before:string|null;source:CanvasLink;fields:CanvasLink["baseline"];status:"created"|"updated"|"unchanged"|"conflict"|"unavailable";conflicts:string[]}
export interface CanvasPreview {at:number;rows:CanvasRow[]}
const numberId=(value:unknown):string=>{assertLocal(typeof value==="number"&&Number.isSafeInteger(value)&&value>=0||typeof value==="string"&&/^\d+$/.test(value));return String(value);};
const instant=(value:unknown):string|null=>{assertLocal(value===null||value===undefined||typeof value==="string"&&Number.isFinite(Date.parse(value)));return value==null?null:value as string;};
export function deadline(value:string|null,timezone:string):{dueDate:string|null;dueTime:string|null}{
 if(value===null)return {dueDate:null,dueTime:null};
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(value));const part=(key:string)=>parts.find(p=>p.type===key)!.value;
 return {dueDate:`${part("year")}-${part("month")}-${part("day")}`,dueTime:`${part("hour")}:${part("minute")}`};
}
export function canvasSnapshot(raw:unknown,timezone:string):CanvasSnapshot {
 const data=raw as {origin:string;courses:Array<Record<string,unknown>>;assignments:Array<{courseId:string;items:Array<Record<string,unknown>>}>};
 assertLocal(data!==null&&Array.isArray(data.courses)&&Array.isArray(data.assignments));const origin=new URL(data.origin);assertLocal(origin.protocol==="https:"&&origin.origin===data.origin);
 const courses=data.courses.map(c=>({id:numberId(c.id),name:String(c.course_code??c.name??c.id)}));assertLocal(new Set(courses.map(c=>c.id)).size===courses.length);
 const completeCourses=data.assignments.map(group=>numberId(group.courseId));assertLocal(new Set(completeCourses).size===completeCourses.length);
 const assignments=data.assignments.flatMap(group=>{const course=courses.find(c=>c.id===group.courseId);assertLocal(course!==undefined&&Array.isArray(group.items));return group.items.map(item=>{
  const assignmentId=numberId(item.id),title=item.name;assertLocal(typeof title==="string"&&title.trim().length>0&&title.length<=500);
  const officialDueAt=instant(item.due_at),submission=item.submission as {workflow_state?:string}|undefined;
  const link:CanvasLink={identity:canvasIdentity(origin.origin,group.courseId,assignmentId),institution:origin.origin,courseId:group.courseId,assignmentId,course:course.name,url:typeof item.html_url==="string"?item.html_url:canvasIdentity(origin.origin,group.courseId,assignmentId),description:typeof item.description==="string"?item.description:"",officialDueAt,unlockAt:instant(item.unlock_at),lockAt:instant(item.lock_at),submission:submission?.workflow_state??null,points:item.points_possible==null?null:item.points_possible as number,status:"active",lastSyncedAt:0,baseline:{title,...deadline(officialDueAt,timezone)}};
  validateCanvasLink(link);return link;
 });});assertLocal(new Set(assignments.map(a=>a.identity)).size===assignments.length);return {origin:origin.origin,courses,completeCourses,assignments};
}
const signature=(task:TaskRecord)=>JSON.stringify(task);
export function previewCanvas(store:ProductivityStore,snapshot:CanvasSnapshot,at:number):CanvasPreview {
 assertLocal(Number.isFinite(at));
 const rows:CanvasRow[]=snapshot.assignments.map(source=>{
  const matches=store.tasks.filter(task=>task.canvas?.identity===source.identity||task.external?.canvasIdentity===source.identity);assertLocal(matches.length<=1);const task=matches[0];
  const fields={...source.baseline,title:task?.external?task.title:source.baseline.title};
  const conflicts=task===undefined?[]:(Object.keys(fields) as Array<keyof typeof fields>).filter(key=>task[key]!==(task.canvas?.baseline??task.external?.baseline??fields)[key]&&task[key]!==fields[key]);
  const changed=task!==undefined&&((Object.keys(fields) as Array<keyof typeof fields>).some(k=>task[k]!==fields[k])||Object.entries(source).some(([k,v])=>!["lastSyncedAt","baseline"].includes(k)&&JSON.stringify(task.canvas?.[k as keyof CanvasLink])!==JSON.stringify(v)));
  return {identity:source.identity,taskId:task?.id??null,before:task?signature(task):null,source:{...source,lastSyncedAt:at},fields,status:task===undefined?"created":conflicts.length?"conflict":changed?"updated":"unchanged",conflicts};
 });
 const absent=store.tasks.filter(t=>t.canvas?.institution===snapshot.origin&&snapshot.completeCourses.includes(t.canvas.courseId)&&!snapshot.assignments.some(a=>a.identity===t.canvas!.identity));
 absent.forEach(task=>rows.push({identity:task.canvas!.identity,taskId:task.id,before:signature(task),source:{...task.canvas!,status:"unavailable",lastSyncedAt:at},fields:task.canvas!.baseline,status:"unavailable",conflicts:[]}));
 return {at,rows};
}
export function applyCanvas(store:ProductivityStore,preview:CanvasPreview,choices:Record<string,"external"|"skip">={}):ProductivityStore {
 const tasks=[...store.tasks];
 preview.rows.forEach(row=>{
  const index=tasks.findIndex(t=>t.id===row.taskId),task=tasks[index];assertLocal(row.taskId===null?!tasks.some(t=>t.canvas?.identity===row.identity):task!==undefined&&signature(task)===row.before);
  const choice=choices[row.identity]??(row.status==="conflict"?"skip":"external");
  if(choice==="skip")return;
  if(task===undefined){tasks.push({...createTask(row.fields.title,"School",null),...row.fields,canvas:row.source,manualOrder:Math.max(-1,...tasks.map((t,i)=>t.manualOrder??i))+1});return;}
  tasks[index]=row.status==="unavailable"?{...task,canvas:row.source}:{...task,...row.fields,canvas:row.source};
 });return {...store,tasks};
}
