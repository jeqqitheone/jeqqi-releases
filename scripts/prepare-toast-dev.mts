import assert from "node:assert/strict";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {resolve,relative,isAbsolute} from "node:path";

const root=resolve("."),label=`toast-installed-${Date.now()}`,output=resolve("src-tauri/target",label),profile=resolve("src-tauri/target/qualification-profiles",label);
const base=JSON.parse(await readFile("src-tauri/tauri.conf.json","utf8")),dev=JSON.parse(await readFile("src-tauri/tauri.dev.conf.json","utf8"));
assert.equal(base.identifier,"com.jeqqi.desktop");assert.equal(base.version,"0.1.12");assert.equal(dev.identifier,"com.jeqqi.desktop.dev");
assert(!relative(root,profile).startsWith("..")&&!isAbsolute(relative(root,profile)));
const overlay={productName:"J.E.Q.Q.I. Toast Dev",identifier:dev.identifier,mainBinaryName:"jeqqi-toast-dev",bundle:{createUpdaterArtifacts:false,windows:{webviewInstallMode:{type:"skip"},nsis:{installMode:"currentUser"}}},app:{appDirectoriesOverride:profile,windows:dev.app.windows.map((window:unknown)=>({...window as object,title:"J.E.Q.Q.I. Toast Dev"}))}};
await mkdir(output,{recursive:true});await writeFile(`${output}/tauri.toast-dev.json`,JSON.stringify(overlay,null,2)+"\n",{flag:"wx"});
const receipt={label,output,profile,config:resolve(output,"tauri.toast-dev.json"),identity:dev.identifier,productName:overlay.productName,binary:overlay.mainBinaryName,version:base.version,productionInstallModified:false,productionConfigurationModified:false};
await writeFile(`${output}/preparation.json`,JSON.stringify(receipt,null,2)+"\n",{flag:"wx"});await writeFile("src-tauri/target/current-toast-package.json",JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
