import {deadline} from "./canvas-sync.ts";
import {invoke,isTauri} from "@tauri-apps/api/core";
import {assertLocal} from "./local-records.ts";
import {googleIdentity,type GoogleProvider,type NotionProvider,type NotionSchema,type NotionItem,type PropertyType} from "./integrations.ts";
export interface ConnectionConfig {canvasOrigin:string|null;notionDatabase:string|null;notionDataSource:string|null;googleClientId:string|null;firebaseProject:string|null;firebaseApiKey:string|null;oauthBackend:string|null}
export interface ConnectionStatus {config:ConnectionConfig;canvas:boolean;notion:boolean;google:boolean;dev:boolean}
export const connectionConfig=():ConnectionConfig=>({canvasOrigin:null,notionDatabase:null,notionDataSource:null,googleClientId:null,firebaseProject:null,firebaseApiKey:null,oauthBackend:null});
export async function connectionStatus():Promise<ConnectionStatus>{assertLocal(isTauri());const value=await invoke<ConnectionStatus>("connections_status");assertLocal(value!==null&&typeof value==="object"&&typeof value.dev==="boolean"&&typeof value.canvas==="boolean"&&typeof value.notion==="boolean"&&typeof value.google==="boolean"&&value.config!==null);return value;}
export const configureConnections=(value:ConnectionConfig)=>invoke<void>("connections_configure",{value});
export const connectToken=(provider:"canvas"|"notion"|"google-client",secret:string,institutionPermits=false)=>invoke<void>("connections_connect_token",{provider,secret,institutionPermits});
export const disconnectConnection=(provider:"canvas"|"notion"|"google")=>invoke<void>("connections_disconnect",{provider});
export const readCanvas=(courseIds:string[]=[])=>invoke<unknown>("canvas_read",{courseIds,coursesOnly:false});
export const readCanvasCourses=()=>invoke<unknown>("canvas_read",{courseIds:[],coursesOnly:true});
type Raw=Record<string,unknown>;
const object=(value:unknown):Raw=>{assertLocal(value!==null&&typeof value==="object"&&!Array.isArray(value));return value as Raw;};
const rich=(value:unknown):string=>{assertLocal(Array.isArray(value));return value.map(item=>{const text=object(item);return String(text.plain_text??object(text.text).content??"");}).join("");};
export function notionSchema(raw:unknown):NotionSchema {
 const value=object(raw),properties=object(value.properties);assertLocal(typeof value.id==="string");
 const supported:Record<string,PropertyType>={title:"title",rich_text:"text",date:"date",select:"select",status:"status",checkbox:"checkbox",number:"number",url:"url",relation:"relation"};
 return {databaseId:value.id,properties:Object.entries(properties).filter(([,p])=>Object.hasOwn(supported,String(object(p).type))).map(([name,p])=>{const property=object(p),type=String(property.type),options=object(property[type]??{}).options;assertLocal(typeof property.id==="string");return {id:property.id,name,type:supported[type],...(Array.isArray(options)?{options:options.map(v=>String(object(v).name))}:{})};})};
}
const notionRead=(operation:string,extra:Record<string,unknown>={})=>invoke<unknown>("notion_read",{operation,...extra});
export async function notionItems(raw:unknown,readRelation:(pageId:string)=>Promise<unknown>,readProperty?:(pageId:string,propertyId:string)=>Promise<unknown>):Promise<NotionItem[]> {
 assertLocal(Array.isArray(raw));const related=new Map<string,string>();
 const results:NotionItem[]=[];for(const entry of raw){const page=object(entry);assertLocal(typeof page.id==="string"&&typeof page.last_edited_time==="string");const values:NotionItem["values"]={};
  for(const property of Object.values(object(page.properties))){const p=object(property),type=String(p.type),id=String(p.id);let value=p[type];
   if(p.has_more===true){assertLocal(readProperty!==undefined);const items=await readProperty(page.id,id);assertLocal(Array.isArray(items));value=items.map(item=>object(item)[type]);}
   switch(type){
    case "title":case "rich_text":values[id]=rich(value);break;
    case "date":{const raw=value===null?null:String(object(value).start);const converted=raw!==null&&raw.includes("T")?deadline(raw,Intl.DateTimeFormat().resolvedOptions().timeZone):null;values[id]=converted===null?raw:`${converted.dueDate}T${converted.dueTime}`;break;}
    case "select":case "status":values[id]=value===null?null:String(object(value).name);break;
    case "checkbox":assertLocal(typeof value==="boolean");values[id]=value;break;
    case "number":assertLocal(value===null||typeof value==="number"&&Number.isFinite(value));values[id]=value;break;
    case "url":assertLocal(value===null||typeof value==="string");values[id]=value;break;
    case "relation":{assertLocal(Array.isArray(value));const names:string[]=[];for(const relation of value){const relationId=String(object(relation).id);if(!related.has(relationId)){const parent=object(await readRelation(relationId)),title=Object.values(object(parent.properties)).find(p=>object(p).type==="title");assertLocal(title!==undefined);related.set(relationId,rich(object(title).title));}names.push(related.get(relationId)!);}values[id]=names.length?names.join(", "):null;break;}
   }
  }
  assertLocal([page.is_archived,page.in_trash].every(flag=>flag===undefined||typeof flag==="boolean"));
  results.push({pageId:page.id,editedAt:page.last_edited_time,values,...(page.is_archived===undefined&&page.in_trash===undefined?{}:{archived:page.is_archived===true||page.in_trash===true})});
 }return results;
}
export const nativeGoogle:GoogleProvider={identity:async()=>{const value=await invoke<import("./integrations.ts").GoogleIdentity|null>("google_identity");return value===null?null:googleIdentity(value);},connect:async()=>googleIdentity(await invoke("google_connect")),disconnect:()=>disconnectConnection("google")};
export const nativeNotion:NotionProvider={schema:async()=>notionSchema(await notionRead("schema")),read:async(since)=>notionItems((await Promise.all([false,true].map(archived=>notionRead("query",{editedSince:since??null,archived})))).flat(),pageId=>notionRead("relation",{pageId}),(pageId,propertyId)=>notionRead("property",{pageId,propertyId:decodeURIComponent(propertyId)})),disconnect:async()=>{await disconnectConnection("notion");dispatchEvent(new Event("jeqqi-connections"));}};
export async function notionDataSources():Promise<Array<{id:string;name:string}>>{const value=object(await notionRead("database"));assertLocal(Array.isArray(value.data_sources));return value.data_sources.map(item=>{const source=object(item);assertLocal(typeof source.id==="string"&&typeof source.name==="string");return {id:source.id,name:source.name};});}

export const brokerConnect=(provider:"canvas"|"notion")=>invoke<void>("connections_oauth",{provider});
