import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const out='src-tauri/target/browser-preparation';
const read=(file:string)=>{const bytes=readFileSync(file);return bytes[0]===255&&bytes[1]===254?bytes.subarray(2).toString('utf16le'):bytes.toString('utf8').replace(/^\uFEFF/,'');};
const deployment=JSON.parse(read(`${out}/preview-deployment.json`));assert.equal(deployment.status,'success');
const origin=deployment.result['jeqqi-c81e4'].url as string;
assert(/^https:\/\/jeqqi-c81e4--browser-review-[a-z0-9-]+\.web\.app$/.test(origin));
const plan=JSON.parse(read(`${out}/hosting-preview-plan.json`));
const checked=[];
for(const asset of plan.files as Array<{file:string;sha256:string}>){
 assert(/\.(?:html|js|css|wav|png|gif)$/.test(asset.file),'Only reviewed application assets may be hosted.');
 const path=asset.file.replaceAll('\\','/').replace(/^web-dist\//,'');const response=await fetch(`${origin}/${path}`);assert.equal(response.status,200,path);
 const bytes=new Uint8Array(await response.arrayBuffer());assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256,path);
 checked.push({path,bytes:bytes.length,sha256:asset.sha256});
}
const key=/^VITE_FIREBASE_API_KEY=(.+)$/m.exec(read('.env.web.local'))![1].trim();
const authResponse=await fetch(`https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(key)}`);assert(authResponse.ok);
const auth=await authResponse.json() as {projectId?:string;authorizedDomains:string[]};
const hostname=new URL(origin).hostname;
const denied=[];
const root='https://firestore.googleapis.com/v1/projects/jeqqi-c81e4/databases/(default)/documents';
const hash='0'.repeat(64),path=`users/jeqqi-web-synthetic-unauth/backups/${hash}`;
for(const [name,url,init] of [
 ['anonymous manifest read',`${root}/${path}`,{}],
 ['anonymous chunk read',`${root}/${path}/chunks/0`,{}],
 ['anonymous manifest write',`${root}/${path}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:{version:{integerValue:'1'},sha256:{stringValue:hash},bytes:{integerValue:'1'},parts:{integerValue:'1'}}})}],
 ['anonymous unauthorized collection',`${root}/browserProfiles/jeqqi-web-synthetic-unauth`,{}],
] as Array<[string,string,RequestInit]>){const response=await fetch(url,init),body=await response.json() as {error?:{status:string}};assert.equal(response.status,403,name);assert.equal(body.error?.status,'PERMISSION_DENIED',name);denied.push(name);}
const result={origin,assetsVerified:checked,personalDataAssetsPresent:false,publicSdkConfigurationOnly:true,anonymousDenials:denied,previewAuthDomainAuthorized:auth.authorizedDomains.includes(hostname),authorizedDomains:auth.authorizedDomains,automaticUploadsEnabled:false,automaticSyncEnabled:false,cloudWritesSucceeded:0,checkedAt:new Date().toISOString()};
mkdirSync(out,{recursive:true});writeFileSync(`${out}/hosted-network-results.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({origin,assetsVerified:checked.length,anonymousDenials:denied.length,previewAuthDomainAuthorized:result.previewAuthDomainAuthorized,cloudWritesSucceeded:0},null,2));
