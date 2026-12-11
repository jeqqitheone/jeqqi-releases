//! Public enrollment contains pins and role identities only. The normal account never reads the vault.
use crate::{enrollment::{Image,bounded_read,digest,sid},native,require,Result};
use serde::{Deserialize,Serialize};
use std::path::PathBuf;
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct PublicEnrollment {pub version:u32,pub use_service:bool,pub install_root:PathBuf,pub controller:Image,pub service_sid:String,pub recovery_sid:String}
pub fn installed()->Result<Option<PublicEnrollment>> {
 let root=PathBuf::from(std::env::var_os("ProgramFiles").ok_or("Protected Program Files root unavailable")?).join("JEQQI Work Protection");
 let path=root.join("public.json");
 if !path.exists(){return Ok(None);}
 let value:PublicEnrollment=serde_json::from_slice(&bounded_read(&path,16*1024)?).map_err(|_|"Invalid public service enrollment")?;
 require(value.version==1&&value.install_root==root&&value.controller.path==root.join("jeqqi-work-protection.exe")&&digest(&value.controller.sha256)&&sid(&value.recovery_sid)&&sid(&value.service_sid)&&value.service_sid.starts_with("S-1-5-80-")&&value.recovery_sid!=crate::pipe::identity(std::process::id())?,"Invalid public service identity or location")?;
 let writers=["S-1-5-18","S-1-5-32-544",value.recovery_sid.as_str()];let user=crate::pipe::identity(std::process::id())?;let readers=[value.service_sid.as_str(),user.as_str()];
 for item in [&root,&path,&value.controller.path]{native::verify_acl(item,&writers,&readers)?;}
 require(crate::file_hash(&value.controller.path)?==value.controller.sha256,"Installed controller image differs from public enrollment")?;
 Ok(Some(value))
}
