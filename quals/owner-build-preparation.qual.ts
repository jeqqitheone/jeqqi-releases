import { expect,test } from "vitest";
import { readFileSync } from "node:fs";
import { ownerBuildSource } from "../scripts/prepare-owner-build.mts";
const template=readFileSync("scripts/owner-local-build.ps1.template","utf8"),head="a".repeat(40),hash="b".repeat(64);
test("owner helper pins the exact reviewed head, version, config and safely quoted project directory",()=>{
 const source=ownerBuildSource(template,"C:/Owner's/project",head,hash,"0.1.13");expect(source).toContain("C:/Owner''s/project");expect(source).toContain(head);expect(source).toContain(hash.toUpperCase());expect(source).not.toMatch(/__[A-Z_]+__/);expect(source).toContain("J.E.Q.Q.I._0.1.13_x64-setup.exe");
});
test("unexpected version, malformed HEAD or config hashes cannot produce a helper",()=>{
 expect(()=>ownerBuildSource(template,"C:/project","wrong",hash,"0.1.13")).toThrow();expect(()=>ownerBuildSource(template,"C:/project",head,"wrong","0.1.13")).toThrow();expect(()=>ownerBuildSource(template,"C:/project",head,hash,"0.1.10")).toThrow();expect(()=>ownerBuildSource(template+"__UNRESOLVED__","C:/project",head,hash,"0.1.13")).toThrow();
});
test("private prompt is after preflight and signing variables clear before artifact verification",()=>{
 const preflight=template.indexOf("if ($PreflightOnly)"),prompt=template.indexOf("Read-Host"),cleanup=template.indexOf("SetEnvironmentVariable('TAURI_SIGNING_PRIVATE_KEY_PASSWORD', $null"),verify=template.indexOf("$verification = & cargo run");expect(preflight).toBeLessThan(prompt);expect(prompt).toBeLessThan(cleanup);expect(cleanup).toBeLessThan(verify);expect(template).not.toMatch(/updater-manifest|git push|git tag|Start-Process|Invoke-WebRequest/);
});
