import { expect,test } from "vitest";
import { readFileSync } from "node:fs";
import { parseAst } from "rolldown/parseAst";
import inventory from "../docs/element-layout-source-inventory.json";

test("the coverage inventory resolves every source site and its stable literal identifier",()=>{
 expect(inventory.length).toBe(1713);
 expect(new Set(inventory.map(row=>row.id)).size).toBe(1696);
 for(const row of inventory) {
  const lines=readFileSync(row.file,"utf8").split("\n");
  expect(lines[row.line-1],`${row.file}:${row.line}`).toContain(`"${row.id}"`);
  expect(row.persistence).toContain("Dev localStorage");
 }
});

test("every meaningful native element in the instrumented components carries an identifier",()=>{
 const excluded=new Set(["option","br","title","circle","path","line","defs","mask","rect","polyline"]);
 const missing:string[]=[];
 const visit=(node:unknown,file:string):void=>{
  const n=node as {type?:string;name?:{name:string};attributes?:Array<{name?:{name:string}}>};
  typeof n.name?.name==="string"&&n.type==="JSXOpeningElement"&&/^[a-z]/.test(n.name.name)&&!excluded.has(n.name.name)&&!n.attributes?.some(a=>a.name?.name==="data-layout-id")&&missing.push(`${file}:${n.name.name}`);
  Object.values(node as Record<string,unknown>).forEach(value=>Array.isArray(value)?value.forEach(child=>child&&typeof child==="object"&&"type" in child&&visit(child,file)):value&&typeof value==="object"&&"type" in value&&visit(value,file));
 };
 for(const file of new Set(inventory.map(row=>row.file)))visit(parseAst(readFileSync(file,"utf8"),{lang:"tsx"}),file);
 expect(missing).toEqual([]);
});

test("fixed navigation controls have individual identities while task records share a source template",()=>{
 const source=readFileSync("src/frontend/components/ProductivityHub.tsx","utf8");
 expect(source).toContain('data-layout-context={layoutEditingBuild ? id : undefined}');
 expect(source).toContain('data-layout-context={layoutEditingBuild ? label : undefined}');
 expect(source).not.toContain('data-layout-context={layoutEditingBuild ? task.id');
 expect(source).toContain('data-layout-instance={layoutEditingBuild ? task.id : undefined}');
 expect(readFileSync("src/frontend/utils/freeform-dom.ts","utf8")).toContain('instanceKey:instance?regionKey');
});
