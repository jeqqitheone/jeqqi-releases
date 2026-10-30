import {parseAst} from "rolldown/parseAst";

export interface LanguageFinding {file:string;line:number;text:string;match:string}
// These signatures identify observed unwanted prose, rather than Latin-derived English words.
const prohibited=/\b(?:humana\s+recognitio|(?:Subopera|Opera)\s+ordinata|lorem\s+ipsum|Regulae\s+post|Configuratio\s+post|Auctoritas\s+recepta|secretum\s+clientis|Secretum\s+clientis|nuntios|nuntii|nuntium|probatio|probationem|recognitionem|Oratio|Praeparatio\s+publica|Copiae\s+exspectant|Historiae\s+(?:differunt|comparatae|integrae)|Restitutionem\s+confirma|Localem\s+copiam|Cloud\s+copiam|Nulla\s+electione|Servare\s+localia|Serva\s+in|Hoc\s+arcanum|Hic\s+solum|Data\s+localia|OAuth\s+institutionis|Institutio\s+hanc|Non\s+praesto|Configuratio,\s+fasciculus|Status\s+Salah\s+legi|Tutela\s+Salah\s+servari|Fenestra|interventionis|conspectu|selectionis|parentem|movetur|Movere|Typographiam|dispositionis|originalia|servantur|Dispositio|sustinet|nondum|praevisio|minutae|eligere|salvare)\b/i;
type Node={type:string;start:number;end:number;[key:string]:any};
const machine=(text:string)=>/^(?:https?:\/\/|[a-z]+:\/\/|[A-Za-z]:[\\/]|\.{1,2}[\\/]|\/(?!\/)|\\\\(?=\S))/i.test(text.trim());
export function languageFindings(file:string,source:string):LanguageFinding[] {
 const spans:Array<{text:string;at:number}>=[];
 const add=(text:unknown,at:number)=>{typeof text==="string"&&!machine(text)&&spans.push({text,at});};
 const script=/\.(?:[cm]?[jt]sx?)$/.test(file);
 if(script){
  const visit=(node:Node,parent?:Node)=>{
   const name=parent?.type==="JSXAttribute"?parent.name?.name:parent?.type==="Property"?parent.key?.name??parent.key?.value:null;
   const identifier=["id","identifier","key","href","src","path","url","data-layout-id"].includes(name);
   !identifier&&node.type==="Literal"&&add(node.value,node.start);
   node.type==="JSXText"&&add(node.value,node.start);
   node.type==="TemplateElement"&&add(node.value.raw,node.start);
   for(const value of Object.values(node)){for(const child of Array.isArray(value)?value:[value]){child&&typeof child==="object"&&typeof child.type==="string"&&visit(child,node);}}
  };
  visit(parseAst(source,{lang:file.endsWith("x")?"tsx":"ts"}) as Node);
  for(const match of source.matchAll(/\/\*[\s\S]*?\*\/|^\s*\/\/[^\r\n]*/gm))spans.push({text:match[0],at:match.index!});
 }else if(/\.(?:rs|ps1)(?:\.template)?$/.test(file)){
  for(const match of source.matchAll(/"(?:\\.|[^"\\])*"|'[^'\r\n]*'|^\s*(?:\/\/|#)[^\r\n]*/gm))add(match[0],match.index!);
  for(const match of source.matchAll(/@'[\s\S]*?^'@/gm))add(match[0],match.index!);
 }else{add(source,0);}
 const rows=spans.flatMap(span=>span.text.split(/\r?\n/).map((text,index)=>({file,line:source.slice(0,span.at).split("\n").length+index,text:text.trim(),match:prohibited.exec(text)?.[0]??""}))).filter(row=>row.match);
 return [...new Map(rows.map(row=>[`${row.file}:${row.line}:${row.match}`,row])).values()].sort((a,b)=>a.line-b.line);
}
