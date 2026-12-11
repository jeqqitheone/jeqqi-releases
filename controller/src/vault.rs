//! DPAPI for the service plus independent RSA-OAEP escrow. Plaintext is never serialized.
use crate::{enrollment::{Enrollment,Approval,bounded_read,hash},native::{verify_acl,RealAdapter},require,Result,secret::{self,Secret}};
use base64::{Engine,engine::general_purpose::STANDARD};
use serde::{Serialize,Deserialize};
use sha2::{Digest,Sha256};
use std::{path::Path,io::Write};
use windows_sys::Win32::Security::Cryptography::*;

struct Algorithm(BCRYPT_ALG_HANDLE);
impl Drop for Algorithm{fn drop(&mut self){unsafe{BCryptCloseAlgorithmProvider(self.0,0);}}}
struct Key(BCRYPT_KEY_HANDLE);
impl Drop for Key{fn drop(&mut self){unsafe{BCryptDestroyKey(self.0);}}}
fn rsa()->Result<Algorithm>{let mut handle=std::ptr::null_mut();require(unsafe{BCryptOpenAlgorithmProvider(&mut handle,BCRYPT_RSA_ALGORITHM,std::ptr::null(),0)}>=0,"RSA provider unavailable")?;Ok(Algorithm(handle))}
pub fn validate_public(blob:&[u8])->Result<()> {
 require(blob.len()>=24,"Truncated RSA recovery public key")?;
 let n=|i|u32::from_le_bytes(blob[i..i+4].try_into().unwrap()) as usize;
 require(n(0)==BCRYPT_RSAPUBLIC_MAGIC as usize&&[3072,4096].contains(&n(4))&&n(8)>0&&n(8)<=8&&n(12)==n(4)/8&&n(16)==0&&n(20)==0&&blob.len()==24+n(8)+n(12),"Recovery requires a 3072/4096-bit RSA public key blob")
}
pub fn encrypt(public:&[u8],plaintext:&[u8])->Result<Vec<u8>> {
 validate_public(public)?;let algorithm=rsa()?;let mut key=std::ptr::null_mut();
 require(unsafe{BCryptImportKeyPair(algorithm.0,std::ptr::null_mut(),BCRYPT_RSAPUBLIC_BLOB,&mut key,public.as_ptr(),public.len() as u32,0)}>=0,"Recovery public key import failed")?;let key=Key(key);
 let padding=BCRYPT_OAEP_PADDING_INFO{pszAlgId:BCRYPT_SHA256_ALGORITHM,pbLabel:std::ptr::null_mut(),cbLabel:0};let mut length=0;
 require(unsafe{BCryptEncrypt(key.0,plaintext.as_ptr(),plaintext.len() as u32,(&padding as *const BCRYPT_OAEP_PADDING_INFO).cast(),std::ptr::null_mut(),0,std::ptr::null_mut(),0,&mut length,BCRYPT_PAD_OAEP)}>=0,"Recovery encryption sizing failed")?;
 let mut bytes=vec![0;length as usize];require(unsafe{BCryptEncrypt(key.0,plaintext.as_ptr(),plaintext.len() as u32,(&padding as *const BCRYPT_OAEP_PADDING_INFO).cast(),std::ptr::null_mut(),0,bytes.as_mut_ptr(),length,&mut length,BCRYPT_PAD_OAEP)}>=0,"Recovery encryption failed")?;bytes.truncate(length as usize);Ok(bytes)
}
#[derive(Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Sealed {pub version:u32,pub enrollment_sha256:String,pub dpapi:String,pub escrow:String,pub challenge:String,pub response:String}
pub fn response(secret:&Secret,challenge:&str)->String{
 let mut digest=Sha256::new();digest.update(b"JEQQI-RECOVERY-v1\0");digest.update(secret.bytes());digest.update(challenge.as_bytes());format!("{:x}",digest.finalize())
}
impl Sealed {
 pub fn seal(config:&Enrollment,secret:&Secret)->Result<Self>{
  let public=STANDARD.decode(&config.recovery_public_key).map_err(|_|"Invalid recovery public key encoding")?;
  let escrow=encrypt(&public,secret.bytes())?;let dpapi=secret::protect(secret.bytes())?;let challenge=format!("{:032x}",rand::random::<u128>());
  Ok(Self{version:1,enrollment_sha256:config.fingerprint()?,dpapi:STANDARD.encode(dpapi),escrow:STANDARD.encode(escrow),response:response(secret,&challenge),challenge})
 }
 pub fn validate(&self,config:&Enrollment)->Result<()> {
  require(self.version==1&&self.enrollment_sha256==config.fingerprint()?&&self.challenge.len()==32&&self.challenge.bytes().all(|b|b.is_ascii_hexdigit())&&crate::enrollment::digest(&self.response),"Vault binding or challenge is invalid")?;
  require(STANDARD.decode(&self.dpapi).is_ok_and(|b|!b.is_empty()&&b.len()<=4096)&&STANDARD.decode(&self.escrow).is_ok_and(|b|[384,512].contains(&b.len())),"Invalid sealed credential size")
 }
 pub fn unlock(&self,config:&Enrollment)->Result<Secret>{
  self.validate(config)?;let bytes=STANDARD.decode(&self.dpapi).map_err(|_|"Invalid service credential encoding")?;
  let plaintext=secret::unprotect(&bytes)?;let secret=Secret::decode(&plaintext)?;
  require(response(&secret,&self.challenge)==self.response,"Service credential integrity mismatch")?;Ok(secret)
 }
 pub fn verify_recovered(&self,config:&Enrollment,secret:&Secret)->Result<()>{self.validate(config)?;require(response(secret,&self.challenge)==self.response,"Independent recovery credential verification failed")}
}
pub fn write_new(path:&Path,bytes:&[u8])->Result<()> {
 let mut file=std::fs::OpenOptions::new().write(true).create_new(true).open(path).map_err(|_|"Protected artifact exists or cannot be created")?;
 file.write_all(bytes).and_then(|_|file.sync_all()).map_err(|_|"Protected artifact flush failed".into())
}
pub fn provision(config:&Enrollment)->Result<()> {
 require(!cfg!(feature="qualification"),"Qualification binaries cannot provision live credentials")?;
 require(config.backend==crate::enrollment::Backend::Real&&crate::pipe::identity(std::process::id())?==config.service_sid&&crate::pipe::process_session(std::process::id())?==0,"Provisioning requires the separately enrolled service identity")?;
 require(!config.data_root.join("vault.json").exists()&&!config.data_root.join("vault.recovery.json").exists(),"A sealed credential or recovery copy already exists; it must not be replaced")?;
 let public=STANDARD.decode(&config.recovery_public_key).map_err(|_|"Invalid recovery key encoding")?;let _probe=encrypt(&public,b"JEQQI_PUBLIC_RECOVERY_KEY_CHECK")?;
 let secret=Secret::generate();let sealed=Sealed::seal(config,&secret)?;let bytes=serde_json::to_vec(&sealed).map_err(|_|"Vault serialization failed")?;
 // Recovery bytes are durable before a usable primary vault exists. Neither file can be overwritten.
 write_new(&config.data_root.join("vault.recovery.json"),&bytes)?;write_new(&config.data_root.join("vault.json"),&bytes)
}
pub fn load(config:&Enrollment,backup:bool)->Result<(Sealed,Vec<u8>)>{
 let path=config.data_root.join(match backup{true=>"vault.recovery.json",false=>"vault.json"});
 load_recovery_copy(config,&path)
}
pub fn load_recovery_copy(config:&Enrollment,path:&Path)->Result<(Sealed,Vec<u8>)>{
 require(path.parent()==Some(config.data_root.as_path()),"Recovery ciphertext must be in the protected data directory")?;
 verify_acl(path,&["S-1-5-18","S-1-5-32-544",config.service_sid.as_str(),config.recovery.sid.as_str()],&[])?;
 let bytes=bounded_read(path,16*1024)?;let sealed:Sealed=serde_json::from_slice(&bytes).map_err(|_|"Invalid protected vault JSON")?;sealed.validate(config)?;Ok((sealed,bytes))
}
pub fn read_verified(config:&Enrollment)->Result<Secret> {
 let (sealed,bytes)=load(config,false)?;let (_,backup)=load(config,true)?;require(bytes==backup,"Vault and independent recovery copy differ")?;
 let path=config.install_root.join("activation.json");
 verify_acl(&path,&["S-1-5-18","S-1-5-32-544",config.recovery.sid.as_str()],&[config.service_sid.as_str()])?;
 let approval:Approval=serde_json::from_slice(&bounded_read(&path,16*1024)?).map_err(|_|"Invalid activation approval")?;
 approval.verify(&config.fingerprint()?,&hash(&bytes),&sealed.response)?;
 crate::service::verify_evidence(config,&approval)?;
 sealed.unlock(config)
}
pub fn read_recovery_verified(config:&Enrollment)->Result<Secret>{
 let (sealed,bytes)=load(config,false)?;let (_,backup)=load(config,true)?;require(bytes==backup,"Vault and recovery copy differ")?;
 let path=config.data_root.join("recovery-proof.json");verify_acl(&path,&["S-1-5-18","S-1-5-32-544",config.recovery.sid.as_str(),config.service_sid.as_str()],&[])?;
 let proof:Approval=serde_json::from_slice(&bounded_read(&path,16*1024)?).map_err(|_|"Invalid independent recovery proof")?;
 require(proof.version==1&&proof.enrollment_sha256==config.fingerprint()?&&proof.vault_sha256==hash(&bytes)&&proof.recovery_response==sealed.response,"Independent encrypted PFX recovery has not been verified")?;
 sealed.unlock(config)
}
pub fn activated_adapter(config:Enrollment)->Result<RealAdapter>{let _validated=read_verified(&config)?;RealAdapter::enrolled(config)}

