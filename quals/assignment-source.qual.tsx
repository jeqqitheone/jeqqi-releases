import React from "react";
import {act,create} from "react-test-renderer";
import {expect,test} from "vitest";
import {AssignmentSource} from "../src/frontend/components/AssignmentSource.tsx";
import {productivity,T0} from "./fixtures.ts";
import {applyCanvas,canvasSnapshot,previewCanvas} from "../src/frontend/utils/canvas-sync.ts";
test("imported source details expose course, official deadline and submission without rendering source HTML",()=>{
 const snapshot=canvasSnapshot({origin:"https://college.example",courses:[{id:12,name:"GAME 250"}],assignments:[{courseId:"12",items:[{id:34,name:"Assignment",due_at:"2026-10-28T16:00:00Z",description:'<img src="https://untrusted.invalid" onerror="alert(1)">',submission:{workflow_state:"submitted"}}]}]},"UTC");
 const store=applyCanvas(productivity(),previewCanvas(productivity(),snapshot,T0)),task=store.tasks.at(-1)!;let r:ReturnType<typeof create>;act(()=>{r=create(<AssignmentSource task={task}/>);});expect(r!.root.findAllByType("img")).toHaveLength(0);expect(r!.root.findByType("a").props.href).toBe(task.canvas!.identity);expect(JSON.stringify(r!.toJSON())).toContain("GAME 250");expect(task.status).toBe("open");act(()=>r!.unmount());
});
