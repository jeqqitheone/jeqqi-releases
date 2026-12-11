import React from "react";
import {act,create} from "react-test-renderer";
import {expect,test} from "vitest";
import {readFileSync} from "node:fs";
import {ProductivityHub} from "../src/frontend/components/ProductivityHub.tsx";
import {SCHOOL_KEY,newSchoolStore,schoolTaskPatch,saveSchoolStore} from "../src/frontend/utils/school-youtube.ts";
import {createFullBackup,restoreFullBackup} from "../src/frontend/utils/data-backup.ts";
import {saveProductivity,loadProductivity} from "../src/frontend/utils/productivity.ts";
import {timer,productivity,T0} from "./fixtures.ts";

test.each(["working","breaking","paused","tracking_paused","off_duty","idle"] as const)("retired YouTube workflow is absent in %s and legacy task information stays intact",mode=>{
 const task=schoolTaskPatch({...productivity().tasks[0],category:"School"},{requiresYoutube:true},10,T0);
 const store=productivity({tasks:[task]});saveProductivity(store);
 const school={...newSchoolStore(),settings:{...newSchoolStore().settings,enabled:true,blockName:"Old school block"}};saveSchoolStore(school);
 const before=localStorage.getItem(SCHOOL_KEY);let r!:ReturnType<typeof create>;
 act(()=>{r=create(<ProductivityHub store={store} setStore={()=>{}} timerState={timer({mode})} breakBalance={-15}/>);});
 expect(JSON.stringify(r.toJSON())).not.toContain("School YouTube");expect(JSON.stringify(r.toJSON())).not.toContain("Requires YouTube");
 expect(localStorage.getItem(SCHOOL_KEY)).toBe(before);act(()=>r.unmount());
 const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));
 expect(loadProductivity().tasks[0]).toMatchObject(task);expect(JSON.parse(localStorage.getItem(SCHOOL_KEY)!)).toEqual(school);
});
test("active entry points cannot import a School controller or direct command hook",()=>{
 for(const path of ["src/frontend/index.tsx","src/frontend/components/ColdTurkeySection.tsx"]){const source=readFileSync(path,"utf8");for(const old of ["useSchoolYoutube","SchoolYoutubeAccess","SchoolYoutubeSettings","useColdTurkey(","coldTurkeyAdapter("])expect(source).not.toContain(old);}
});
