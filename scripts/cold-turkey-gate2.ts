import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openSync,writeFileSync,fsyncSync,closeSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawn} from 'node:child_process';

export const PLAN_SHA='740B33D65BEBEF539007CE046867C20753478A1675BA2A7B8DA6ABA37A4DFE42';
export interface Operation {id:string;arguments:[string,string]}
export interface Plan {gate:number;vendorExecutable:string;expectedExecutableSha256:string;operationTimeoutMillis:number;blocks:Array<{name:string;websiteRule:string;baselineUrl:string}>;operations:Operation[]}
export interface Receipt {status:'exit_zero_unverified'|'failed'|'unknown'|'spawn_error';exitCode:number|null;pid:number|null;elapsedMillis:number}
export function approvedPlan(raw:Buffer):Plan{
 assert.equal(createHash('sha256').update(raw).digest('hex').toUpperCase(),PLAN_SHA,'The Gate 2 plan differs from the owner-approved bytes.');
 return JSON.parse(raw.toString('utf8')) as Plan;
}
export function writeNew(path:string,value:unknown):void{
 const fd=openSync(path,'wx');try{writeFileSync(fd,JSON.stringify(value,null,2)+'\n');fsyncSync(fd);}finally{closeSync(fd);}
}
export const readJson=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
export function validateSetup(value:unknown):void{
 assert(value!==null&&typeof value==='object','Owner setup confirmation is required.');const setup=value as Record<string,unknown>;
 assert.equal(setup.planSha256,PLAN_SHA);
 for(const key of ['ready','exactTargetsReviewed','unlockedRecoveryConfirmed','baselinesVerified','existingConfigurationPreserved'])assert.equal(setup[key],true,'Owner setup is incomplete: '+key);
}
const expected=(op:Operation)=>op.arguments[0]==='-start'?'blocked':'released';
export function claimOperation(root:string,plan:Plan,id:string):Operation{
 const index=plan.operations.findIndex(op=>op.id===id);assert(index>=0,'Operation is outside the approved plan.');
 for(const op of plan.operations.slice(0,index)){
  assert.equal(readJson(join(root,op.id+'.receipt.json')).status,'exit_zero_unverified','A previous command failed or has an unknown outcome.');
  const observation=readJson(join(root,op.id+'.observation.json'));assert.equal(observation.state,expected(op));assert.equal(observation.otherTargetsUnchanged,true);
 }
 const op=plan.operations[index];
 // Exclusive, flushed intent precedes process creation. An interrupted intent is never replayed.
 writeNew(join(root,id+'.attempt.json'),{planSha256:PLAN_SHA,id,arguments:op.arguments,at:new Date().toISOString()});return op;
}
export function recordObservation(root:string,plan:Plan,id:string,state:string,notes:string):void{
 const op=plan.operations.find(op=>op.id===id);assert(op,'Unknown observation target.');assert.equal(state,expected(op));
 assert.equal(readJson(join(root,id+'.receipt.json')).status,'exit_zero_unverified','A process receipt is missing, failed or unknown.');
 assert(notes.trim().length>=8&&notes.length<=2000,'Record the observed vendor indication and unchanged other targets.');
 writeNew(join(root,id+'.observation.json'),{state,otherTargetsUnchanged:true,source:'owner_report',notes,at:new Date().toISOString()});
}
export function runChild(executable:string,args:string[],timeoutMillis:number):Promise<Receipt>{
 const started=performance.now();const child=spawn(executable,args,{shell:false,windowsHide:true,stdio:'ignore'});child.unref();
 return new Promise(resolve=>{
  const finish=(status:Receipt['status'],exitCode:number|null)=>{clearTimeout(timer);resolve({status,exitCode,pid:child.pid??null,elapsedMillis:Math.round(performance.now()-started)});};
  // The timer does not signal or kill the child. Raw vendor output has no pipe or log destination.
  const timer=setTimeout(()=>finish('unknown',null),timeoutMillis);
  child.once('error',()=>finish('spawn_error',null));child.once('exit',code=>finish(code===0?'exit_zero_unverified':'failed',code));
 });
}
