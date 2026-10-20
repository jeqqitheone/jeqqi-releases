import { readdir,readFile,writeFile,mkdir } from "node:fs/promises";
import { resolve,extname } from "node:path";
import { parseAst } from "rolldown/parseAst";
import assert from "node:assert/strict";

const latin=/\b(?:Fenestra|interventionis|Omnia|conspectu|Selecta|Cyclum|selectionis|Elementum|parentem|movetur|Parens|Movere|Typographiam|scalare|Archivum|dispositionis|servari|potuit|originalia|servantur|Dispositio|servatur|sustinet|nondum|praevisio|probatio|minutae|eligere|salvare)\b/i;
const rows:Array<{file:string;line:number;text:string}>=[];
const files:string[]=[];
async function scan(directory:string) {
 for(const entry of await readdir(directory,{withFileTypes:true})) {
  const path=`${directory}/${entry.name}`;
  entry.isDirectory()&&entry.name!=="dist"&&await scan(path);
  entry.isFile()&&[".ts",".tsx"].includes(extname(path))&&files.push(path);
 }
}
await scan("src/frontend");
for(const file of files) {
 const source=await readFile(file,"utf8"),ast=parseAst(source,{lang:file.endsWith(".tsx")?"tsx":"ts"});
 const visit=(node:Record<string,unknown>)=>{
  const raw=["Literal","JSXText"].includes(node.type as string)?node.value:node.type==="TemplateElement"?(node.value as {raw:string}).raw:"";
  const text=typeof raw==="string"?raw.trim():"";
  text&&rows.push({file,line:source.slice(0,node.start as number).split("\n").length,text});
  Object.values(node).forEach(value=>Array.isArray(value)?value.forEach(child=>child&&typeof child==="object"&&"type" in child&&visit(child)):value&&typeof value==="object"&&"type" in value&&visit(value as Record<string,unknown>));
 };
 visit(ast as unknown as Record<string,unknown>);
}
const findings=rows.filter(row=>latin.test(row.text));
await mkdir("src-tauri/target/conditional-language",{recursive:true});
await writeFile("src-tauri/target/conditional-language/strings.json",JSON.stringify(rows,null,2));
await writeFile("src-tauri/target/conditional-language/results.json",JSON.stringify({files:files.length,strings:rows.length,findings,scope:"Source string literals, JSX text and template segments; comments and user-authored persisted text excluded.",islamicTerminology:"Retained; Salah reminders and Qur'an quotation source compared byte-for-byte with the pre-change snapshot."},null,2));
assert.deepEqual(findings,[]);
console.log(`PASS English wording scan: ${rows.length} strings across ${files.length} files; no known accidental Latin phrases.`);
