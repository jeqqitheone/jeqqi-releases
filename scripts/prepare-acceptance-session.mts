import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,lstat,readdir,realpath} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {acceptanceFixture,ACCEPTANCE_SCENARIOS,type AcceptanceScenario} from './acceptance-fixtures.ts';
const [directory,scenarioText,operation]=process.argv.slice(2);assert(directory&&ACCEPTANCE_SCENARIOS.includes(scenarioText as AcceptanceScenario)&&['verify','prepare'].includes(operation),'Expected package directory, scenario and verify/prepare.');
const scenario=scenarioText as AcceptanceScenario,packageRoot=resolve(directory),record=JSON.parse((await readFile(join(packageRoot,'artifact.json'),'utf8')).replace(/^\uFEFF/,'')),profile=`${record.profilePrefix}-${scenario}`,base=resolve('src-tauri/target/qualification-profiles'),root=join(base,profile);
assert(record.version==='0.1.16'&&record.identifier==='com.jeqqi.desktop.dev'&&record.productionFrontend===true&&record.activityLockAuthorized===false&&/^acceptance-\d{8}T\d{6}Z$/.test(record.profilePrefix));assert(profile.length<=64&&dirname(root)===base);assert(packageRoot.startsWith(resolve('src-tauri/target')+'\\'));
const hash=(data:Uint8Array|string)=>createHash('sha256').update(data).digest('hex').toUpperCase();assert.equal(hash(await readFile(record.path)),record.sha256);
const manifest=await readFile(join(packageRoot,'source-hashes.json'));assert.equal(hash(manifest),record.sourceManifestSha256);const files=JSON.parse(manifest.toString('utf8').replace(/^\uFEFF/,''));for(const row of files)assert.equal(hash(await readFile(join(packageRoot,'source',row.path))),row.sha256,row.path);
const exists=async(path:string)=>{try{return await lstat(path);}catch(e){assert.equal((e as NodeJS.ErrnoException).code,'ENOENT');return null;}};
for(const path of [resolve('src-tauri/target'),base,root]){const st=await exists(path);assert(st===null||st.isDirectory()&&!st.isSymbolicLink(),'Acceptance path must be an ordinary directory.');}
const present=await exists(root),fixture=acceptanceFixture(scenario,Date.now());
if(operation==='verify'){console.log(JSON.stringify({verified:true,launch:false,profile:root,summary:fixture.summary}));process.exit(0);}
await mkdir(base,{recursive:true});assert.equal((await realpath(base)).toLowerCase(),base.toLowerCase());
if(present!==null){const state=JSON.parse(await readFile(join(root,'profile-manifest.json'),'utf8'));assert.equal(state.profile,profile);assert.equal(state.scenario,scenario);assert.equal(state.syntheticOnly,true);assert.equal(hash(await readFile(join(root,'acceptance-seed.json'))),state.seedSha256);assert.equal(hash(await readFile(join(root,'synthetic-backup.json'))),state.backupSha256);console.log(JSON.stringify({prepared:true,reused:true,profile:root}));process.exit(0);}
await mkdir(root);assert.deepEqual(await readdir(root),[]);
const seed=JSON.stringify({version:1,profile,scenario,entries:fixture.entries}),backup=JSON.stringify(fixture.backup,null,2);
await writeFile(join(root,'acceptance-seed.json'),seed,{flag:'wx'});await writeFile(join(root,'synthetic-backup.json'),backup,{flag:'wx'});await writeFile(join(root,'profile-manifest.json'),JSON.stringify({profile,scenario,syntheticOnly:true,seedSha256:hash(seed),backupSha256:hash(backup),createdUtc:new Date().toISOString()},null,2),{flag:'wx'});
console.log(JSON.stringify({prepared:true,reused:false,profile:root,summary:fixture.summary}));
