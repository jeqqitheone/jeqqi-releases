import type { TaskRecord } from "../../shared/types.ts";
// TODO: human review of specification-provided due-period labels. Weeks run Sunday through Saturday.
export const PERIODS = ["All","Today","This Week","Next Week","This Month","Next Month","This Year","Later","No Due Date"] as const;
export type TaskPeriod = typeof PERIODS[number];
type Group = Exclude<TaskPeriod,"All"> | "Past due" | "Completed";
const key = (d:Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export function taskPeriod(task:TaskRecord, now:number):Group {
  if (task.status === "completed") return "Completed";
  if (task.dueDate === null) return "No Due Date";
  const date=new Date(now),today=key(date),year=date.getFullYear(),month=date.getMonth();
  const week=new Date(year,month,date.getDate()+6-date.getDay()),nextWeek=new Date(week.getFullYear(),week.getMonth(),week.getDate()+7);
  const ends:[[Group,string],...Array<[Group,string]>]=[["Past due",key(new Date(year,month,date.getDate()-1))],["Today",today],["This Week",key(week)],["Next Week",key(nextWeek)],["This Month",key(new Date(year,month+1,0))],["Next Month",key(new Date(year,month+2,0))],["This Year",`${year}-12-31`],["Later","9999-12-31"]];
  return ends.find(([,end])=>task.dueDate!<=end)![0];
}
export function periodGroups(tasks:TaskRecord[], period:TaskPeriod, now:number):Array<{period:Group;tasks:TaskRecord[]}> {
  const order:Group[]=["Past due",...PERIODS.slice(1) as Exclude<TaskPeriod,"All">[],"Completed"];
  return order.map(label=>({period:label,tasks:tasks.filter(task=>taskPeriod(task,now)===label)})).filter(group=>group.tasks.length>0 && (period==="All"||group.period===period));
}
