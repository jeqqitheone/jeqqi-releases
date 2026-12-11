import {test,expect,beforeEach,vi} from 'vitest';
import {readFileSync,mkdtempSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {approvedPlan,PLAN_SHA,validateSetup,claimOperation,recordObservation,runChild,writeNew,type Receipt} from '../scripts/cold-turkey-gate2.ts';
const raw=readFileSync('docs/cold-turkey-disposable-unlocked-plan.json');
const plan=()=>approvedPlan(raw);
const scratch=()=>mkdtempSync(join(tmpdir(),'jeqqi-gate2-synthetic-'));
const zero:Receipt={status:'exit_zero_unverified',exitCode:0,pid:123,elapsedMillis:1};
beforeEach(()=>vi.useRealTimers());
test('only the exact reviewed Gate 2 bytes are accepted',()=>{
 expect(plan().operations).toHaveLength(8);expect(plan().blocks).toHaveLength(4);
 expect(()=>approvedPlan(Buffer.concat([raw,Buffer.from('\n')]))).toThrow();
});
test('every owner setup condition must be confirmed for this exact plan',()=>{
 const setup={planSha256:PLAN_SHA,ready:true,exactTargetsReviewed:true,unlockedRecoveryConfirmed:true,baselinesVerified:true,existingConfigurationPreserved:true};validateSetup(setup);
 for(const key of Object.keys(setup)){expect(()=>validateSetup({...setup,[key]:false})).toThrow();expect(()=>validateSetup(Object.fromEntries(Object.entries(setup).filter(([k])=>k!==key)))).toThrow();}
 for(const value of [null,undefined,[],{},false])expect(()=>validateSetup(value)).toThrow();
});
test('each approved operation can be claimed only once and cannot skip observations',()=>{
 const root=scratch(),p=plan();expect(()=>claimOperation(root,p,'general-start')).toThrow();
 const op=claimOperation(root,p,'probe-start');expect(op.arguments).toEqual(['-start','JEQQI Qualification Probe 20261106']);
 expect(()=>claimOperation(root,p,'probe-start')).toThrow();expect(()=>claimOperation(root,p,'probe-stop')).toThrow();
 writeNew(join(root,'probe-start.receipt.json'),zero);expect(()=>claimOperation(root,p,'probe-stop')).toThrow();
 recordObservation(root,p,'probe-start','blocked','Synthetic vendor block indication; other sentinels unchanged.');
 expect(claimOperation(root,p,'probe-stop').arguments[0]).toBe('-stop');
 expect(()=>recordObservation(root,p,'probe-start','blocked','Duplicate observation must fail.')).toThrow();
});
test.each(['failed','unknown','spawn_error'] as const)('a %s receipt cannot authorize an observation or the next command',status=>{
 const root=scratch(),p=plan();claimOperation(root,p,'probe-start');writeNew(join(root,'probe-start.receipt.json'),{...zero,status});
 expect(()=>recordObservation(root,p,'probe-start','blocked','Synthetic invalid receipt.')).toThrow();
 expect(()=>claimOperation(root,p,'probe-stop')).toThrow();
});
test('all eight distinct operations require matching external observations and end released',()=>{
 const root=scratch(),p=plan();
 for(const op of p.operations){claimOperation(root,p,op.id);writeNew(join(root,op.id+'.receipt.json'),zero);expect(()=>recordObservation(root,p,op.id,'wrong','Synthetic mismatched state.')).toThrow();recordObservation(root,p,op.id,op.arguments[0]==='-start'?'blocked':'released','Synthetic observation only; unrelated targets unchanged.');}
 expect(()=>claimOperation(root,p,'unapproved-start')).toThrow();expect(()=>claimOperation(root,p,'probe-start')).toThrow();
});
test('a real hidden synthetic child preserves exit codes and spawn errors without vendor commands',async()=>{
 expect((await runChild(process.execPath,['-e','process.exit(0)'],3000)).status).toBe('exit_zero_unverified');
 expect((await runChild(process.execPath,['-e','process.exit(7)'],3000)).exitCode).toBe(7);
 expect((await runChild(join(scratch(),'missing.exe'),[],3000)).status).toBe('spawn_error');
});
test('timeout is unknown and never kills or replays the synthetic child',async()=>{
 const marker=join(scratch(),'completed');const code=`setTimeout(()=>require('node:fs').writeFileSync(${JSON.stringify(marker)},'synthetic-only'),250)`;
 expect((await runChild(process.execPath,['-e',code],30)).status).toBe('unknown');
 await expect.poll(()=>existsSync(marker),{timeout:3000}).toBe(true);
});
