//! Windows-only execution and filesystem checks. No shell, impersonation or interactive desktop is used.
use crate::{enrollment::{Enrollment,Image},file_hash,require,Result,secret::Secret,cold_turkey::{Environment,PasswordAdapter},Adapter,Receipt};
use std::{path::Path,os::windows::{fs::{MetadataExt,OpenOptionsExt},io::AsRawHandle}};
use windows_sys::Win32::{Foundation::*,Security::{*,Authorization::*},Storage::FileSystem::*,System::{Threading::*,Diagnostics::ToolHelp::*}};
use zeroize::Zeroizing;

pub(crate) fn wide(value:&str)->Vec<u16>{value.encode_utf16().chain(Some(0)).collect()}
pub(crate) struct Handle(pub HANDLE);
impl Drop for Handle{fn drop(&mut self){unsafe{CloseHandle(self.0);}}}
pub(crate) struct Descriptor(pub PSECURITY_DESCRIPTOR);
impl Drop for Descriptor{fn drop(&mut self){unsafe{LocalFree(self.0);}}}
pub(crate) fn descriptor(sddl:&str)->Result<Descriptor>{
 let mut value=std::ptr::null_mut();require(unsafe{ConvertStringSecurityDescriptorToSecurityDescriptorW(wide(sddl).as_ptr(),1,&mut value,std::ptr::null_mut())}!=0,"Security descriptor creation failed")?;Ok(Descriptor(value))
}
pub fn sid_text(sid:PSID)->Result<String>{
 let mut text=std::ptr::null_mut();require(unsafe{ConvertSidToStringSidW(sid,&mut text)}!=0,"Security SID conversion failed")?;
 let mut count=0;unsafe{while *text.add(count)!=0{count+=1;}}
 let result=String::from_utf16(unsafe{std::slice::from_raw_parts(text,count)}).map_err(|_|"Invalid security SID".into());unsafe{LocalFree(text.cast());}result
}
pub fn reject_reparse(path:&Path)->Result<()>{
 require(path.is_absolute()&&!path.components().any(|c|matches!(c,std::path::Component::ParentDir))&&matches!(path.components().next(),Some(std::path::Component::Prefix(p)) if matches!(p.kind(),std::path::Prefix::Disk(_)|std::path::Prefix::VerbatimDisk(_))),"A local absolute path without traversal is required")?;
 for current in path.ancestors(){require(std::fs::symlink_metadata(current).map_err(|_|"Protected path unavailable")?.file_attributes()&FILE_ATTRIBUTE_REPARSE_POINT==0,"Reparse points are not allowed in protected paths")?;}
 Ok(())
}
struct ProtectedPath {files:Vec<std::fs::File>}
fn open_metadata(path:&Path)->Result<std::fs::File>{
 // FILE_READ_DATA makes Windows enforce delete sharing; metadata-only handles do not pin a name.
 let file=std::fs::OpenOptions::new().access_mode(READ_CONTROL|FILE_READ_ATTRIBUTES|FILE_READ_DATA).share_mode(FILE_SHARE_READ|FILE_SHARE_WRITE).custom_flags(FILE_FLAG_BACKUP_SEMANTICS|FILE_FLAG_OPEN_REPARSE_POINT).open(path).map_err(|_|"Protected path access denied")?;
 require(file.metadata().map_err(|_|"Protected metadata unavailable")?.file_attributes()&FILE_ATTRIBUTE_REPARSE_POINT==0,"Reparse points are not allowed in protected paths")?;Ok(file)
}
fn protect_path(path:&Path)->Result<ProtectedPath>{
 reject_reparse(path)?;
 for component in path.components(){
  require(!matches!(component,std::path::Component::Normal(s) if s.to_str().is_none_or(|s|s.contains(':')||s.ends_with(['.',' ']))),"Ambiguous protected path component")?;
 }
 let files=path.ancestors().collect::<Vec<_>>().into_iter().rev().map(open_metadata).collect::<Result<Vec<_>>>()?;Ok(ProtectedPath{files})
}
fn inspect_acl(file:&std::fs::File,scope:crate::acl::Scope,writers:&[&str],readers:&[&str])->Result<()> {
 let(mut owner,mut dacl,mut raw)=(std::ptr::null_mut(),std::ptr::null_mut(),std::ptr::null_mut());
 require(unsafe{GetSecurityInfo(file.as_raw_handle(),SE_FILE_OBJECT,OWNER_SECURITY_INFORMATION|DACL_SECURITY_INFORMATION,&mut owner,std::ptr::null_mut(),&mut dacl,std::ptr::null_mut(),&mut raw)}==ERROR_SUCCESS,"Protected path security inspection failed")?;
 let _descriptor=Descriptor(raw);require(!raw.is_null()&&!owner.is_null()&&!dacl.is_null(),"A protected owner and explicit DACL are required")?;
 let(mut control,mut revision)=(0,0);require(unsafe{GetSecurityDescriptorControl(raw,&mut control,&mut revision)}!=0,"Security descriptor control unavailable")?;
 // Only Windows-owned descriptors reach these APIs. Untrusted byte fixtures use the bounded parser.
 let bytes=match control&SE_SELF_RELATIVE!=0{
  true=>{let size=unsafe{GetSecurityDescriptorLength(raw)} as usize;require((20..=262144).contains(&size),"Invalid security descriptor length")?;unsafe{std::slice::from_raw_parts(raw.cast::<u8>(),size)}.to_vec()},
  false=>{let mut size=0;require(unsafe{MakeSelfRelativeSD(raw,std::ptr::null_mut(),&mut size)}==0&&unsafe{GetLastError()}==ERROR_INSUFFICIENT_BUFFER&&(20..=262144).contains(&size),"Security descriptor sizing failed")?;let mut bytes=vec![0;size as usize];require(unsafe{MakeSelfRelativeSD(raw,bytes.as_mut_ptr().cast(),&mut size)}!=0,"Security descriptor conversion failed")?;bytes},
 };
 crate::acl::validate(&bytes,scope,writers,readers)
}
pub fn verify_acl(path:&Path,writers:&[&str],readers:&[&str])->Result<()> {
 let protected=protect_path(path)?;let file=protected.files.last().ok_or("Protected path is empty")?;
 inspect_acl(file,crate::acl::Scope::Object{directory:file.metadata().map_err(|_|"Protected metadata unavailable")?.is_dir()},writers,readers)
}
pub fn verify_installation(config:&Enrollment,path:&Path)->Result<()> {
 config.validate()?;let writers=["S-1-5-18","S-1-5-32-544",config.recovery.sid.as_str()];let readers=[config.service_sid.as_str(),config.client.sid.as_str()];
 require(path.parent()==Some(config.install_root.as_path()),"Enrollment must be in the protected installation root")?;
 for item in [&config.install_root,path,&config.controller.path,&config.client.image.path,&config.recovery.image.path]{verify_acl(item,&writers,&readers)?;}
 for image in [&config.controller,&config.client.image,&config.recovery.image]{require(file_hash(&image.path)?==image.sha256,"Protected executable hash mismatch")?;}
 verify_acl(&config.data_root,&["S-1-5-18","S-1-5-32-544",config.recovery.sid.as_str(),config.service_sid.as_str()],&[])
}
pub fn verify_recovery_installation(config:&Enrollment,path:&Path)->Result<()> {
 config.validate()?;require(path.parent()==Some(config.install_root.as_path()),"Recovery enrollment must be in the protected installation")?;
 let writers=["S-1-5-18","S-1-5-32-544",config.recovery.sid.as_str()];let readers=[config.service_sid.as_str(),config.client.sid.as_str()];
 for item in [&config.install_root,path,&config.recovery.image.path]{verify_acl(item,&writers,&readers)?;}
 require(file_hash(&config.recovery.image.path)?==config.recovery.image.sha256,"Recovery executable pin mismatch")?;
 verify_acl(&config.data_root,&["S-1-5-18","S-1-5-32-544",config.recovery.sid.as_str(),config.service_sid.as_str()],&[])
}
fn vendor_tree(parent:&Path,writers:&[&str],readers:&[&str])->Result<Vec<std::fs::File>>{
 let mut pending=vec![parent.to_path_buf()];let mut held=Vec::new();
 while let Some(path)=pending.pop(){
  require(held.len()<4096,"Vendor tree exceeds the bounded security inspection")?;
  let file=open_metadata(&path)?;let meta=file.metadata().map_err(|_|"Vendor metadata unavailable")?;
  inspect_acl(&file,crate::acl::Scope::Vendor{directory:meta.is_dir()},writers,readers)?;
  match meta.is_dir(){
   true=>{for child in std::fs::read_dir(&path).map_err(|_|"Vendor directory enumeration denied")?{pending.push(child.map_err(|_|"Vendor child unavailable")?.path());require(pending.len()+held.len()<4096,"Vendor tree exceeds the bounded security inspection")?;}},
   false=>{let mut info:BY_HANDLE_FILE_INFORMATION=unsafe{std::mem::zeroed()};require(unsafe{GetFileInformationByHandle(file.as_raw_handle(),&mut info)}!=0&&info.nNumberOfLinks==1,"Vendor files must not have hard-link aliases")?;},
  }held.push(file);
 }
 Ok(held)
}
pub fn verify_vendor(image:&Image)->Result<()> {
 let parent=image.path.parent().ok_or("CLI directory unavailable")?;let protected=protect_path(parent)?;
 let writers=&crate::acl::ADMINISTRATORS;let readers=&crate::acl::VENDOR_READERS;
 for file in protected.files.iter().take(protected.files.len()-1){inspect_acl(file,crate::acl::Scope::Ancestor,writers,readers)?;}
 let _tree=vendor_tree(parent,writers,readers)?;
 require(image.path.is_file(),"Cold Turkey image is not a regular vendor file")?;
 require(file_hash(&image.path)?==image.sha256,"Cold Turkey executable hash mismatch")
}
pub fn interface_open()->Result<bool> {
 let snapshot=Handle(unsafe{CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS,0)});require(snapshot.0!=INVALID_HANDLE_VALUE,"Process snapshot unavailable")?;
 let mut entry:PROCESSENTRY32W=unsafe{std::mem::zeroed()};entry.dwSize=std::mem::size_of::<PROCESSENTRY32W>() as u32;
 let mut found=unsafe{Process32FirstW(snapshot.0,&mut entry)};
 while found!=0 {
  let length=entry.szExeFile.iter().position(|n|*n==0).unwrap_or(entry.szExeFile.len());
  if String::from_utf16_lossy(&entry.szExeFile[..length]).eq_ignore_ascii_case("Cold Turkey Blocker.exe"){return Ok(true);}
  found=unsafe{Process32NextW(snapshot.0,&mut entry)};
 }
 require(unsafe{GetLastError()}==ERROR_NO_MORE_FILES,"Process snapshot inspection failed")?;Ok(false)
}

