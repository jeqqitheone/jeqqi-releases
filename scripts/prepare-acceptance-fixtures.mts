import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {acceptanceFixture,acceleratedPauseQualification,ACCEPTANCE_SCENARIOS} from './acceptance-fixtures.ts';
const directory=resolve(process.argv[2]);assert(directory.startsWith(resolve('src-tauri/target')+'\\'));await mkdir(directory,{recursive:true});const at=Date.now(),profiles=[];
for(const scenario of ACCEPTANCE_SCENARIOS){const f=acceptanceFixture(scenario,at);await writeFile(join(directory,`${scenario}-synthetic-backup.json`),JSON.stringify(f.backup,null,2),{flag:'wx'});profiles.push(f.summary);}
await writeFile(join(directory,'qualification.json'),JSON.stringify({syntheticOnly:true,profiles,acceleratedPause:acceleratedPauseQualification(at),nativeEnforcementTested:false},null,2),{flag:'wx'});console.log(JSON.stringify({syntheticProfiles:profiles.length,acceleratedPausePassed:true,nativeEnforcement:false}));
