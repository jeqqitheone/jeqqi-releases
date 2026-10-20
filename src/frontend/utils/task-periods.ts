import { calendarWeeks, DEFAULT_WEEK_START, localDateKey, type WeekStart } from "./calendar.ts";
import type { TaskRecord } from "../../shared/types.ts";
// TODO: human review of specification-provided due-period labels. Weeks run Sunday through Saturday.
export const PERIODS = ["All","Today","This Week","Next Week","This Month","Next Month","This Year","Later","No Due Date"] as const;
export type TaskPeriod = typeof PERIODS[number];
type Group = Exclude<TaskPeriod,"All"> | "Past due" | "Completed";
const key = localDateKey;
// The legacy Sunday assumption above is superseded by the configured calendar boundary.
export function taskPeriod(task:TaskRecord, now:number, start:WeekStart=DEFAULT_WEEK_START):Group {
  if (task.status === "completed") return "Completed";
  if (task.dueDate === null) return "No Due Date";
  const date=new Date(now),today=key(date),year=date.getFullYear(),month=date.getMonth();
  const weeks=calendarWeeks(now,start);
  const end=(date:Date)=>localDateKey(new Date(date.getFullYear(),date.getMonth(),date.getDate()-1));
  const ends:[[Group,string],...Array<[Group,string]>]=[["Past due",key(new Date(year,month,date.getDate()-1))],["Today",today],["This Week",end(weeks.current.end)],["Next Week",end(weeks.next.end)],["This Month",key(new Date(year,month+1,0))],["Next Month",key(new Date(year,month+2,0))],["This Year",`${year}-12-31`],["Later","9999-12-31"]];
  return ends.find(([,end])=>task.dueDate!<=end)![0];
}
export function periodGroups(tasks:TaskRecord[], period:TaskPeriod, now:number, start:WeekStart=DEFAULT_WEEK_START):Array<{period:Group;tasks:TaskRecord[]}> {
  // Inclusive filter horizons are independent of the exclusive headings used by All.
  if (period !== "All") {
    const date = new Date(now), year = date.getFullYear(), month = date.getMonth();
    const weeks = calendarWeeks(now, start);
    const bounds: Record<Exclude<TaskPeriod, "All" | "No Due Date">, readonly [string, string]> = {
      Today: [key(date), key(new Date(year, month, date.getDate() + 1))],
      "This Week": [key(date), key(weeks.current.end)],
      "Next Week": [key(weeks.next.start), key(weeks.next.end)],
      "This Month": [key(new Date(year, month, 1)), key(new Date(year, month + 1, 1))],
      "Next Month": [key(new Date(year, month + 1, 1)), key(new Date(year, month + 2, 1))],
      "This Year": [`${year}-01-01`, `${year + 1}-01-01`],
      Later: [`${year + 1}-01-01`, "~"],
    };
    const selected = tasks.filter(task => task.status !== "completed" && (period === "No Due Date"
      ? task.dueDate === null
      : task.dueDate !== null && task.dueDate >= bounds[period][0] && task.dueDate < bounds[period][1]));
    return selected.length === 0 ? [] : [{ period, tasks: selected }];
  }
  const order:Group[]=["Past due",...PERIODS.slice(1) as Exclude<TaskPeriod,"All">[],"Completed"];
  return order.map(label=>({period:label,tasks:tasks.filter(task=>taskPeriod(task,now,start)===label)})).filter(group=>group.tasks.length>0);
}
