import {execFileSync} from "node:child_process";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import {languageFindings,type LanguageFinding} from "./language-quality.ts";

const files=[...new Set(execFileSync("git",["ls-files","-co","--exclude-standard"],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}).split(/\r?\n/).filter(file=>/\.(?:md|txt|json|html|css|[cm]?[jt]sx?|mts|mjs|rs|toml|ya?ml|ps1|psm1)(?:\.template)?$/.test(file)))];
const machineEvidence=new Set(["quals/fixtures-language-cases.json","docs/language-corrections.json"]);
const allowances:Array<{file:string;sha256:string;reason:string}>=JSON.parse(await readFile("docs/language-intentional-quotes.json","utf8"));
const sha=(text:string)=>createHash("sha256").update(text).digest("hex");
const findings:LanguageFinding[]=[],intentional:LanguageFinding[]=[];
for(const file of files){
 if(machineEvidence.has(file))continue;
 const source=await readFile(file,"utf8");
 for(const row of languageFindings(file,source)){
  const allowance=allowances.find(a=>a.file===file&&a.sha256===sha(row.text)&&a.reason.trim().length>10);
  (allowance?intentional:findings).push(row);
 }
}
const changed=new Set(execFileSync("git",["diff","--name-only","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}).split(/\r?\n/));
execFileSync("git",["ls-files","--others","--exclude-standard"],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}).split(/\r?\n/).forEach(file=>changed.add(file));
const result={files:files.length,changedFiles:files.filter(file=>changed.has(file)).length,findings,intentional,scope:"Whole repository source/prose, including comments and scripts. Also reports changed-file coverage. Known signatures plus contextual review; not a general foreign-language classifier.",limitations:"Intentional original quotations and exact negative-qualification examples are pinned by file and text hash. Machine-readable correction evidence and the qualification input corpus are excluded. Arabic, references and identifiers are retained."};
await mkdir("src-tauri/target/language-quality",{recursive:true});await writeFile("src-tauri/target/language-quality/results.json",JSON.stringify(result,null,2)+"\n");
for(const row of findings)console.error(`${row.file}:${row.line}: unintended prose pattern ${JSON.stringify(row.match)}: ${row.text.slice(0,240)}`);
console.log(`Language audit: ${files.length} files, ${result.changedFiles} changed files, ${findings.length} violations, ${intentional.length} intentional quoted examples.`);
process.exitCode=Number(findings.length>0);
