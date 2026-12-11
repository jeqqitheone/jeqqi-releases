//! Administrator-owned configuration binds the service, executable pins and independent recovery.
use crate::{require,Result,valid_block};
use serde::{Serialize,Deserialize};
use std::path::{Path,PathBuf};
use sha2::{Digest,Sha256};
pub const SERVICE_NAME:&str="JEQQIWorkProtection";
pub const SERVICE_PIPE:&str=r"\\.\pipe\JEQQI.WorkProtection.Service.v1";
pub const MAX_CONFIG:usize=64*1024;
pub fn hash(bytes:&[u8])->String{format!("{:x}",Sha256::digest(bytes))}
pub fn digest(value:&str)->bool{value.len()==64&&value.bytes().all(|b|b.is_ascii_hexdigit()&&!b.is_ascii_uppercase())}
pub fn sid(value:&str)->bool{value.starts_with("S-1-")&&value.len()<185&&value.split('-').skip(1).all(|s|!s.is_empty()&&s.bytes().all(|b|b.is_ascii_digit()))}

#[derive(Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Image {pub path:PathBuf,pub sha256:String}
impl Image {pub fn validate(&self)->Result<()>{require(self.path.is_absolute()&&digest(&self.sha256),"Invalid enrolled image pin")}}
#[derive(Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Peer {pub image:Image,pub sid:String}
#[derive(Clone,Copy,Serialize,Deserialize,PartialEq,Eq)]
#[serde(rename_all="snake_case")]
pub enum Backend {Mock,Real}
#[derive(Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Enrollment {
 pub version:u32,pub service_name:String,pub service_sid:String,pub install_root:PathBuf,pub data_root:PathBuf,
 pub controller:Image,pub client:Peer,pub recovery:Peer,pub cli:Image,pub block_name:String,
 pub recovery_public_key:String,pub recovery_thumbprint:String,pub backend:Backend,
 #[serde(default)] pub qualification_block:Option<String>,
 #[serde(default,skip_serializing_if="Option::is_none")] pub access_policy:Option<crate::access::Policy>,
}
impl Enrollment {
 pub fn validate(&self)->Result<()>{
  require(self.version==1&&self.service_name==SERVICE_NAME&&valid_block(&self.block_name),"Invalid service enrollment")?;
  require(!self.block_name.eq_ignore_ascii_case("Frozen Turkey")&&self.qualification_block.as_ref().is_none_or(|name|valid_block(name)&&name.starts_with("JEQQI Qualification ")&&name!=&self.block_name&&!name.eq_ignore_ascii_case("Frozen Turkey")),"Device blocks and unscoped qualification targets are prohibited")?;
  require(self.install_root.is_absolute()&&self.data_root.is_absolute()&&self.install_root!=self.data_root,"Invalid protected directories")?;
  require(sid(&self.service_sid)&&self.service_sid.starts_with("S-1-5-80-")&&sid(&self.client.sid)&&sid(&self.recovery.sid),"Invalid service or peer SID")?;
  require(self.client.sid!=self.recovery.sid&&self.service_sid!=self.client.sid&&self.service_sid!=self.recovery.sid,"Separate service, normal user and recovery identities are required")?;
  self.access_policy.as_ref().map_or(Ok(()),|policy|policy.validate(&self.block_name))?;
  require(self.access_policy.as_ref().is_none_or(|p|self.qualification_block.as_ref().is_none_or(|name|!p.names(&self.block_name).iter().any(|n|n.eq_ignore_ascii_case(name)))),"Qualification targets must be outside every managed category")?;
  for image in [&self.controller,&self.client.image,&self.recovery.image,&self.cli]{image.validate()?;}
  require([&self.controller,&self.client.image,&self.recovery.image].iter().all(|image|image.path.starts_with(&self.install_root)),"Enrolled executables must be inside the protected installation")?;
  require(self.client.image.path!=self.recovery.image.path&&self.client.image.path!=self.controller.path&&self.recovery.image.path!=self.controller.path,"Executable roles must be separate")?;
  require(self.cli.path.file_name().and_then(|s|s.to_str())==Some("Cold Turkey Blocker.exe"),"Only the official Cold Turkey executable is supported")?;
  require(self.recovery_thumbprint.len()==40&&self.recovery_thumbprint.bytes().all(|b|b.is_ascii_hexdigit()),"Invalid recovery certificate thumbprint")?;
  require(self.recovery_public_key.len()>=400&&self.recovery_public_key.len()<=2048,"Invalid recovery public key size")
 }
 pub fn fingerprint(&self)->Result<String>{self.validate()?;Ok(hash(&serde_json::to_vec(self).map_err(|_|"Enrollment serialization failed")?))}
 pub fn read(path:&Path)->Result<Self>{let bytes=bounded_read(path,MAX_CONFIG)?;let value:Self=serde_json::from_slice(&bytes).map_err(|_|"Invalid service enrollment JSON")?;value.validate()?;Ok(value)}
}
pub fn bounded_read(path:&Path,max:usize)->Result<Vec<u8>>{
 require(std::fs::metadata(path).map_err(|_|"Protected file unavailable")?.len()<=max as u64,"Protected file exceeds its size limit")?;
 let bytes=std::fs::read(path).map_err(|_|"Protected file read failed")?;require(bytes.len()<=max,"Protected file exceeds its size limit")?;Ok(bytes)
}
#[derive(Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Approval {
 pub version:u32,pub enrollment_sha256:String,pub vault_sha256:String,pub recovery_response:String,
 pub owner_approved:bool,pub session_zero_qualified:bool,pub argument_exposure_qualified:bool,pub offline_recovery_qualified:bool,
 pub evidence_sha256:String,
}
impl Approval {
 pub fn verify(&self,enrollment_hash:&str,vault_hash:&str,recovery_response:&str)->Result<()>{
  require(self.version==1&&self.owner_approved&&self.session_zero_qualified&&self.argument_exposure_qualified&&self.offline_recovery_qualified,"Live activation qualification and owner approval are incomplete")?;
  require(digest(&self.evidence_sha256)&&self.enrollment_sha256==enrollment_hash&&self.vault_sha256==vault_hash&&self.recovery_response==recovery_response,"Activation evidence does not match the protected enrollment and recovery proof")
 }
}
