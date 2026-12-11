import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
const require=createRequire(import.meta.url),base=resolve('src-tauri/target/firebase-cli/node_modules/firebase-tools/lib');
const auth=require(join(base,'auth.js')),{requireAuth}=require(join(base,'requireAuth.js')),rules=require(join(base,'gcp/rules.js'));
const hosting=require(join(base,'hosting/api.js')),{Client}=require(join(base,'apiv2.js')),{identityOrigin}=require(join(base,'api.js'));
const project='jeqqi-c81e4',version='6fe4e8d13a0b730f',root='src-tauri/target/browser-preparation',pointer=`${root}/permanent-workflow.json`;
const text=(file:string)=>{const b=readFileSync(file);return b[0]===255&&b[1]===254?b.subarray(2).toString('utf16le'):b.toString('utf8').replace(/^\uFEFF/,'');};
const json=(file:string)=>JSON.parse(text(file));
const hash=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex');
const canonical=(value:any):any=>Array.isArray(value)?value.map(canonical):value!==null&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const account=auth.getProjectDefaultAccount(process.cwd());assert(account,'Authorized Firebase CLI account is unavailable.');await requireAuth({...account,project,nonInteractive:true});
const authClient=new Client({urlPrefix:identityOrigin(),auth:true});
const configResponse=await authClient.get(`/admin/v2/projects/${project}/config`,{headers:{'x-goog-user-project':project},skipLog:{resBody:true}});
const configHash=hash(JSON.stringify(canonical(configResponse.body))),domains=configResponse.body.authorizedDomains;
assert(domains.includes(`${project}.web.app`)&&domains.includes(`${project}.firebaseapp.com`));
const releases=await rules.listAllReleases(project),matches=releases.filter((r:{name:string})=>r.name===`projects/${project}/releases/cloud.firestore`||r.name===`projects/${project}/releases/cloud.firestore/(default)`);assert.equal(matches.length,1);
const ruleFiles=await rules.getRulesetContent(matches[0].rulesetName);assert.equal(ruleFiles.length,1);const rulesHash=hash(ruleFiles[0].content);assert.equal(rulesHash,hash(readFileSync('cloud/firestore.rules')));
const protectedFiles=json(`${root}/protected-hashes.json`);for(const [file,expected] of Object.entries(protectedFiles))assert.equal(hash(readFileSync(file)),expected,file);
const preview=await hosting.getChannel(project,project,'browser-review-20261031'),live=await hosting.getChannel(project,project,'live');assert(preview&&live);assert.equal(preview.release.version.name.split('/').at(-1),version);assert.equal(preview.release.version.status,'FINALIZED');
const plan=json(`${root}/hosting-preview-plan.json`);assert.equal(plan.hostingConfigSha256,hash(readFileSync('firebase.web.json')));assert.equal(plan.files.length,24);assert.equal(plan.liveUploadsEnabled,false);assert(/^VITE_WEB_ALLOW_CLOUD_UPLOAD=false\r?$/m.test(text('.env.web.local')));
for(const asset of plan.files){assert.equal(hash(readFileSync(asset.file)),asset.sha256);assert(/\.(?:html|js|css|wav|png|gif)$/.test(asset.file));assert(!asset.file.endsWith('.js')||!/__TAURI_INTERNALS__|cold_turkey_request|salah_guard_begin|TAURI_SIGNING_PRIVATE_KEY|BEGIN PRIVATE KEY|client_secret|Edit Layout/.test(text(asset.file)));}
const mode=process.argv[2];assert(['preflight','after','metadata'].includes(mode),'Use preflight, after or metadata.');
const dir=mode==='preflight'?`src-tauri/target/hosting-publication-${new Date().toISOString().replace(/[-:.]/g,'')}`:json(pointer).directory;
mkdirSync(dir,{recursive:true});
const origins=mode==='preflight'?[preview.url]:mode==='after'?[`https://${project}.web.app`,`https://${project}.firebaseapp.com`]:[],verified=[];
for(const origin of origins){
 const assets=[];for(const asset of plan.files){const path=asset.file.replaceAll('\\','/').replace(/^web-dist\//,''),response=await fetch(`${origin}/${path}`);assert.equal(response.status,200,`${origin}/${path}`);assert.equal(hash(new Uint8Array(await response.arrayBuffer())),asset.sha256,path);assets.push({path,sha256:asset.sha256});}
 verified.push({origin,assets});
}
const result={project,version,authConfigurationSha256:configHash,authorizedDomains:domains,firestoreRulesSha256:rulesHash,firestoreRuleset:matches[0].rulesetName,preview,live,verifiedAssets:verified,protectedHashesMatch:Object.keys(protectedFiles).length,normalUploadsEnabled:false,synchronizationEnabled:false,checkedAt:new Date().toISOString()};
if(mode==='preflight'){
 assert(!existsSync(pointer),'A preserved publication checkpoint already exists. Inspect it instead of replacing it.');
 const oldVersion=live.release?.version?.name?.split('/').at(-1)??null,oldResponse=await fetch(`https://${project}.web.app/`),oldBody=await oldResponse.text();
 writeFileSync(`${dir}/previous-live-response.html`,oldBody,{flag:'wx'});writeFileSync(`${dir}/preflight.json`,JSON.stringify({...result,previousLiveVersion:oldVersion,previousLiveHttpStatus:oldResponse.status,previousLiveBodySha256:hash(oldBody)},null,2),{flag:'wx'});
 const rollback=oldVersion?`& $webNode $firebaseCli hosting:clone '${project}:${project}@${oldVersion}' '${project}:${project}:live' --project '${project}' --config firebase.web.json --non-interactive`:`& $webNode $firebaseCli hosting:disable --site '${project}' --project '${project}' --config firebase.web.json --force --non-interactive`;
 writeFileSync(`${dir}/rollback.ps1`,String.raw`param([switch]$ConfirmRollback)
if (-not $ConfirmRollback) { throw 'Rollback requires -ConfirmRollback. It restores the preserved earlier Hosting state.' }
Set-Location 'C:\Users\jabib\Documents\thirdTimerDesktop'
$webNode = Join-Path $PWD 'src-tauri\target\cloud-node\node-v24.22.1-win-x64\node.exe'
$firebaseCli = Join-Path $PWD 'src-tauri\target\firebase-cli\node_modules\firebase-tools\lib\bin\firebase.js'
`+rollback+"\nif ($LASTEXITCODE -ne 0) { throw 'Hosting rollback failed.' }\n",{flag:'wx'});
 writeFileSync(pointer,JSON.stringify({directory:dir,previousLiveVersion:oldVersion,verifiedVersion:version,createdAt:new Date().toISOString()},null,2),{flag:'wx'});
 console.log(JSON.stringify({directory:dir,previewVersion:version,assetHashesVerified:plan.files.length,previousLiveVersion:oldVersion,previousLiveHttpStatus:oldResponse.status,rollbackPrepared:true,authDomainsUnchanged:true},null,2));
}else{
 const before=json(`${dir}/preflight.json`);assert.equal(configHash,before.authConfigurationSha256,'Firebase Auth configuration changed.');assert.equal(rulesHash,before.firestoreRulesSha256);assert.equal(matches[0].rulesetName,before.firestoreRuleset);assert.equal(live.release?.version?.name?.split('/').at(-1),version,'Live is not the approved exact version.');assert.deepEqual(live.release.version.config,preview.release.version.config);
 writeFileSync(`${dir}/${mode==='metadata'?'final-state':'after'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({directory:dir,liveRelease:live.release.name,version,assetHashesVerified:verified.map(row=>({origin:row.origin,files:row.assets.length})),authConfigurationUnchanged:true,firestoreRulesUnchanged:true,protectedFilesUnchanged:result.protectedHashesMatch},null,2));
}