#[cfg(test)] mod quals {
 use super::*;
 #[test] fn rsa_escrow_can_recover_the_exact_synthetic_credential_without_dpapi(){
  let alg=rsa().unwrap();let mut key=std::ptr::null_mut();assert!(unsafe{BCryptGenerateKeyPair(alg.0,&mut key,3072,0)}>=0);let key=Key(key);assert!(unsafe{BCryptFinalizeKeyPair(key.0,0)}>=0);
  let mut length=0;assert!(unsafe{BCryptExportKey(key.0,std::ptr::null_mut(),BCRYPT_RSAPUBLIC_BLOB,std::ptr::null_mut(),0,&mut length,0)}>=0);let mut public=vec![0u8;length as usize];assert!(unsafe{BCryptExportKey(key.0,std::ptr::null_mut(),BCRYPT_RSAPUBLIC_BLOB,public.as_mut_ptr(),length,&mut length,0)}>=0);
  let secret=Secret::synthetic("SYNTHETIC_ONLY_recovery_credential").unwrap();let ciphertext=encrypt(&public,secret.bytes()).unwrap();assert!(!ciphertext.windows(secret.bytes().len()).any(|w|w==secret.bytes()));
  let padding=BCRYPT_OAEP_PADDING_INFO{pszAlgId:BCRYPT_SHA256_ALGORITHM,pbLabel:std::ptr::null_mut(),cbLabel:0};let mut plain=zeroize::Zeroizing::new(vec![0u8;384]);
  assert!(unsafe{BCryptDecrypt(key.0,ciphertext.as_ptr(),ciphertext.len() as u32,(&padding as *const BCRYPT_OAEP_PADDING_INFO).cast(),std::ptr::null_mut(),0,plain.as_mut_ptr(),plain.len() as u32,&mut length,BCRYPT_PAD_OAEP)}>=0);
  assert_eq!(&plain[..length as usize],secret.bytes());assert_ne!(response(&secret,"challenge"),response(&secret,"different"));
 }
 #[test] fn truncated_or_small_recovery_keys_and_vault_overwrites_fail(){assert!(validate_public(&[0;10]).is_err());let dir=tempfile::tempdir().unwrap();let path=dir.path().join("synthetic.json");write_new(&path,b"original").unwrap();assert!(write_new(&path,b"replacement").is_err());assert_eq!(std::fs::read(path).unwrap(),b"original");}
 #[test] fn encrypted_pfx_recovers_rust_cng_ciphertext_in_an_independent_dotnet_process(){
  use std::os::windows::process::CommandExt;
  let root=tempfile::Builder::new().prefix("jeqqi-escrow-qualification-").tempdir().unwrap();let script=std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("quals/escrow-roundtrip.ps1");
  let run=|operation:&str,expected:&str|{let output=std::process::Command::new("powershell.exe").args(["-NoProfile","-ExecutionPolicy","Bypass","-File",script.to_str().unwrap(),"-Operation",operation,"-Directory",root.path().to_str().unwrap(),"-ExpectedHash",expected]).creation_flags(0x08000000).output().unwrap();assert!(output.status.success(),"Independent synthetic escrow process failed: {}",String::from_utf8_lossy(&output.stderr));};
  run("generate","");let public=std::fs::read(root.path().join("public.blob")).unwrap();let secret=Secret::synthetic("SYNTHETIC_ONLY_independent_recovery").unwrap();let ciphertext=encrypt(&public,secret.bytes()).unwrap();std::fs::write(root.path().join("ciphertext.bin"),ciphertext).unwrap();run("verify",&hash(secret.bytes()));
 }
}
