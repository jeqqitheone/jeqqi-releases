import assert from "node:assert/strict";
import {randomBytes,createCipheriv,createDecipheriv,createHash} from "node:crypto";
export type Provider="canvas"|"notion";
export interface ProviderConfig {clientId:string;clientSecret:string;origin:string}
export interface ServiceConfig {origin:string;key:Buffer;providers:Partial<Record<Provider,ProviderConfig>>}
export interface Session {uid:string;provider:Provider;origin:string;expires:number;status:"pending"|"exchanging"|"connected"|"error"}
export interface Tokens {access_token:string;refresh_token?:string;expiresAt?:number}
export interface Store {
 createSession(id:string,value:Session):Promise<void>;
 session(id:string):Promise<Session|null>;
 claim(id:string,now:number):Promise<Session>;
 finish(id:string,status:"connected"|"error"):Promise<void>;
 credential(id:string):Promise<string|null>;
 saveCredential(id:string,value:string):Promise<void>;
 deleteCredential(id:string):Promise<void>;
}
export const binding=(uid:string,provider:Provider,origin:string)=>createHash("sha256").update(JSON.stringify([uid,provider,origin])).digest("hex");
export function seal(value:Tokens,key:Buffer,aad:string):string {assert.equal(key.length,32);const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,iv);cipher.setAAD(Buffer.from(aad));const data=Buffer.concat([cipher.update(JSON.stringify(value),"utf8"),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),data]).toString("base64");}
export function unseal(value:string,key:Buffer,aad:string):Tokens {const bytes=Buffer.from(value,"base64"),cipher=createDecipheriv("aes-256-gcm",key,bytes.subarray(0,12));cipher.setAAD(Buffer.from(aad));cipher.setAuthTag(bytes.subarray(12,28));const result=JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString("utf8"));assert.equal(typeof result.access_token,"string");return result;}
export class HttpError extends Error {status:number;retry:string|null;constructor(status:number,retry:string|null=null){super(`ProviderHttp${status}`);this.status=status;this.retry=retry;}}
export async function jsonRequest(url:URL,init:RequestInit,fetcher:typeof fetch=fetch):Promise<{data:any;link:string|null}> {
 const response=await fetcher(url,{...init,redirect:"error",signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw new HttpError(response.status,response.headers.get("retry-after"));
 assert(Number(response.headers.get("content-length")??0)<=8_000_000);
 const reader=response.body!.getReader(),chunks:Uint8Array[]=[];let size=0;
 for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.length;if(size>8_000_000){await reader.cancel();throw new Error("ProviderResponseTooLarge");}chunks.push(chunk.value);}
 return {data:JSON.parse(Buffer.concat(chunks).toString("utf8")),link:response.headers.get("link")};
}
export class Broker {
 config:ServiceConfig;store:Store;fetcher:typeof fetch;
 constructor(config:ServiceConfig,store:Store,fetcher:typeof fetch=fetch){assert.equal(config.key.length,32);const origin=new URL(config.origin);assert.equal(origin.protocol,"https:");assert.equal(origin.origin,config.origin);this.config=config;this.store=store;this.fetcher=fetcher;}
 provider(name:string):ProviderConfig {assert(name==="canvas"||name==="notion");const value=this.config.providers[name];assert(value,"ProviderConfigurationRequired");return value;}
 async start(uid:string,name:string,origin?:string){const provider=name as Provider,config=this.provider(name);assert(provider!=="canvas"||origin===config.origin);const session=randomBytes(32).toString("hex");await this.store.createSession(session,{uid,provider,origin:config.origin,expires:Date.now()+180000,status:"pending"});const url=new URL(provider==="canvas"?"/login/oauth2/auth":"/v1/oauth/authorize",config.origin);
  url.search=new URLSearchParams({client_id:config.clientId,response_type:"code",redirect_uri:`${this.config.origin}/oauth/callback/${provider}`,state:session,...(provider==="notion"?{owner:"user"}:{scope:"url:GET|/api/v1/users/:id url:GET|/api/v1/courses url:GET|/api/v1/courses/:course_id/assignments"})}).toString();return {session,authorizationUrl:url.href};
 }
 async status(uid:string,id:string){const session=await this.store.session(id);assert(session?.uid===uid&&session.expires>Date.now());return {status:session.status};}
 async callback(provider:string,id:string,code:string){assert(/^[a-f0-9]{64}$/.test(id)&&code.length>0&&code.length<=4096);const session=await this.store.claim(id,Date.now());assert.equal(session.provider,provider);const config=this.provider(provider);
  try {const tokens=await this.exchange(session.provider,config,{grant_type:"authorization_code",code,redirect_uri:`${this.config.origin}/oauth/callback/${provider}`});const key=binding(session.uid,session.provider,session.origin);await this.store.saveCredential(key,seal(tokens,this.config.key,key));await this.store.finish(id,"connected");}catch(e){await this.store.finish(id,"error");throw e;}
 }
 async exchange(provider:Provider,config:ProviderConfig,fields:Record<string,string>):Promise<Tokens>{const url=new URL(provider==="canvas"?"/login/oauth2/token":"/v1/oauth/token",config.origin);const headers:Record<string,string>={Accept:"application/json","Content-Type":provider==="canvas"?"application/x-www-form-urlencoded":"application/json"};
  const body=provider==="canvas"?new URLSearchParams({...fields,client_id:config.clientId,client_secret:config.clientSecret}).toString():JSON.stringify(fields);
  provider==="notion"&&(headers.Authorization=`Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`);
  const {data}=await jsonRequest(url,{method:"POST",headers,body},this.fetcher);assert(typeof data.access_token==="string"&&data.access_token.length>0);assert(data.refresh_token===undefined||typeof data.refresh_token==="string");assert(data.expires_in===undefined||Number.isFinite(data.expires_in)&&data.expires_in>0);
  return {access_token:data.access_token,...(data.refresh_token?{refresh_token:data.refresh_token}:{}),...(data.expires_in?{expiresAt:Date.now()+data.expires_in*1000}:{})};
 }
 async tokens(uid:string,provider:Provider,force=false):Promise<Tokens>{const config=this.provider(provider),key=binding(uid,provider,config.origin),stored=await this.store.credential(key);assert(stored,"ProviderNotConnected");const tokens=unseal(stored,this.config.key,key);
  if(force||tokens.expiresAt!==undefined&&tokens.expiresAt-Date.now()<60000){assert(tokens.refresh_token,"ProviderReauthorizationRequired");const next=await this.exchange(provider,config,{grant_type:"refresh_token",refresh_token:tokens.refresh_token});next.refresh_token??=tokens.refresh_token;await this.store.saveCredential(key,seal(next,this.config.key,key));return next;}return tokens;
 }
 validateProxy(provider:Provider,input:{method:string;url:string;body:unknown}){const config=this.provider(provider),url=new URL(input.url);assert(url.origin===config.origin&&!url.username&&!url.password&&!url.hash);const allowed=provider==="canvas"?input.method==="GET"&&/^\/api\/v1\/(courses(?:\/\d+\/assignments)?|users\/self)$/.test(url.pathname):input.method==="POST"&&/^\/v1\/data_sources\/[a-zA-Z0-9-]+\/query$/.test(url.pathname)||input.method==="GET"&&/^\/v1\/(databases\/[a-zA-Z0-9-]+|data_sources\/[a-zA-Z0-9-]+|pages\/[a-zA-Z0-9-]+(?:\/properties\/[^/]+)?)$/.test(url.pathname);
  assert(allowed,"ReadOnlyProviderPathRequired");assert(input.method!=="GET"||input.body===null||input.body===undefined);return url;
 }
 async proxy(uid:string,name:string,input:{method:string;url:string;body:unknown}){const provider=name as Provider,url=this.validateProxy(provider,input),token=await this.tokens(uid,provider);const read=(access:string)=>jsonRequest(url,{method:input.method,headers:{Authorization:`Bearer ${access}`,Accept:"application/json",...(provider==="notion"?{"Notion-Version":"2026-03-11"}:{}),...(input.body==null?{}:{"Content-Type":"application/json"})},...(input.body==null?{}:{body:JSON.stringify(input.body)})},this.fetcher);
  try{return await read(token.access_token);}catch(e){if(e instanceof HttpError&&e.status===401&&token.refresh_token)return read((await this.tokens(uid,provider,true)).access_token);throw e;}
 }
 async disconnect(uid:string,name:string){const provider=name as Provider,config=this.provider(name);await this.store.deleteCredential(binding(uid,provider,config.origin));return {disconnected:true};}
}