fn execute_pinned(image:&Image,arguments:&[&str],identity:&str,timeout_ms:u32)->Result<i32>{
 require(file_hash(&image.path)?==image.sha256,"CLI image pin mismatch")?;
 require(crate::pipe::identity(std::process::id())?==identity,"CLI executor identity mismatch")?;
 require(arguments.iter().all(|a|!a.contains('"')&&!a.chars().any(char::is_control))&&image.path.to_str().is_some_and(|s|!s.contains('"')&&!s.chars().any(char::is_control)),"Invalid process argument encoding")?;
 let security=descriptor(&format!("D:P(A;;GA;;;SY)(A;;GA;;;{identity})"))?;
 let attributes=SECURITY_ATTRIBUTES{nLength:std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,lpSecurityDescriptor:security.0,bInheritHandle:0};
 let executable=wide(image.path.to_str().ok_or("CLI path encoding invalid")?);
 let capacity=image.path.to_str().unwrap().len()+arguments.iter().map(|a|a.len()).sum::<usize>()+3*(arguments.len()+1);
 let mut line=Zeroizing::new(String::with_capacity(capacity));
 for arg in std::iter::once(image.path.to_str().unwrap()).chain(arguments.iter().copied()) {line.push('"');line.push_str(arg);line.push('"');line.push(' ');}
 let mut command=Zeroizing::new(Vec::with_capacity(line.encode_utf16().count()+1));command.extend(line.encode_utf16());command.push(0);require(command.len()<32767,"CLI command exceeds Windows limits")?;
 let cwd=wide(image.path.parent().and_then(Path::to_str).ok_or("CLI directory encoding invalid")?);
 let mut environment=Vec::new();
 let root=std::env::var("SystemRoot").map_err(|_|"Windows root unavailable")?;
 let mut entries=std::collections::BTreeMap::new();
 for name in ["APPDATA","LOCALAPPDATA","PROGRAMDATA","PROGRAMFILES","PROGRAMFILES(X86)","SYSTEMDRIVE","SYSTEMROOT","TEMP","TMP","USERPROFILE","WINDIR"] {if let Some(value)=std::env::var_os(name){entries.insert(name.to_owned(),value.to_string_lossy().into_owned());}}
 entries.insert("PATH".into(),format!("{root}\\System32;{root}"));
 for (key,value) in entries {require(!value.contains('\0'),"Invalid service environment")?;environment.extend(format!("{key}={value}").encode_utf16());environment.push(0);}environment.push(0);
 let mut startup:STARTUPINFOW=unsafe{std::mem::zeroed()};startup.cb=std::mem::size_of::<STARTUPINFOW>() as u32;startup.dwFlags=STARTF_USESTDHANDLES;
 let mut process:PROCESS_INFORMATION=unsafe{std::mem::zeroed()};
 // Null standard handles, no inherited handles, a private process/thread DACL and no interactive window.
 require(unsafe{CreateProcessW(executable.as_ptr(),command.as_mut_ptr(),&attributes,&attributes,0,CREATE_NO_WINDOW|CREATE_SUSPENDED|CREATE_UNICODE_ENVIRONMENT,environment.as_ptr().cast(),cwd.as_ptr(),&startup,&mut process)}!=0,"CLI creation failed")?;
 drop(command);drop(line);let child=Handle(process.hProcess);let thread=Handle(process.hThread);
 let correct=crate::pipe::identity(process.dwProcessId).is_ok_and(|sid|sid==identity)&&crate::pipe::process_session(process.dwProcessId).is_ok_and(|s|crate::pipe::process_session(std::process::id()).is_ok_and(|own|s==own));
 if !correct {unsafe{TerminateProcess(child.0,1);}return Err("CLI child identity validation failed before execution".into());}
 if unsafe{ResumeThread(thread.0)}==u32::MAX {unsafe{TerminateProcess(child.0,1);}return Err("CLI resume failed before execution".into());}
 match unsafe{WaitForSingleObject(child.0,timeout_ms)} {
  WAIT_OBJECT_0=>{let mut code=0;require(unsafe{GetExitCodeProcess(child.0,&mut code)}!=0,"CLI exit status unavailable")?;Ok(code as i32)},
  _=>Err("CLI outcome unknown; automatic replay is prohibited".into()),
 }
}
pub struct RealEnvironment {config:Enrollment}
impl RealEnvironment {
 pub(crate) fn enrolled(config:Enrollment)->Result<Self>{
  require(!cfg!(feature="qualification"),"Qualification binaries cannot execute real Cold Turkey commands")?;
  require(crate::pipe::identity(std::process::id())?==config.service_sid&&crate::pipe::process_session(std::process::id())?==0,"Real execution requires the enrolled noninteractive service identity")?;
  Ok(Self{config})
 }
}
impl Environment for RealEnvironment {
 fn privacy_ready(&mut self)->bool{privacy_gate().is_ok()}
 fn interface_open(&mut self)->std::result::Result<bool,()>{interface_open().map_err(|_|())}
 fn available(&mut self)->bool{verify_vendor(&self.config.cli).is_ok()}
 fn credential(&mut self)->std::result::Result<Secret,()>{crate::vault::read_verified(&self.config).map_err(|_|())}
 fn run(&mut self,args:&[&str])->std::result::Result<i32,()>{
  require(args.len()==4&&["-start","-stop"].contains(&args[0])&&self.config.access_policy.as_ref().map_or(args[1]==self.config.block_name,|p|p.names(&self.config.block_name).iter().any(|n|n==args[1]))&&args[2]=="-password","Unapproved CLI operation").map_err(|_|())?;
  verify_vendor(&self.config.cli).map_err(|_|())?;
  require(!interface_open().map_err(|_|())?,"Cold Turkey interface is open").map_err(|_|())?;
  execute_pinned(&self.config.cli,args,&self.config.service_sid,15_000).map_err(|_|())
 }
}
pub struct RealAdapter(PasswordAdapter<RealEnvironment>);
impl RealAdapter{pub(crate) fn enrolled(config:Enrollment)->Result<Self>{Ok(Self(PasswordAdapter::new(RealEnvironment::enrolled(config)?)))}}
impl Adapter for RealAdapter {
 fn execute(&mut self,block:&str,blocked:bool)->Receipt{self.0.execute(block,blocked)}
 fn is_mock(&self)->bool{false}
 fn applied_code(&self)->&'static str{"cli_process_exit_zero_unverified"}
}
#[cfg(feature="qualification")]
pub fn qualification_process(image:&Image,args:&[&str],timeout_ms:u32)->Result<i32>{
 require(image.path.file_name().and_then(|s|s.to_str())==Some("jeqqi-cli-fixture.exe")&&args.len()==3&&args[0]=="--synthetic-only"&&["ok","reject","slow"].contains(&args[1])&&args[2].starts_with("SYNTHETIC_ONLY_"),"Only the synthetic fixture executable is allowed")?;
 execute_pinned(image,args,&crate::pipe::identity(std::process::id())?,timeout_ms)
}
pub fn offline_stop(config:&Enrollment,secret:&Secret)->Result<i32>{
 offline_stop_target(config,secret,false)
}
pub fn offline_stop_target(config:&Enrollment,secret:&Secret,qualification:bool)->Result<i32>{
 let targets=match qualification{true=>vec![config.qualification_block.clone().ok_or("No enrolled qualification block")?],false=>config.access_policy.as_ref().map_or_else(||vec![config.block_name.clone()],|p|p.names(&config.block_name))};
 for target in targets{let code=offline_stop_named(config,secret,&target,qualification)?;require(code==0,"A managed recovery command has an unverified failure; do not replay")?;}Ok(0)
}
pub fn offline_stop_named(config:&Enrollment,secret:&Secret,target:&str,qualification:bool)->Result<i32>{
 require(!cfg!(feature="qualification"),"Qualification binaries cannot execute offline vendor commands")?;
 require(crate::pipe::elevated(std::process::id())?&&crate::pipe::identity(std::process::id())?==config.recovery.sid,"Separate recovery administrator required")?;
 require(!interface_open()?,"Finish editing and exit the Cold Turkey interface before recovery")?;
 verify_vendor(&config.cli)?;
 privacy_gate()?;
 require(match qualification{true=>config.qualification_block.as_deref()==Some(target),false=>config.access_policy.as_ref().map_or(target==config.block_name,|p|p.names(&config.block_name).iter().any(|n|n==target))},"Recovery target is outside the protected allowlist")?;
 secret.with_cli_arguments(target,false,|args|execute_pinned(&config.cli,args,&config.recovery.sid,15_000))?
}
pub fn qualification_probe(config:&Enrollment,secret:&Secret,blocked:bool)->Result<i32>{
 let target=config.qualification_block.as_deref().ok_or("No enrolled disposable qualification block")?;
 require(target.starts_with("JEQQI Qualification ")&&target!=config.block_name,"Only the enrolled disposable qualification block can be probed")?;
 probe_named(config,secret,target,blocked)
}
pub fn managed_probe(config:&Enrollment,secret:&Secret,index:usize,blocked:bool)->Result<i32>{
 let names=config.access_policy.as_ref().ok_or("Selective enrollment required")?.names(&config.block_name);
 probe_named(config,secret,names.get(index).ok_or("Managed target index is outside enrollment")?,blocked)
}
fn probe_named(config:&Enrollment,secret:&Secret,target:&str,blocked:bool)->Result<i32>{
 require(!cfg!(feature="qualification")&&crate::pipe::identity(std::process::id())?==config.service_sid&&crate::pipe::process_session(std::process::id())?==0,"A separately approved service-side native qualification is required")?;
 privacy_gate()?;verify_vendor(&config.cli)?;require(!interface_open()?,"Finish editing and exit the interface before an explicit native qualification")?;
 secret.with_cli_arguments(target,blocked,|args|execute_pinned(&config.cli,args,&config.service_sid,15_000))?
}

