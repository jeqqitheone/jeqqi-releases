import {parseAst} from 'rolldown/parseAst';
import {readFile,writeFile} from 'node:fs/promises';
const files=[...['achievement-actions','achievement-facts','achievements','activity-native','activity-pause','task-estimates','plan-recognition'].map(n=>`src/frontend/utils/${n}.ts`),'src/frontend/hooks/useAchievements.ts',...['Achievements','TaskEstimateDetails','ScheduledActivityPause'].map(n=>`src/frontend/components/${n}.tsx`)];
type Ast={type:string;start:number;end:number;[key:string]:any};
const rows:string[]=[];
for(const file of files){const source=await readFile(file,'utf8'),tree=parseAst(source,{lang:file.endsWith('tsx')?'tsx':'ts'}) as Ast;const walk=(node:Ast)=>{if(node.type==='IfStatement')rows.push(`| ${file}:${source.slice(0,node.start).split('\n').length} | \`${source.slice(node.test.start,node.test.end).replaceAll('|','&#124;').replaceAll('\n',' ')}\` |`);Object.values(node).flatMap(v=>Array.isArray(v)?v:[v]).filter(v=>v&&typeof v==='object'&&typeof v.type==='string').forEach(walk);};walk(tree);}
await writeFile('docs/economy-activity-branches.md',`# Reward and activity branch audit

Every explicit if statement in the concentrated new production modules is listed below. Assertions validate financial inputs, immutable predictions, existing audit identities and typed pause state before persistence. Existing timer, reward and Salah branches remain in their established modules.

${rows.length} explicit if statements in these modules. These are initialization/idempotency, UI lifecycle, clock/priority, native authorization and recovery boundaries; none introduces a second wallet or alternate Work-credit calculation. Pure filters, JSX conditional expressions and the data registry are not counted as if statements.

| Source | Exact condition |
| --- | --- |
${rows.join('\n')}

Integration conditions: PersonalizationSettings records evidence only when the saved theme actually changes. SettingsCategories registers its observer only with a DOM and records an opened details element inside Settings. The existing startWork and transitionTracking entry points gain assertions rejecting an outstanding scheduled pause. Card chooses a fieldset for the explicitly disabled timer surface so its direct layout relationship is preserved. The existing completion-feedback null check now checks the original prediction. Task filters and sorts record only the dimension that actually changed. All previous conditions in those mature modules remain unchanged unless described in the main report.

Native conditions: activity_lock.rs uses an exhaustive action match; validates main-window authority, the disabled activation constant and Salah priority; rejects missing/bounded deadlines; deduplicates an existing occurrence lease; handles surface-application failure by preserving a recoverable lease; releases only at deadline, for Salah priority or for reasoned emergency recovery. Its poll has an early return when no managed ActivityGuard exists. Native error matches retain the lease after a failed restoration so the next backstop poll can retry. These distinctions are required to avoid a persistent surface after an OS operation fails. No OS account lock or Cold Turkey operation is added.
`);
console.log(`${rows.length} explicit production if statements documented.`);
