import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';

// This prepares a local review copy only. It neither commits nor uploads files.
const git=(...args:string[])=>execFileSync('git',args,{maxBuffer:128*1024*1024,stdio:['ignore','pipe','pipe']});
const stamp=new Date().toISOString().replaceAll(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
const output=join('src-tauri/target',`cloud-handoff-${stamp}`);
mkdirSync(output,{recursive:false});
const files=[...new Set(git('ls-files','-co','--exclude-standard','-z').toString().split('\0').filter(Boolean))].sort();
const blocked=/(?:^|\/)(?:node_modules|target|web-dist|dist|\.git|\.firebase|local-private|production-profiles|profile-backups|\.release-[^/]+)(?:\/|$)|^(?:backups|profiles|com\.jeqqi\.desktop[^/]*)(?:\/|$)|(?:^|\/)\.env(?:\..*)?(?<!\.example)$|\.(?:db|sqlite3?|pem|pfx|p12|key|bundle|log|dmp|exe|msi|msix|zip|7z|tar|gz|bak|backup|ldb|sst)$|(?:^|\/)(?:credentials|client_secret[^/]*|[^/]*service-account[^/]*)\.json$|^docs\/integrations-notion-candidates\.json$|^codex-changes\.diff$/i;
assert.deepEqual(files.filter(path=>blocked.test(path)),[],'Private or generated files are still tracked; preserve them locally and remove them from the index before preparing publication.');
const manifest=files.map(path=>{
 const bytes=readFileSync(path);
 const destination=join(output,'source',path);
 mkdirSync(dirname(destination),{recursive:true});
 copyFileSync(path,destination);
 assert.ok(bytes.equals(readFileSync(destination)),`Review-copy verification failed: ${path}`);
 return {path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
});
const bundle=join(output,'original-history.bundle');
git('bundle','create',bundle,'--all');
git('bundle','verify',bundle);
writeFileSync(join(output,'working-tree.patch'),git('diff','HEAD','--binary'));
writeFileSync(join(output,'status.txt'),git('status','--short','--untracked-files=all'));
const report={createdAt:new Date().toISOString(),head:git('rev-parse','HEAD').toString().trim(),branch:git('branch','--show-current').toString().trim(),commits:Number(git('rev-list','--all','--count').toString()),refs:git('show-ref').toString().trim().split('\n'),historyBundleSha256:createHash('sha256').update(readFileSync(bundle)).digest('hex'),files:manifest};
writeFileSync(join(output,'manifest.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({output,files:files.length,commits:report.commits,head:report.head,historyBundleSha256:report.historyBundleSha256},null,2));
