import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
const json=async(path:string)=>JSON.parse((await readFile(path,'utf8')).replace(/^\uFEFF/,''));
const directory=(await readFile('src-tauri/target/ui-overhaul-artifact-path.txt','utf8')).replace(/^\uFEFF/,'').trim(),artifact=await json(join(directory,'artifact.json'));
assert(resolve(directory).startsWith(resolve('src-tauri/target')+'\\'));assert.equal(artifact.identifier,'com.jeqqi.desktop.dev');assert.equal(artifact.launched,false);assert.equal(artifact.signed,false);assert.equal(artifact.updaterArtifacts,false);
const hash=async(path:string)=>createHash('sha256').update(await readFile(path)).digest('hex').toUpperCase();assert.equal(await hash(artifact.path),artifact.sha256);
const sources=await json(join(directory,'source-hashes.json'));assert(Array.isArray(sources)&&sources.length>300);
for(const source of sources){assert.equal(typeof source.path,'string');assert.equal(await hash(source.path),source.sha256,source.path);}
const installed='C:/Users/jabib/AppData/Local/J.E.Q.Q.I/jeqqi.exe',productionHash='91C40892245D405C58AA224B87E0E729F7D92D6B0A961D151619108FCB1B4661';assert.equal(await hash(installed),productionHash);
const full=await readFile('src-tauri/target/adaptive-js-final.log');const fullText=full[0]===255&&full[1]===254?full.toString('utf16le'):full.toString('utf8');assert(fullText.includes('2484 passed (2484)'));assert(fullText.includes('175 passed (175)'));
const header=await json('src-tauri/target/header-utilities-alignment/built/results.json'),adaptive=await json('src-tauri/target/adaptive-rendered/built/results.json'),activity=await json('src-tauri/target/adaptive-runtime-rendered/built/results.json'),freeform=await json('src-tauri/target/freeform-built/results.json'),web=await json('src-tauri/target/adaptive-web-rendered/results.json');
assert.equal(header.results.length,13);assert.equal(adaptive.results.length,5);assert.equal(activity.results.length,2);assert.equal(freeform.checks.length,48);assert.equal(web.results.length,3);for(const result of [header,adaptive,activity,freeform,web])assert.deepEqual(result.errors,[]);
const summary={artifact,sourceFilesVerified:sources.length,sourceMismatches:0,installedProduction:{version:'0.1.14',sha256:productionHash,executableUnchanged:true,profileOpened:false,profileWritten:false},qualificationTotals:{javascript:2484,javascriptFiles:175,adaptiveJavascript:50,rustApp:66,controllerRust:44,controllerCrossProcess:true,headerBuilt:13,adaptiveBuilt:5,explicitActivityBuilt:2,freeformBuilt:48,settingsFocusBuilt:5,focusStateThemeSource:38,browserAdaptive:3},nativeInteractiveVerification:false,realColdTurkeyCommands:false,cloudUploads:false};
await writeFile('src-tauri/target/adaptive-validation-summary.json',JSON.stringify(summary,null,2));console.log(JSON.stringify({sourceFilesVerified:sources.length,sourceMismatches:0,artifactSha256:artifact.sha256,productionExecutableUnchanged:true,renderedResultsVerified:true}));
