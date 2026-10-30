import {assertLocal} from "./local-records.ts";
export interface CanvasLink {
 identity:string;institution:string;courseId:string;assignmentId:string;course:string;url:string;description:string;
 officialDueAt:string|null;unlockAt:string|null;lockAt:string|null;submission:string|null;points:number|null;
 status:"active"|"unavailable";lastSyncedAt:number;baseline:{title:string;dueDate:string|null;dueTime:string|null};
}
export const canvasIdentity=(institution:string,courseId:string,assignmentId:string)=>`${institution}/courses/${courseId}/assignments/${assignmentId}`;
export function canvasUrlIdentity(value:string):string {
 const url=new URL(value);assertLocal(url.protocol==="https:"&&url.username===""&&url.password===""&&url.hash===""&&url.search==="");
 const ids=url.pathname.match(/^\/courses\/(\d+)\/assignments\/(\d+)\/?$/);assertLocal(ids!==null);return canvasIdentity(url.origin,ids[1],ids[2]);
}
export function validateCanvasLink(value:CanvasLink):void {
 assertLocal(value!==null&&typeof value==="object"&&/^\d+$/.test(value.courseId)&&/^\d+$/.test(value.assignmentId));
 const origin=new URL(value.institution);assertLocal(origin.protocol==="https:"&&origin.origin===value.institution&&value.identity===canvasIdentity(value.institution,value.courseId,value.assignmentId));
 assertLocal([value.course,value.description,value.url,value.baseline?.title].every(s=>typeof s==="string")&&value.url.startsWith("https://")&&Number.isFinite(value.lastSyncedAt));
 assertLocal([value.officialDueAt,value.unlockAt,value.lockAt].every(v=>v===null||typeof v==="string"&&Number.isFinite(Date.parse(v))));
 assertLocal(value.baseline.title.trim().length>0&&value.baseline.title.length<=500);
 assertLocal(value.baseline.dueDate===null||typeof value.baseline.dueDate==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value.baseline.dueDate)&&new Date(`${value.baseline.dueDate}T00:00:00Z`).toISOString().slice(0,10)===value.baseline.dueDate);
 assertLocal(value.baseline.dueTime===null||typeof value.baseline.dueTime==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.baseline.dueTime));
 assertLocal(value.submission===null||typeof value.submission==="string");assertLocal(value.points===null||typeof value.points==="number"&&Number.isFinite(value.points)&&value.points>=0);assertLocal(["active","unavailable"].includes(value.status));
}
