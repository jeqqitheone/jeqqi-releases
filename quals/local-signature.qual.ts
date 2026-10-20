import { beforeAll,afterAll,expect,test } from "vitest";
import { generateKeyPairSync,sign,createHash,randomBytes } from "node:crypto";
import { mkdirSync,mkdtempSync,writeFileSync,rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join,resolve } from "node:path";
const target=resolve("src-tauri/target/local-signature-qual");
const binary=join(target,"debug/jeqqi-verify-local-signature.exe");
let folder:string;
beforeAll(()=>{mkdirSync(target,{recursive:true});const build=spawnSync("cargo",["build","--manifest-path","tools/verify-local-signature/Cargo.toml","--locked","--offline","--target-dir",target],{encoding:"utf8"});expect(build.status,build.stderr).toBe(0);folder=mkdtempSync(join(target,"fixtures-"));},120000);
afterAll(()=>{folder&&rmSync(folder,{recursive:true,force:true});});
function fixture(version="0.1.12",filename="fixture.exe") {
 const {publicKey,privateKey}=generateKeyPairSync("ed25519"),id=randomBytes(8),data=Buffer.from("MZsynthetic installer qualification"),trusted=`timestamp:0\tfile:${filename}\tversion:${version}`;
 const raw=sign(null,createHash("blake2b512").update(data).digest(),privateKey),global=sign(null,Buffer.concat([raw,Buffer.from(trusted)]),privateKey);
 const key=Buffer.concat([Buffer.from("Ed"),id,publicKey.export({format:"der",type:"spki"}).subarray(-32)]);
 const signature=Buffer.from(`untrusted comment: synthetic qualification\n${Buffer.concat([Buffer.from("ED"),id,raw]).toString("base64")}\ntrusted comment: ${trusted}\n${global.toString("base64")}\n`).toString("base64");
 const config={identifier:"com.jeqqi.desktop",version:"0.1.12",plugins:{updater:{requireSignedVersion:true,pubkey:Buffer.from(`untrusted comment: synthetic public key\n${key.toString("base64")}\n`).toString("base64")}}};
 const dir=mkdtempSync(join(folder,"case-")),paths=[join(dir,"config.json"),join(dir,filename),join(dir,"installer.sig"),"0.1.12"];
 writeFileSync(paths[0],JSON.stringify(config));writeFileSync(paths[1],data);writeFileSync(paths[2],signature);
 return {paths,config,run:()=>spawnSync(binary,paths,{encoding:"utf8"})};
}
test("official Minisign verification accepts the matching prehashed installer and trusted version",()=>{const f=fixture(),r=f.run();expect(r.status,r.stderr).toBe(0);expect(JSON.parse(r.stdout)).toMatchObject({verified:true,version:"0.1.12"});});
test("changed installer bytes fail cryptographic verification",()=>{const f=fixture();writeFileSync(f.paths[1],"MZtampered");expect(f.run().status).not.toBe(0);});
test("a correctly signed wrong version is rejected",()=>{expect(fixture("0.1.10").run().status).not.toBe(0);});
test("a different public key is rejected",()=>{const f=fixture(),other=fixture();f.config.plugins.updater.pubkey=other.config.plugins.updater.pubkey;writeFileSync(f.paths[0],JSON.stringify(f.config));expect(f.run().status).not.toBe(0);});
test("missing signature and malformed signature are rejected",()=>{const f=fixture();writeFileSync(f.paths[2],"");expect(f.run().status).not.toBe(0);writeFileSync(f.paths[2],"invalid");expect(f.run().status).not.toBe(0);});
test("Dev identity and unsigned-version configurations are rejected",()=>{const f=fixture();f.config.identifier="com.jeqqi.desktop.dev";writeFileSync(f.paths[0],JSON.stringify(f.config));expect(f.run().status).not.toBe(0);f.config.identifier="com.jeqqi.desktop";f.config.plugins.updater.requireSignedVersion=false;writeFileSync(f.paths[0],JSON.stringify(f.config));expect(f.run().status).not.toBe(0);});
