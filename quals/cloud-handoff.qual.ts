import {readFileSync} from 'node:fs';
import {load} from 'js-yaml';
import {expect,test} from 'vitest';

const read=(path:string)=>readFileSync(path,'utf8');
const text=read('.github/workflows/cloud-validation.yml');
const workflow=load(text) as {permissions:Record<string,string>;jobs:Record<string,{steps:Array<{uses?:string;run?:string;with?:Record<string,unknown>}>}>};

test('cloud validation cannot sign, deploy, activate protection or publish a release',()=>{
 expect(workflow.permissions).toEqual({contents:'read'});
 expect(text).not.toMatch(/secrets\.|TAURI_SIGNING_|firebase deploy|hosting:|gh release|git push|Start-Service|sc\.exe|pull_request_target/);
 expect(JSON.parse(read('.github/tauri-ci.conf.json'))).toEqual({bundle:{createUpdaterArtifacts:false}});
 expect(text).toContain('--config .github/tauri-ci.conf.json -- --locked');
 expect(text).not.toContain('run: src-tauri/target');
});

test('both platforms use pinned actions, credential-free checkouts and compatible Node',()=>{
 for(const job of Object.values(workflow.jobs)){
  const actions=job.steps.filter(step=>step.uses);
  for(const action of actions)expect(action.uses).toMatch(/^actions\/[a-z-]+@[0-9a-f]{40}$/);
  expect(actions.find(step=>step.uses!.startsWith('actions/checkout@'))!.with).toEqual({'persist-credentials':false});
  expect(actions.find(step=>step.uses!.startsWith('actions/setup-node@'))!.with?.['node-version']).toBe('24.22.1');
 }
});

test('cloud qualification exclusions remain explicit and Windows covers them with cold Cargo caches prepared',()=>{
 const scripts=JSON.parse(read('package.json')).scripts;
 expect(scripts['quals:cloud']).toContain('npm run quals:language && vitest run');
 expect(scripts['quals:cloud'].match(/--exclude \S+/g)).toEqual(['--exclude quals/local-signature.qual.ts','--exclude quals/work-protection-package.qual.ts']);
 const commands=workflow.jobs.windows.steps.map(step=>step.run??'').join('\n');
 expect(commands).toContain('cargo fetch --manifest-path tools/verify-local-signature/Cargo.toml --locked');
 expect(commands).toContain('npm.cmd run quals -- --maxWorkers=2');
 expect(commands).toContain('cargo test --manifest-path controller/Cargo.toml --locked --features qualification');
 expect(read('scripts/cloud-setup.sh')).toContain('npm ci');
 expect(read('scripts/cloud-setup.sh')).not.toMatch(/deploy|TAURI_SIGNING_|\.env\.web\.local|LOCALAPPDATA/);
});
