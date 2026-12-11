import {test,expect} from "vitest";
import {spawnSync} from "node:child_process";
import {mkdirSync,mkdtempSync} from "node:fs";
import {resolve,join} from "node:path";
test("Windows service packaging, recovery gates and rollback are qualified without installing or starting a service",()=>{
 const root=resolve("src-tauri/target/controller-package-quals");mkdirSync(root,{recursive:true});const scratch=join(mkdtempSync(join(root,"run-")),"disposable");
 const result=spawnSync("powershell.exe",["-NoProfile","-ExecutionPolicy","Bypass","-File","controller/quals/packaging.ps1","-Scratch",scratch],{encoding:"utf8",windowsHide:true,timeout:30000});
 expect(result.error).toBeUndefined();expect(result.status,result.stderr).toBe(0);const report=JSON.parse(result.stdout);expect(report.Count).toBeGreaterThanOrEqual(20);expect(report.ActualServiceCommands).toBe(0);expect(report.ActualVendorCommands).toBe(0);expect(report.LiveSecretsGenerated).toBe(0);
},35000);
