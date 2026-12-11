import assert from 'node:assert/strict';
import {readFile,writeFile,realpath} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {migrateLegacyCosmeticBackup} from '../src/frontend/utils/legacy-cosmetics.ts';
const [approval,input,output]=process.argv.slice(2);assert(approval==='--approve-legacy-appearance'&&input&&output,'Explicit owner approval, input backup and new output copy are required.');assert.notEqual(resolve(input),resolve(output));const parent=await realpath(dirname(resolve(output))),target=resolve('src-tauri/target');assert(parent===target||parent.startsWith(target+'\\'),'Write only to an isolated workspace output directory.');const original=await readFile(input,'utf8'),result=migrateLegacyCosmeticBackup(JSON.parse(original));await writeFile(output,JSON.stringify(result,null,2),{flag:'wx'});assert.equal(await readFile(input,'utf8'),original);console.log('Created a separate migrated backup. Original bytes are unchanged. No profile was restored.');
