import {cloudConsent,saveCloudState} from "../src/frontend/utils/cloud-sync.ts";
import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {afterEach,expect,test,vi} from "vitest";
import {invoke} from "@tauri-apps/api/core";
import {CanvasConnection} from "../src/frontend/components/CanvasConnection.tsx";
import {AccountCloud} from "../src/frontend/components/AccountCloud.tsx";
import {ConnectionsSettings} from "../src/frontend/components/ConnectionsSettings.tsx";
import {connectionConfig} from "../src/frontend/utils/native-connections.ts";
import {productivity,T0} from "./fixtures.ts";
vi.mock("@tauri-apps/api/core",()=>({isTauri:()=>true,invoke:vi.fn()}));
let r:ReactTestRenderer;afterEach(()=>act(()=>r?.unmount()));
const events=()=>{const target=new EventTarget();vi.stubGlobal("window",target);vi.stubGlobal("addEventListener",target.addEventListener.bind(target));vi.stubGlobal("removeEventListener",target.removeEventListener.bind(target));};
const button=(label:string)=>r.root.findAllByType("button").find(n=>n.props.children===label)!;
test("Google Desktop registration credential uses the native vault boundary, clears its password field and never authenticates or uploads by saving",async()=>{
 events();localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify(productivity()));const entries=()=>Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)!).map(k=>[k,localStorage.getItem(k)]));const before=entries();
 vi.mocked(invoke).mockImplementation(async(command,args:any)=>{switch(command){case "connections_status":return {config:{...connectionConfig(),googleClientId:"public-desktop"},google:false,canvas:false,notion:false,dev:true};case "connections_connect_token":expect(args).toEqual({provider:"google-client",secret:"synthetic-client-secret",institutionPermits:false});return;default:throw new Error(`Unexpected synthetic IPC ${command}`);}});
 await act(async()=>{r=create(<ConnectionsSettings/>);});const input=()=>r.root.findByProps({"aria-label":"Google Desktop client secret"});expect(input().props.type).toBe("password");
 act(()=>input().props.onChange({target:{value:"synthetic-client-secret"}}));await act(async()=>button("Save in Windows Credential Manager").props.onClick());expect(input().props.value).toBe("");expect(invoke).toHaveBeenCalledWith("connections_connect_token",{provider:"google-client",secret:"synthetic-client-secret",institutionPermits:false});
 expect(entries()).toEqual(before);expect(JSON.stringify(entries())).not.toContain("synthetic-client-secret");expect(vi.mocked(invoke).mock.calls.some(([command])=>["google_connect","cloud_backups"].includes(command))).toBe(false);
});
test("synthetic Canvas connection discovers courses before reading assignments, filters selection and previews before import",async()=>{
 events();localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify(productivity()));
 vi.mocked(invoke).mockImplementation(async(command,args:any)=>{expect(command).toBe("canvas_read");const courses=[{id:12,name:"GAME 250"},{id:13,name:"Other"}];return {origin:"https://college.example",courses,assignments:args.coursesOnly?[]:[{courseId:"12",items:[{id:34,name:"Imported",due_at:"2026-10-28T16:00:00Z"}]}]};});
 await act(async()=>{r=create(<CanvasConnection connected/>);});expect(invoke).toHaveBeenCalledWith("canvas_read",{courseIds:[],coursesOnly:true});
 act(()=>r.root.findAllByProps({type:"checkbox"})[0].props.onChange({target:{checked:true}}));
 await act(async()=>button("Sync Now").props.onClick());expect(invoke).toHaveBeenLastCalledWith("canvas_read",{courseIds:["12"],coursesOnly:false});expect(JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).tasks).toHaveLength(1);
 act(()=>button("Import assignments").props.onClick());const tasks=JSON.parse(localStorage.getItem("thirdtimer_productivity_v1")!).tasks;expect(tasks).toHaveLength(2);expect(tasks[1].canvas.assignmentId).toBe("34");expect(tasks[0].actualFocusMinutes).toBe(7);
});
test("synthetic Google sign-in binds public identity without uploading or replacing local records, and sign-out clears binding",async()=>{
 events();localStorage.setItem("thirdtimer_productivity_v1",JSON.stringify(productivity()));const before=localStorage.getItem("thirdtimer_productivity_v1");
 vi.mocked(invoke).mockImplementation(async command=>{switch(command){case "connections_status":return {config:{...connectionConfig(),googleClientId:"public-desktop"},google:false,canvas:false,notion:false,dev:true};case "google_identity":return null;case "google_connect":return {subject:"synthetic-owner",email:"synthetic@example.invalid",name:"Synthetic",accessToken:"never-persist"};case "connections_disconnect":return;default:throw new Error(`Unexpected synthetic IPC ${command}`);}});
 await act(async()=>{r=create(<AccountCloud/>);});await act(async()=>button("Continue with Google").props.onClick());expect(localStorage.getItem("thirdtimer_productivity_v1")).toBe(before);expect(localStorage.getItem("thirdtimer_local_profile_v1")).not.toContain("never-persist");expect(button("Back Up Now").props.disabled).toBe(true);expect(vi.mocked(invoke).mock.calls.some(([command])=>command==="cloud_backups")).toBe(false);
 act(()=>{const cloud=cloudConsent("synthetic-owner");saveCloudState({...cloud,error:"Synthetic offline"});});expect(JSON.stringify(r.toJSON())).toContain("Synthetic offline");
 await act(async()=>button("Sign Out").props.onClick());expect(JSON.parse(localStorage.getItem("thirdtimer_local_profile_v1")!).google).toBeNull();expect(localStorage.getItem("thirdtimer_productivity_v1")).toBe(before);
});
