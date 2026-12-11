import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {connect} from 'node:net';
const rules=resolve('cloud/firestore.rules'),before=createHash('sha256').update(await readFile(rules)).digest('hex');
const jar=resolve('src-tauri/target/firebase-emulators/cloud-firestore-emulator-v1.22.0.jar');assert.equal(createHash('sha256').update(await readFile(jar)).digest('hex'),'9b6498b7f62714d67f48f59b3818883cd682dbcd46b9f59511de81c97bb5166c');
const open=()=>new Promise<boolean>(done=>{const socket=connect({host:'127.0.0.1',port:8188});socket.once('connect',()=>{socket.destroy();done(true);});socket.once('error',()=>done(false));});assert(!await open(),'The disposable emulator port must be unused.');
const child=spawn(process.env.JEQQI_JAVA??'java',['-jar',jar,'--host','127.0.0.1','--port','8188','--project_id','demo-jeqqi-cloud','--rules',rules,'--single_project_mode','true'],{windowsHide:true,stdio:['ignore','pipe','pipe']});let output='';child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);child.on('error',e=>output+=String(e));let passed=false;
try{
 let ready=false;for(let i=0;i<120;i++){ready=await open();if(ready)break;assert.equal(child.exitCode,null,output);await new Promise(done=>setTimeout(done,250));}assert(ready,output);
 const qual=spawn(process.execPath,['--experimental-transform-types','--test','--test-concurrency=1','cloud/rules.qual.mjs','cloud/firebase-security.qual.mjs','quals/web-firestore.integration.mts'],{windowsHide:true,stdio:'inherit',env:{...process.env,FIRESTORE_EMULATOR_HOST:'127.0.0.1:8188'}});
 assert.equal(await new Promise((done,reject)=>{qual.once('exit',done);qual.once('error',reject);}),0);passed=true;
}finally{child.kill();assert.equal(createHash('sha256').update(await readFile(rules)).digest('hex'),before);await writeFile('src-tauri/target/browser-preparation/emulator.log',output);await writeFile('src-tauri/target/browser-preparation/emulator-result.json',JSON.stringify({passed,project:'demo-jeqqi-cloud',rulesSha256:before,productionRulesUnchanged:true,syntheticOnly:true},null,2));}
