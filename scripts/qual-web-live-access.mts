import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const root='src-tauri/target/browser-preparation',checkpoint=JSON.parse(readFileSync(`${root}/permanent-workflow.json`,'utf8'));
const config=readFileSync('.env.web.local','utf8'),key=/^VITE_FIREBASE_API_KEY=(.+)$/m.exec(config)![1].trim();
assert(/^VITE_WEB_ALLOW_CLOUD_UPLOAD=false\r?$/m.test(config));
const response=await fetch(`https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(key)}`);assert(response.ok);const auth=await response.json() as {authorizedDomains:string[]};
assert(auth.authorizedDomains.includes('jeqqi-c81e4.web.app')&&auth.authorizedDomains.includes('jeqqi-c81e4.firebaseapp.com'));
const api='https://firestore.googleapis.com/v1/projects/jeqqi-c81e4/databases/(default)/documents',hash='0'.repeat(64),record=`users/jeqqi-web-synthetic-unauth/backups/${hash}`;
const checks=[];
for(const path of [record,`${record}/chunks/0`,'browserProfiles/jeqqi-web-synthetic-unauth','users/jeqqi-web-synthetic-unauth/sync/main']){
 const response=await fetch(`${api}/${path}`),body=await response.json() as {error?:{status:string}};assert.equal(response.status,403);assert.equal(body.error?.status,'PERMISSION_DENIED');checks.push({path,status:response.status,error:body.error?.status});
}
const result={permanentDomainsAuthorized:true,anonymousReadDenials:checks,requestsReadOnly:true,cloudWritesAttempted:0,cloudRecordsChanged:0,realUploadsEnabled:false,automaticSyncEnabled:false,checkedAt:new Date().toISOString()};
writeFileSync(`${checkpoint.directory}/live-access.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({permanentDomainsAuthorized:true,deniedRequests:checks.length,cloudWritesAttempted:0},null,2));
