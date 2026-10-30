import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {connect} from "node:net";
const root=fileURLToPath(new URL("../",import.meta.url)),cache=resolve(root,"src-tauri/target/firebase-emulators"),file=resolve(cache,"cloud-firestore-emulator-v1.22.0.jar");
const expected="9b6498b7f62714d67f48f59b3818883cd682dbcd46b9f59511de81c97bb5166c";
await mkdir(cache,{recursive:true});
const bytes=await readFile(file).catch(async(error:NodeJS.ErrnoException)=>{assert.equal(error.code,"ENOENT");const response=await fetch("https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.22.0.jar");assert(response.ok);const value=Buffer.from(await response.arrayBuffer());assert.equal(createHash("sha256").update(value).digest("hex"),expected);await writeFile(file,value,{flag:"wx"});return value;});
assert.equal(createHash("sha256").update(bytes).digest("hex"),expected);
const rulesPath=resolve(root,"cloud/firestore.rules"),rulesHash=createHash("sha256").update(await readFile(rulesPath)).digest("hex");
const receipt=resolve(cache,"rules-verification.json");await writeFile(receipt,JSON.stringify({status:"running",rulesSha256:rulesHash,project:"demo-jeqqi-cloud"}));
const open=()=>new Promise<boolean>(done=>{const socket=connect({host:"127.0.0.1",port:8188});socket.once("connect",()=>{socket.destroy();done(true);});socket.once("error",()=>done(false));});
assert(!await open(),"The isolated emulator port must be unused.");
const child=spawn(process.env.JEQQI_JAVA??"java",["-jar",file,"--host","127.0.0.1","--port","8188","--project_id","demo-jeqqi-cloud","--rules",resolve(root,"cloud/firestore.rules"),"--single_project_mode","true"],{cwd:cache,windowsHide:true,stdio:["ignore","pipe","pipe"]});
let output="";child.stdout.on("data",data=>output+=data);child.stderr.on("data",data=>output+=data);child.on("error",error=>output+=String(error));
let passed=false;
try {
 let ready=false;for(let i=0;i<120;i++){ready=await open();if(ready)break;assert(child.exitCode===null,output);await new Promise(resolve=>setTimeout(resolve,250));}assert(ready,output);
 const qual=spawn(process.execPath,["--test","--test-concurrency=1",resolve(root,"cloud/rules.qual.mjs"),resolve(root,"cloud/firebase-security.qual.mjs")],{cwd:resolve(root,"cloud"),windowsHide:true,stdio:"inherit",env:{...process.env,FIRESTORE_EMULATOR_HOST:"127.0.0.1:8188"}});
 const code=await new Promise<number|null>((done,reject)=>{qual.on("exit",done);qual.on("error",reject);});assert.equal(code,0);
 assert.equal(createHash("sha256").update(await readFile(rulesPath)).digest("hex"),rulesHash);passed=true;
}finally{child.kill();await writeFile(resolve(cache,"qualification-emulator.log"),output);await writeFile(receipt,JSON.stringify({status:passed?"passed":"failed",rulesSha256:rulesHash,project:"demo-jeqqi-cloud",host:"127.0.0.1:8188",emulatorSha256:expected,node:process.version,completedAt:new Date().toISOString(),qualifications:["rules.qual.mjs","firebase-security.qual.mjs"]},null,2));}
