import assert from "node:assert/strict";
import { readFileSync,writeFileSync,mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { releaseVersion } from "./release-version.mts";

export function ownerBuildSource(template:string,root:string,head:string,hash:string,version:string) {
 assert.match(head,/^[a-f0-9]{40}$/);assert.match(hash,/^[a-fA-F0-9]{64}$/);assert.equal(version,"0.1.11");
 const values:Record<string,string>={PROJECT_ROOT:root.replaceAll("'","''"),REVIEWED_HEAD:head,CONFIG_HASH:hash.toUpperCase(),VERSION:version};
 const source=Object.entries(values).reduce((text,[key,value])=>text.replaceAll(`__${key}__`,value),template);
 assert(!/__[A-Z_]+__/.test(source));return source;
}
if(process.argv[1]!==undefined&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
 const root=fileURLToPath(new URL("../",import.meta.url)),version=releaseVersion(root);
 assert.equal(version,"0.1.11");assert.equal(execFileSync("git",["status","--porcelain=v1","--untracked-files=all"],{cwd:root,encoding:"utf8"}).trim(),"");
 const head=execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim(),bytes=readFileSync(resolve(root,"src-tauri/tauri.conf.json")),hash=createHash("sha256").update(bytes).digest("hex"),config=JSON.parse(bytes.toString());
 assert.equal(config.identifier,"com.jeqqi.desktop");assert.equal(config.mainBinaryName,"jeqqi");assert.equal(config.bundle.createUpdaterArtifacts,true);assert.equal(config.plugins.updater.requireSignedVersion,true);
 const source=ownerBuildSource(readFileSync(resolve(root,"scripts/owner-local-build.ps1.template"),"utf8"),root,head,hash,version),path=resolve(root,`src-tauri/target/build-v${version}-owner.ps1`);
 mkdirSync(resolve(root,"src-tauri/target"),{recursive:true});writeFileSync(path,source,{flag:"wx"});
 writeFileSync(`${path}.preparation.json`,JSON.stringify({version,reviewedHead:head,configurationSha256:hash,helperSha256:createHash("sha256").update(source).digest("hex"),signingKeyAccessed:false,signedArtifactsGenerated:false},null,2),{flag:"wx"});
 console.log(path);
}
