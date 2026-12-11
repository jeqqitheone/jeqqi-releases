import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {preview} from 'vite';
import {chromium,firefox,webkit} from 'playwright-core';
const remote=process.env.JEQQI_WEB_PREVIEW_URL,origin=remote??'http://127.0.0.1:1443';
const replayRun=process.env.JEQQI_SYNTHETIC_RUN_ID,replayHash=process.env.JEQQI_SYNTHETIC_HASH;assert.equal(replayRun===undefined,replayHash===undefined);
assert(remote===undefined||/^https:\/\/jeqqi-c81e4--browser-review-[a-z0-9-]+\.web\.app$/.test(remote));
const config=JSON.parse(readFileSync('firebase.web.json','utf8')),headers=Object.fromEntries(config.hosting.headers[0].headers.map((row:{key:string;value:string})=>[row.key,row.value]));
const server=remote?null:await preview({configFile:'vite.web.config.mts',mode:'web',preview:{port:1443,strictPort:true,headers}});
const workerFile=readdirSync('web-dist/assets').find(file=>/^synthetic-worker-.*\.js$/.test(file))!;assert(workerFile);
const results=[];
try{
 for(const [name,type,options] of [['Chromium',chromium,{channel:'msedge'}],['Firefox',firefox,{}],['WebKit',webkit,{}]] as const){
  const browser=await type.launch({...options,headless:true,timeout:20000});
  try{
   const context=await browser.newContext(),page=await context.newPage(),errors:string[]=[],cloud:string[]=[];
   page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>{if(new URL(request.url()).hostname==='firestore.googleapis.com')cloud.push(request.method());});
   await page.goto(`${origin}/qualification`);await page.getByText('Sign in with Google to qualify an isolated synthetic backup.',{exact:false}).waitFor();assert(await page.getByRole('button',{name:'Run synthetic-only cloud qualification'}).isDisabled());
   const result=await page.evaluate(async ({url,run})=>{
    localStorage.setItem('jeqqi.web.v1.account-synthetic.protected-sentinel','Synthetic original workspace');
    const snapshot=()=>JSON.stringify(Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>{const key=localStorage.key(i)!;return [key,localStorage.getItem(key)];})));
    const before=snapshot(),worker=new Worker(url,{type:'module'});
    const call=(action:string,value:unknown)=>new Promise<any>((resolve,reject)=>{const id=crypto.randomUUID();worker.onmessage=event=>event.data.error?reject(new Error(event.data.error)):resolve(event.data.result);worker.onerror=()=>reject(new Error('Synthetic worker failed.'));worker.postMessage({id,action,value});});
    try{const source=await call('prepare',{run:run??crypto.randomUUID()}),restored=await call('restore',{content:source.content}),sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source.content)))).map(n=>n.toString(16).padStart(2,'0')).join('');return {sourceTasks:source.tasks,bytes:new TextEncoder().encode(source.content).length,sha256,restoredTasks:restored.restoredTasks,wallet:restored.restoredWallet,rollbackWallet:JSON.parse(restored.rollback).timerState.savedBreakMinutes,remindersPreserved:restored.remindersPreserved,originalStorageUnchanged:snapshot()===before};}finally{worker.terminate();}
   },{url:`${origin}/assets/${workerFile}`,run:replayRun});
   assert.equal(result.sourceTasks,300);assert(result.bytes>350000);assert.equal(result.restoredTasks,300);assert.equal(result.wallet,-30);assert.equal(result.rollbackWallet,42);assert.equal(result.remindersPreserved,true);assert.equal(result.originalStorageUnchanged,true);assert.deepEqual(errors,[]);assert.deepEqual(cloud,[]);
   replayHash!==undefined&&assert.equal(result.sha256,replayHash,'The observed live backup hash must reproduce from generated fake records alone');results.push({engine:name,...result,pageErrors:errors.length,cloudRequests:cloud.length});await context.close();
  }finally{await browser.close();}
 }
 writeFileSync(`src-tauri/target/browser-preparation/synthetic-worker-${replayRun?'replay':remote?'hosted':'local'}.json`,JSON.stringify({origin,results},null,2));console.log(JSON.stringify(results,null,2));
}finally{await new Promise<void>(resolve=>server===null?resolve():server.httpServer.close(()=>resolve()));}
