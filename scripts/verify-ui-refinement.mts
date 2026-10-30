import assert from "node:assert/strict";
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {parseAst} from "rolldown/parseAst";

const phase=readFileSync('src-tauri/target/current-ui-refinement.txt','utf8').trim();
const hash=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
const original:Record<string,string>=JSON.parse(readFileSync(join(phase,'before-hashes.json'),'utf8'));
for(const [file,digest] of Object.entries(original))assert.equal(hash(readFileSync(join(phase,'before',file))),digest,`Rollback copy: ${file}`);
const production:Array<{Path:string;Hash:string}>=JSON.parse(readFileSync(join(phase,'production-boundary.json'),'utf8'));
for(const row of production)assert.equal(hash(readFileSync(row.Path)).toUpperCase(),row.Hash,`Production boundary: ${row.Path}`);
const protectedFiles=[...['debt-recovery','recovery-policy','rewards','manual-accounting','productivity','work-adjustments','session-corrections','wallet-reset','accounting-persistence','accounting-validation','timer-actions','timer-policy','salah','prayer-times','salah-reminders','data-backup'].map(name=>`src/frontend/utils/${name}.ts`),'src/frontend/components/PrayerAlerts.tsx','src/frontend/components/SalahGate.tsx','src/frontend/components/SalahCompanion.tsx','src/frontend/utils/layout-template.ts','src/frontend/utils/dev-layout.ts','src/frontend/utils/freeform-dom.ts','AGENTS.md','package.json','package-lock.json','src-tauri/Cargo.toml','src-tauri/Cargo.lock','src-tauri/tauri.conf.json','src-tauri/tauri.dev.conf.json','cloud/firestore.rules','docs/prayer-alerts-quran-evidence.json'];
for(const file of protectedFiles)assert.equal(hash(readFileSync(file)),original[file],`Preserved mechanics/configuration: ${file}`);
const prior=readFileSync(join(phase,'before/src/frontend/utils/prayer-alerts.ts'),'utf8'),current=readFileSync('src/frontend/utils/prayer-alerts.ts','utf8');
assert.equal(current.slice(current.indexOf('const chooseVerse'),current.indexOf('export function prayerNotification(')),prior.slice(prior.indexOf('const chooseVerse'),prior.indexOf('export function prayerNotification(')));
assert.equal(current.slice(current.indexOf('export async function notifySalah(')),prior.slice(prior.indexOf('export async function notifySalah(')));
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(f=>f&&existsSync(f));
const changed=files.filter(file=>file!=='docs/ui-refinement-changed-files.json'&&(!Object.hasOwn(original,file)||hash(readFileSync(file))!==original[file]));
let comments=0;
const commentRanges=(file:string,source:string)=>{
 const mask=source.split('');
 const walk=(node:any)=>{['Literal','TemplateElement','JSXText'].includes(node.type)&&mask.fill(' ',node.start,node.end);for(const value of Object.values(node)){for(const child of Array.isArray(value)?value:[value])child&&typeof child==='object'&&'type' in child&&walk(child);}};
 !file.endsWith('.css')&&walk(parseAst(source,{lang:file.endsWith('.tsx')?'tsx':/\.(ts|mts)$/.test(file)?'ts':'js'}));
 return [...mask.join('').matchAll(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g)].map(m=>source.slice(m.index!,m.index!+m[0].length));
};
for(const file of changed.filter(f=>Object.hasOwn(original,f)&&/\.(tsx?|mts|js|mjs|css)$/.test(f))){const old=readFileSync(join(phase,'before',file),'utf8'),next=readFileSync(file,'utf8');for(const comment of commentRanges(file,old)){assert(next.includes(comment),`Original comment: ${file}: ${comment}`);comments++;}}
const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();assert.equal(head,'6d2eb0a8e79b96336213a5f840110cc1f55bbded');
const result={verifiedAt:new Date().toISOString(),head,rollbackFiles:Object.keys(original).length,commentsPreserved:comments,protectedFiles,production,changedFiles:changed.map(file=>({file,sha256:hash(readFileSync(file))}))};
writeFileSync(join(phase,'boundary-verification.json'),JSON.stringify(result,null,2)+'\n');writeFileSync('docs/ui-refinement-changed-files.json',JSON.stringify(result.changedFiles,null,2)+'\n');console.log(JSON.stringify({rollbackFiles:result.rollbackFiles,comments,protectedFiles:protectedFiles.length,changedFiles:changed.length,productionUnchanged:true}));
