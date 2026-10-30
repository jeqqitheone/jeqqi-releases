import assert from "node:assert/strict";
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {resolve,join} from "node:path";

const root=process.cwd(),out=readFileSync("src-tauri/target/current-debt-recovery.txt","utf8").replace(/^\uFEFF/,"").trim();
const json=(file:string)=>{const b=readFileSync(file);return JSON.parse(b.toString(b[0]===255&&b[1]===254?"utf16le":"utf8").replace(/^\uFEFF/,""));};
const hash=(file:string)=>createHash("sha256").update(readFileSync(file)).digest("hex").toUpperCase();
const before:Record<string,string>=json(join(out,"before-hashes.json")),boundary:Array<{Path:string;Hash:string}>=json(join(out,"production-boundary.json"));
for(const [file,digest] of Object.entries(before))assert.equal(hash(join(out,"before",file)),digest,`Before-copy integrity: ${file}`);
for(const row of boundary)assert.equal(hash(row.Path),row.Hash,`Installed production boundary: ${row.Path}`);
const names=execFileSync("git",["ls-files","--cached","--others","--exclude-standard","-z"],{encoding:"utf8"}).split("\0").filter(Boolean);
const additions=new Set(["src/frontend/utils/debt-recovery.ts","src/frontend/utils/recovery-policy.ts","src/frontend/components/RecoverySettings.tsx","src/frontend/components/DebtOverview.tsx","src/frontend/components/debt-recovery.css","quals/debt-recovery.qual.ts","quals/debt-recovery-lifecycle.qual.ts","quals/debt-recovery-ui.qual.tsx","quals/debt-statistics-audit.qual.ts","scripts/qual-debt-recovery-rendered.mts","scripts/verify-debt-boundary.mts","docs/debt-statistics-audit.md","docs/debt-recovery-checkpoint.md","docs/debt-recovery-report.md","docs/debt-recovery-validation.json"]);
const changed=names.filter(file=>existsSync(file)&&(additions.has(file)||Object.hasOwn(before,file)&&hash(file)!==before[file]));
const comments=(source:string)=>source.match(/\/\*[\s\S]*?\*\/|^[ \t]*\/\/[^\r\n]*/gm)??[];
let preserved=0;
for(const file of changed.filter(file=>Object.hasOwn(before,file)&&/\.(tsx?|mts|mjs|js|css)$/.test(file))){
 const old=readFileSync(join(out,"before",file),"utf8"),current=readFileSync(file,"utf8");
 for(const comment of comments(old)){assert(current.includes(comment),`Original comment changed or removed: ${file}: ${comment}`);preserved++;}
}
for(const file of ["AGENTS.md","package.json","package-lock.json","src-tauri/Cargo.toml","src-tauri/tauri.conf.json","src-tauri/tauri.dev.conf.json","cloud/firestore.rules"])assert.equal(hash(file),before[file],`Unchanged identity/dependency/configuration boundary: ${file}`);
const production=json("src-tauri/tauri.conf.json"),dev=json("src-tauri/tauri.dev.conf.json");assert.equal(production.version,"0.1.12");assert.equal(production.identifier,"com.jeqqi.desktop");assert.equal(dev.identifier,"com.jeqqi.desktop.dev");assert.equal(dev.bundle.createUpdaterArtifacts,false);
const result={verifiedAt:new Date().toISOString(),head:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),beforeFiles:Object.keys(before).length,preservedComments:preserved,production:boundary,identity:{production:production.identifier,dev:dev.identifier,version:production.version},changedFiles:changed.map(file=>({file,sha256:hash(resolve(root,file))}))};
writeFileSync(join(out,"boundary-verification.json"),JSON.stringify(result,null,2)+"\n");
writeFileSync("docs/debt-recovery-changed-files.json",JSON.stringify(result.changedFiles,null,2)+"\n");
console.log(JSON.stringify({beforeFiles:result.beforeFiles,preservedComments:preserved,changedFiles:changed.length,head:result.head,productionUnchanged:true}));
