import {parseAst} from "rolldown/parseAst";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const path="docs/element-layout-source-inventory.json",prior=JSON.parse(readFileSync(path,"utf8"));
const additional=["ProductivityHub","CosmeticGallery","TaskName","Achievements","CosmeticControls","ProtectionAccess","ColdTurkeySection","AccountCloud","ConnectionsSettings","CanvasConnection","IslamicCalendar","CalendarSection","AssignmentSource","PrayerNotificationTest","PrayerNotificationDiagnostics","TaskOrderHistory","RecoverySettings","DebtOverview","BreakAnalyticsPanel","RecoveryExplanation","SettingsCategories","FocusModePreferences","FocusSessionHeading"].map(name=>`src/frontend/components/${name}.tsx`);
const files=[...new Set<string>([...prior.map((row:{file:string})=>row.file),...additional])];
const changed=["src/frontend/index.tsx","src/frontend/settings.tsx",...additional,...["AccountControl","CalendarWidget","NotionConnection","SalahBar","PrayerSettings","PersonalizationSettings"].map(name=>`src/frontend/components/${name}.tsx`)];
const excluded=new Set(["option","br","title","circle","path","line","defs","mask","rect","polyline"]);
type Node={type:string;start:number;end:number;[key:string]:any};
function walk(node:Node,visit:(node:Node,ancestors:Node[])=>void,ancestors:Node[]=[]){visit(node,ancestors);for(const value of Object.values(node)){const children=Array.isArray(value)?value:[value];for(const child of children)child&&typeof child==="object"&&typeof child.type==="string"&&walk(child,visit,[...ancestors,node]);}}
const attr=(node:Node,name:string)=>node.attributes?.find((a:Node)=>a.name?.name===name);
const id=(node:Node,source:string)=>{const a=attr(node,"data-layout-id")??attr(node,"layoutId");return a?source.slice(a.start,a.end).match(/"([^"]+)"/)?.[1]??null:null;};
for(const file of changed){let source=readFileSync(file,"utf8");const edits:Array<{at:number;value:string}>=[];
 walk(parseAst(source,{lang:"tsx"}) as Node,node=>{const tag=node.name?.name;if(node.type==="JSXOpeningElement"&&typeof tag==="string"&&/^[a-z]/.test(tag)&&!excluded.has(tag)&&!attr(node,"data-layout-id")){const key=`${file.split("/").at(-1)!.slice(0,-4).toLowerCase()}-${tag}-${createHash("sha256").update(`${file}:${node.start}`).digest("hex").slice(0,8)}`;edits.push({at:node.name.end,value:` data-layout-id={layoutEditingBuild ? "${key}" : undefined}`});}});
 for(const edit of edits.sort((a,b)=>b.at-a.at))source=source.slice(0,edit.at)+edit.value+source.slice(edit.at);
 source.includes('import { layoutEditingBuild }')||(source='import { layoutEditingBuild } from "../utils/layout-tags.ts";\n'+source);writeFileSync(file,source);
}
const rows:Array<Record<string,unknown>>=[];
for(const file of files){const source=readFileSync(file,"utf8");walk(parseAst(source,{lang:"tsx"}) as Node,(node,ancestors)=>{if(node.type!=="JSXOpeningElement")return;const key=id(node,source);if(key===null)return;const previous=prior.find((row:{file:string;id:string})=>row.file===file&&row.id===key),parents=[...ancestors].reverse();const parentSource=parents.map(p=>p.type==="JSXElement"&&p.openingElement!==node?id(p.openingElement,source):null).find(Boolean)??null,component=parents.find(p=>p.type==="FunctionDeclaration"||p.type==="VariableDeclarator")?.id?.name??"";
 rows.push({...previous,id:key,file,line:source.slice(0,(attr(node,"data-layout-id")??attr(node,"layoutId")).start+source.slice((attr(node,"data-layout-id")??attr(node,"layoutId")).start).indexOf(`"${key}"`)).split("\n").length,component:previous?.component??component,tag:node.name.name,parentSource,context:previous?.context??null,identity:"literal source ID + source-ID ancestry + fixed UI context; repeated records share templates",operations:"freeform-contract",sizeConstraints:"runtime measured; see freeform-contract",persistence:"Dev localStorage; local/user profile + screen + breakpoint + prayer header visibility; portable layout export includes both variants and saved/good/raw archives"});});}
writeFileSync(path,JSON.stringify(rows,null,2)+"\n");console.log(JSON.stringify({sites:rows.length,identifiers:new Set(rows.map(row=>row.id)).size}));