pub fn privacy_gate()->Result<()> {
 use windows_sys::Win32::System::{Registry::*,Services::*};
 let mut value=0u32;let mut size=4;
 let status=unsafe{RegGetValueW(HKEY_LOCAL_MACHINE,wide(r"Software\Microsoft\Windows\CurrentVersion\Policies\System\Audit").as_ptr(),wide("ProcessCreationIncludeCmdLine_Enabled").as_ptr(),RRF_RT_REG_DWORD,std::ptr::null_mut(),(&mut value as *mut u32).cast(),&mut size)};
 require(matches!(status,ERROR_SUCCESS|ERROR_FILE_NOT_FOUND|ERROR_PATH_NOT_FOUND)&&value==0,"Command-line auditing is enabled or cannot be inspected; password execution is blocked")?;
 let manager=unsafe{OpenSCManagerW(std::ptr::null(),std::ptr::null(),SC_MANAGER_CONNECT)};require(!manager.is_null(),"Process-monitoring review is required")?;
 let result=(||->Result<()>{
  for name in ["Sysmon","Sysmon64"] {
   let service=unsafe{OpenServiceW(manager,wide(name).as_ptr(),SERVICE_QUERY_STATUS)};
   if !service.is_null(){unsafe{CloseServiceHandle(service);}return Err("Known process-command monitoring is installed; password execution requires a different supported integration".into());}
   require(unsafe{GetLastError()}==ERROR_SERVICE_DOES_NOT_EXIST,"Process-monitoring inspection failed")?;
  }
  Ok(())
 })();unsafe{CloseServiceHandle(manager);}result
}

