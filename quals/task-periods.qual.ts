import { expect, test } from "vitest";
import { periodGroups, taskPeriod, PERIODS } from "../src/frontend/utils/task-periods.ts";
import { browserDefaults, queryTasks } from "../src/frontend/utils/task-browser.ts";
import { productivity } from "./fixtures.ts";
const now = +new Date(2026,9,14,12);
const task = (dueDate:string|null) => ({...productivity().tasks[0],dueDate});
test.each([["2026-10-14","Today"],["2026-10-17","This Week"],["2026-10-18","Next Week"],["2026-10-25","This Month"],["2026-11-01","Next Month"],["2026-12-01","This Year"],["2027-01-01","Later"],[null,"No Due Date"],["2026-10-13","Past due"]] as const)("%s belongs only to %s",(date,period)=>expect(taskPeriod(task(date),now)).toBe(period));
test("calendar midnight and Sunday advance date and week membership",()=>{
 expect(taskPeriod(task("2026-10-14"),+new Date(2026,9,14,23,59))).toBe("Today");
 expect(taskPeriod(task("2026-10-14"),+new Date(2026,9,15))).toBe("Past due");
 expect(taskPeriod(task("2026-10-18"),+new Date(2026,9,17))).toBe("Next Week");
 expect(taskPeriod(task("2026-10-19"),+new Date(2026,9,18))).toBe("This Week");
});
test("week/month/year overlaps use first matching period without duplicates",()=>{
 for(const date of [new Date(2026,9,31),new Date(2026,11,31),new Date(2027,0,1)]){
  const tasks=Array.from({length:70},(_,i)=>{const due=new Date(+date);due.setDate(due.getDate()+i);return {...task(`${due.getFullYear()}-${String(due.getMonth()+1).padStart(2,"0")}-${String(due.getDate()).padStart(2,"0")}`),id:String(i)};});
  const groups=periodGroups(tasks,"All",+date);expect(groups.flatMap(g=>g.tasks)).toHaveLength(70);expect(new Set(groups.flatMap(g=>g.tasks.map(t=>t.id))).size).toBe(70);
 }
 expect(taskPeriod(task("2027-01-01"),+new Date(2026,11,31))).toBe("This Week");
});
test("All groups filtered tasks and retains selected sort inside groups",()=>{
 const store=productivity({tasks:[{...task("2026-10-16"),id:"a",category:"School",expectedEffort:2},{...task("2026-10-16"),id:"b",category:"School",expectedEffort:9},{...task("2026-10-16"),id:"c",category:"Work"}]});
 const prefs=browserDefaults();prefs.filters.categories=["School"];prefs.sort=["effort-high"];
 const before=JSON.stringify({store,prefs});const sorted=queryTasks(store,prefs,now);
 expect(periodGroups(sorted,"This Week",now)[0].tasks.map(t=>t.id)).toEqual(["b","a"]);
 expect(periodGroups(sorted,"All",now).flatMap(g=>g.tasks.map(t=>t.id))).toEqual(["b","a"]);
 expect(periodGroups(sorted,"Today",now)).toEqual([]);expect(JSON.stringify({store,prefs})).toBe(before);
 expect(PERIODS).not.toContain("Past due");
});
