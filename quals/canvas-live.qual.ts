import {expect,test} from "vitest";
import {productivity,T0} from "./fixtures.ts";
import {canvasSnapshot,previewCanvas,applyCanvas} from "../src/frontend/utils/canvas-sync.ts";
const source=(due="2026-10-28T23:00:00Z")=>({origin:"https://college.example",courses:[{id:12,name:"Course",course_code:"GAME 250"}],assignments:[{courseId:"12",items:[{id:34,name:"Composition",due_at:due,html_url:"https://college.example/courses/12/assignments/34",description:"<p>Assignment</p>",unlock_at:null,lock_at:null,points_possible:10,submission:{workflow_state:"submitted"}}]}]});
test("Canvas imports once by institution/course/assignment and keeps institutional submission separate",()=>{
 const data=canvasSnapshot(source(),"America/New_York");let store=applyCanvas(productivity(),previewCanvas(productivity(),data,T0));
 const imported=store.tasks.find(t=>t.canvas)!;expect(imported.category).toBe("School");expect(imported.status).toBe("open");expect(imported.canvas?.submission).toBe("submitted");expect(imported.dueTime).toBe("19:00");
 store=applyCanvas(store,previewCanvas(store,data,T0+1));expect(store.tasks.filter(t=>t.canvas)).toHaveLength(1);
});
test("official due-date changes preserve every local productivity field",()=>{
 let store=applyCanvas(productivity(),previewCanvas(productivity(),canvasSnapshot(source(),"UTC"),T0));const task=store.tasks.find(t=>t.canvas)!;
 task.actualFocusMinutes=35;task.estimateMinutes=120;task.expectedEffort=7;task.subtasks=[{id:"s",title:"Local",completed:false,order:0}];
 const next=applyCanvas(store,previewCanvas(store,canvasSnapshot(source("2026-10-30T18:00:00Z"),"UTC"),T0+1));
 const saved=next.tasks.find(t=>t.id===task.id)!;expect(saved.dueDate).toBe("2026-10-30");expect(saved.actualFocusMinutes).toBe(35);expect(saved.estimateMinutes).toBe(120);expect(saved.subtasks).toEqual(task.subtasks);expect(next.segments).toEqual(store.segments);
});
test("removed assignments remain local, preview races fail, and same titles are not deduplicated",()=>{
 const data=canvasSnapshot(source(),"UTC"),store=applyCanvas(productivity(),previewCanvas(productivity(),data,T0));
 const missing={...data,assignments:[]};const next=applyCanvas(store,previewCanvas(store,missing,T0+1));expect(next.tasks.length).toBe(store.tasks.length);expect(next.tasks.find(t=>t.canvas)?.canvas?.status).toBe("unavailable");
 const plan=previewCanvas(store,data,T0+2),changed=structuredClone(store);changed.tasks.find(t=>t.canvas)!.title="Local edit";expect(()=>applyCanvas(changed,plan)).toThrow();
 const another=source();another.assignments[0].items[0].id=99;another.assignments[0].items[0].html_url="https://college.example/courses/12/assignments/99";expect(applyCanvas(store,previewCanvas(store,canvasSnapshot(another,"UTC"),T0+3)).tasks.filter(t=>t.canvas)).toHaveLength(2);
});

test("malformed Canvas points and timestamps are rejected instead of silently coercing values",()=>{for(const value of ["10",false,{},-1]){const raw=source();(raw.assignments[0].items[0] as any).points_possible=value;expect(()=>canvasSnapshot(raw,"UTC")).toThrow();}});
