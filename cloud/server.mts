import assert from "node:assert/strict";
import {createServer} from "node:http";
import {initializeApp,applicationDefault} from "firebase-admin/app";
import {getAuth} from "firebase-admin/auth";
import {getFirestore} from "firebase-admin/firestore";
import {Broker,HttpError,type Store,type Session,type ProviderConfig} from "./core.mts";
initializeApp({credential:applicationDefault()});
const db=getFirestore(),auth=getAuth();
const sessions=db.collection("privateOAuthSessions"),credentials=db.collection("privateOAuthCredentials");
const store:Store={
 createSession:async(id,value)=>{await sessions.doc(id).create(value);},
 session:async id=>(await sessions.doc(id).get()).data() as Session??null,
 claim:async(id,now)=>db.runTransaction(async tx=>{const ref=sessions.doc(id),value=(await tx.get(ref)).data() as Session;assert(value?.status==="pending"&&value.expires>now);tx.update(ref,{status:"exchanging"});return value;}),
 finish:async(id,status)=>{await sessions.doc(id).update({status});},
 credential:async id=>(await credentials.doc(id).get()).data()?.sealed??null,
 saveCredential:async(id,sealed)=>{await credentials.doc(id).set({sealed});},
 deleteCredential:async id=>{await credentials.doc(id).delete();}
};
const provider=(prefix:string,origin:string|undefined):ProviderConfig|undefined=>process.env[`${prefix}_CLIENT_ID`]?{origin:origin!,clientId:process.env[`${prefix}_CLIENT_ID`]!,clientSecret:process.env[`${prefix}_CLIENT_SECRET`]!}:undefined;
const providers={canvas:provider("CANVAS",process.env.CANVAS_ORIGIN),notion:provider("NOTION","https://api.notion.com")};
for(const value of Object.values(providers).filter(Boolean)){assert(value!.clientSecret&&value!.origin);const url=new URL(value!.origin);assert(url.protocol==="https:"&&url.origin===value!.origin&&!url.username&&!url.password);}
const broker=new Broker({origin:process.env.PUBLIC_ORIGIN!,key:Buffer.from(process.env.OAUTH_ENCRYPTION_KEY_BASE64!,"base64"),providers},store);
const server=createServer(async(req,res)=>{
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 try {
  const url=new URL(req.url!,"https://service.invalid");
  const callback=url.pathname.match(/^\/oauth\/callback\/(canvas|notion)$/);
  if(callback){assert.equal(req.method,"GET");assert.equal(url.searchParams.getAll("state").length,1);assert.equal(url.searchParams.getAll("code").length,1);assert(!url.searchParams.has("error"));await broker.callback(callback[1],url.searchParams.get("state")!,url.searchParams.get("code")!);res.setHeader("Content-Type","text/plain; charset=utf-8");res.end("Authorization received. You can return to J.E.Q.Q.I.");return;}
  const authorization=req.headers.authorization;assert(typeof authorization==="string"&&authorization.startsWith("Bearer "),"AuthenticationRequired");const identity=await auth.verifyIdToken(authorization.slice(7),true);assert(identity.firebase.sign_in_provider==="google.com");
  let bytes=Buffer.alloc(0);for await(const chunk of req){assert(bytes.length+chunk.length<=1000000);bytes=Buffer.concat([bytes,chunk]);}const body=bytes.length?JSON.parse(bytes.toString("utf8")):null;
  const session=url.pathname.match(/^\/v1\/oauth\/session\/([a-f0-9]{64})$/),proxy=url.pathname.match(/^\/v1\/proxy\/(canvas|notion)$/);
  let result:unknown;
  if(req.method==="POST"&&url.pathname==="/v1/oauth/start")result=await broker.start(identity.uid,body.provider,body.origin);
  else if(req.method==="GET"&&session)result=await broker.status(identity.uid,session[1]);
  else if(req.method==="POST"&&proxy)result=await broker.proxy(identity.uid,proxy[1],body);
  else if(req.method==="POST"&&url.pathname==="/v1/oauth/disconnect")result=await broker.disconnect(identity.uid,body.provider);
  else {res.statusCode=404;res.end();return;}
  res.setHeader("Content-Type","application/json");res.end(JSON.stringify(result));
 }catch(e){res.statusCode=e instanceof HttpError?e.status:400;e instanceof HttpError&&e.retry&&res.setHeader("Retry-After",e.retry);res.setHeader("Content-Type","application/json");res.end(JSON.stringify({error:e instanceof HttpError?e.message:"AuthorizationOrRequestFailed"}));}
});
// TODO: human review of Latin browser callback copy before public deployment.
server.requestTimeout=30000;server.headersTimeout=10000;server.maxHeadersCount=50;server.listen(Number(process.env.PORT??8080),"0.0.0.0");
