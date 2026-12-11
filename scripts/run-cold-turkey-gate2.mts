import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {approvedPlan,PLAN_SHA,writeNew,readJson,validateSetup,claimOperation,recordObservation,runChild} from './cold-turkey-gate2.ts';

const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const root=join(repo,'src-tauri/target/cold-turkey-gate2-approved-20261107');
const plan=approvedPlan(readFileSync(join(repo,'docs/cold-turkey-disposable-unlocked-plan.json')));
const helper=join(repo,'controller/target/debug/jeqqi-readonly-vendor-probe.exe');
const sha=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex').toUpperCase();
const actions:Record<string,()=>Promise<void>>={
 prepare:async()=>{mkdirSync(root);writeNew(join(root,'run.json'),{planSha256:PLAN_SHA,helperSha256:sha(helper),createdAt:new Date().toISOString(),automaticDispatch:false});console.log(root);},
 dispatch:async()=>{
  const id=process.argv[3];assert(id,'Select one approved operation.');
  const run=readJson(join(root,'run.json'));assert.equal(run.planSha256,PLAN_SHA);assert.equal(sha(helper),run.helperSha256);
  validateSetup(readJson(join(root,'owner-setup.json')));
  assert.equal(sha(plan.vendorExecutable),plan.expectedExecutableSha256);
  const inspection=spawnSync(helper,[],{windowsHide:true,shell:false,stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:15000,maxBuffer:16384});assert.equal(inspection.status,0,'Read-only vendor inspection failed.');
  const preflight=JSON.parse(inspection.stdout);assert.equal(preflight.accepted,true,'Vendor ACL/image validation failed.');assert.equal(preflight.interface_open,false,'Save edits and voluntarily exit the vendor interface/tray first.');assert.equal(preflight.vendor_executed,false);assert.equal(preflight.permissions_modified,false);
  const op=claimOperation(root,plan,id);
  const receipt=await runChild(plan.vendorExecutable,op.arguments,plan.operationTimeoutMillis);
  writeNew(join(root,id+'.receipt.json'),{...receipt,at:new Date().toISOString()});
  console.log(JSON.stringify({id,...receipt,externalObservationRequired:true}));
  assert.equal(receipt.status,'exit_zero_unverified','STOP: inspect the outcome; no automatic retry, recovery command or next operation is allowed.');
 },
 observe:async()=>{recordObservation(root,plan,process.argv[3],process.argv[4],process.argv[5]??'');console.log('External observation recorded; no command executed.');},
};
assert(actions[process.argv[2]],'Use prepare, dispatch or observe. No automatic sequence is available.');
await actions[process.argv[2]]();