#[cfg(test)]mod quals{
 use super::*;
 fn set_fixture_acl(path:&Path,sddl:&str){let descriptor=descriptor(sddl).unwrap();let(mut present,mut defaulted,mut dacl)=(0,0,std::ptr::null_mut());assert!(unsafe{GetSecurityDescriptorDacl(descriptor.0,&mut present,&mut dacl,&mut defaulted)}!=0);let mut name=wide(path.to_str().unwrap());assert_eq!(unsafe{SetNamedSecurityInfoW(name.as_mut_ptr(),SE_FILE_OBJECT,DACL_SECURITY_INFORMATION|PROTECTED_DACL_SECURITY_INFORMATION,std::ptr::null_mut(),std::ptr::null_mut(),dacl,std::ptr::null_mut())},ERROR_SUCCESS);}
 #[test]fn private_file_acl_rejects_public_read_and_public_write_without_touching_live_paths(){
  let root=tempfile::tempdir().unwrap();let path=root.path().join("synthetic-protected-file");std::fs::write(&path,b"synthetic-only").unwrap();let sid=crate::pipe::identity(std::process::id()).unwrap();let writers=["S-1-5-18",sid.as_str()];
  set_fixture_acl(&path,&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})"));verify_acl(&path,&writers,&[]).unwrap();
  set_fixture_acl(&path,&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})(A;;FR;;;WD)"));assert!(verify_acl(&path,&writers,&[]).is_err());verify_acl(&path,&writers,&["S-1-1-0"]).unwrap();
  set_fixture_acl(&path,&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})(A;;FW;;;WD)"));assert!(verify_acl(&path,&writers,&["S-1-1-0"]).is_err());
 }
 #[test]fn path_traversal_is_rejected_before_opening_any_target(){let root=tempfile::tempdir().unwrap();assert!(reject_reparse(&root.path().join("..").join("unrelated")).is_err());}
 #[test]fn protected_paths_reject_missing_and_ambiguous_targets(){
  let root=tempfile::tempdir().unwrap();let path=root.path().join("synthetic-file");std::fs::write(&path,b"synthetic-only").unwrap();
  for path in [root.path().join("missing"),root.path().join("synthetic-file."),root.path().join("synthetic-file "),root.path().join("synthetic-file:stream")]{assert!(protect_path(&path).is_err());}
 }
 #[test]fn held_path_handles_prevent_parent_and_file_substitution(){
  let root=tempfile::tempdir().unwrap();let dir=root.path().join("synthetic-dir");std::fs::create_dir(&dir).unwrap();let path=dir.join("file");std::fs::write(&path,b"synthetic-only").unwrap();
  let held=protect_path(&path).unwrap();assert_eq!(held.files.len(),path.ancestors().count());assert!(std::fs::rename(&path,dir.join("replacement")).is_err());assert!(std::fs::rename(&dir,root.path().join("moved")).is_err());drop(held);std::fs::rename(&dir,root.path().join("moved")).unwrap();
 }
 #[test]fn junction_substitution_is_rejected_without_following_the_target(){
  use std::os::windows::process::CommandExt;
  let root=tempfile::tempdir().unwrap();let target=root.path().join("target");let alias=root.path().join("alias");std::fs::create_dir(&target).unwrap();
  let status=std::process::Command::new("cmd.exe").args(["/D","/C","mklink","/J"]).arg(&alias).arg(&target).creation_flags(CREATE_NO_WINDOW).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null()).status().unwrap();assert!(status.success());
  assert!(protect_path(&alias).is_err());assert!(open_metadata(&alias).is_err());std::fs::remove_dir(&alias).unwrap();assert!(target.is_dir());
 }
 #[test]fn child_permissions_are_checked_beyond_creator_owner_templates(){
  let root=tempfile::tempdir().unwrap();let path=root.path().join("synthetic-file");std::fs::write(&path,b"synthetic-only").unwrap();let sid=crate::pipe::identity(std::process::id()).unwrap();let writers=["S-1-5-18",sid.as_str()];
  set_fixture_acl(root.path(),&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})(A;OICIIO;GA;;;CO)"));set_fixture_acl(&path,&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})"));
  vendor_tree(root.path(),&writers,&crate::acl::VENDOR_READERS).unwrap();
  set_fixture_acl(&path,&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})(A;;FW;;;BU)"));assert!(vendor_tree(root.path(),&writers,&crate::acl::VENDOR_READERS).is_err());
  set_fixture_acl(&path,&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})"));set_fixture_acl(root.path(),&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})(A;OICI;FW;;;BU)"));assert!(vendor_tree(root.path(),&writers,&crate::acl::VENDOR_READERS).is_err());
 }
 #[test]fn vendor_hard_link_aliases_are_rejected(){
  let root=tempfile::tempdir().unwrap();let path=root.path().join("synthetic-file");std::fs::write(&path,b"synthetic-only").unwrap();let sid=crate::pipe::identity(std::process::id()).unwrap();let writers=["S-1-5-18",sid.as_str()];
  for p in [root.path(),path.as_path()]{set_fixture_acl(p,&format!("D:P(A;;FA;;;SY)(A;;FA;;;{sid})"));}std::fs::hard_link(&path,root.path().join("alias")).unwrap();assert!(vendor_tree(root.path(),&writers,&[]).is_err());
 }
 #[test]fn recovery_security_validation_survives_missing_controller_and_client_binaries(){
  use crate::enrollment::{Backend,Peer};
  let root=tempfile::tempdir().unwrap();let install=root.path().join("install");let data=root.path().join("data");std::fs::create_dir(&install).unwrap();std::fs::create_dir(&data).unwrap();
  let recovery=install.join("recovery.exe");std::fs::write(&recovery,b"synthetic executable placeholder").unwrap();let own=crate::pipe::identity(std::process::id()).unwrap();
  let image=|name:&str|Image{path:install.join(name),sha256:"a".repeat(64)};
  let config=Enrollment{version:1,service_name:crate::enrollment::SERVICE_NAME.into(),service_sid:"S-1-5-80-11-22-33-44-55".into(),install_root:install.clone(),data_root:data.clone(),controller:image("missing-controller.exe"),client:Peer{image:image("missing-client.exe"),sid:"S-1-5-21-11-22-33-1001".into()},recovery:Peer{image:Image{path:recovery.clone(),sha256:file_hash(&recovery).unwrap()},sid:own.clone()},cli:Image{path:root.path().join("vendor/Cold Turkey Blocker.exe"),sha256:"b".repeat(64)},block_name:"Synthetic designated block".into(),recovery_public_key:"A".repeat(600),recovery_thumbprint:"A".repeat(40),backend:Backend::Real,qualification_block:None,access_policy:None};
  let path=install.join("offline-enrollment.json");std::fs::write(&path,serde_json::to_vec(&config).unwrap()).unwrap();
  for item in [&install,&data,&path,&recovery]{set_fixture_acl(item,&format!("D:P(A;;FA;;;SY)(A;;FA;;;{own})"));}
  assert!(verify_installation(&config,&path).is_err());verify_recovery_installation(&config,&path).unwrap();
 }
}
