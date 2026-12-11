//! SCM lifetime, inactive-by-default enrollment, and explicit administrator operations.
use crate::{enrollment::{Enrollment,Backend,SERVICE_NAME,bounded_read},pipe::{Message,Pin,Response,Server},native,require,Result,Adapter,Controller,Journal,Receipt,Status,vault};
use std::{path::{Path,PathBuf},sync::{OnceLock,atomic::{AtomicBool,Ordering}},time::{SystemTime,UNIX_EPOCH}};
use windows_sys::Win32::{Foundation::*,System::Services::*};
static STOP:AtomicBool=AtomicBool::new(false);
static CONFIG:OnceLock<PathBuf>=OnceLock::new();
fn now()->u64{SystemTime::now().duration_since(UNIX_EPOCH).expect("System clock predates Unix epoch").as_millis() as u64}
pub enum Driver {Mock,Inactive,Real(native::RealAdapter)}
impl Adapter for Driver {
 fn execute(&mut self,block:&str,blocked:bool)->Receipt{match self{Self::Mock=>Receipt::Applied,Self::Inactive=>Receipt::Unavailable,Self::Real(driver)=>driver.execute(block,blocked)}}
 fn is_mock(&self)->bool{matches!(self,Self::Mock)}
 fn applied_code(&self)->&'static str{match self{Self::Real(_)=>"cli_process_exit_zero_unverified",_=>"mock_process_exit_zero"}}
}
pub struct Host {pub controller:Controller<Driver>,pub config:Enrollment,active:bool,pub group:Option<crate::group::Group<Driver>>}
impl Host {
 pub fn open(config:Enrollment)->Result<Self>{
  config.validate()?;
  let (driver,active)=match config.backend{Backend::Mock=>(Driver::Mock,true),Backend::Real=>match config.install_root.join("activation.json").exists(){true=>{require(!cfg!(feature="qualification"),"Qualification binaries cannot activate a real backend")?;(Driver::Real(vault::activated_adapter(config.clone())?),true)},false=>(Driver::Inactive,false)}};
  let controller=Controller::open(Journal::new(config.data_root.join(format!("controller-{}.json",config.fingerprint()?)))?,config.block_name.clone(),driver)?;
  let group=match config.access_policy.clone(){None=>None,Some(policy)=>{let root=config.data_root.join(format!("access-{}",config.fingerprint()?));std::fs::create_dir_all(&root).map_err(|_|"Managed journal directory unavailable")?;let drivers=policy.names(&config.block_name).iter().skip(1).map(|_|match config.backend{Backend::Mock=>Ok(Driver::Mock),Backend::Real if active=>Ok(Driver::Real(vault::activated_adapter(config.clone())?)),_=>Ok(Driver::Inactive)}).collect::<Result<Vec<_>>>()?;Some(crate::group::Group::open(policy,&config.block_name,&root,drivers)?)}};
  Ok(Self{controller,config,active,group})
 }
 pub fn dispatch(&mut self,message:Message,client:bool,recovery:bool,at:u64)->Result<Response>{
  let status_only=matches!(&message,Message::Status{});
  match message {
   Message::Status {}=>{},
   Message::Plan{plan}=>{require(client&&self.active,"Access plan publisher denied")?;self.group.as_mut().ok_or("Selective policy is not enrolled")?.approve(plan,client,&mut self.controller,at)?;},
   Message::Access{frame}=>{require(client&&self.active,"Access observation caller denied")?;self.group.as_mut().ok_or("Selective policy is not enrolled")?.observe(frame,&mut self.controller,at)?;},
   Message::Observe{request}=>{require(client&&self.active&&self.group.is_none(),"Legacy observation requires an active single-target enrollment and authorized caller")?;self.controller.observe(request,at)?;},
   Message::Provision {}=>{require(recovery,"Separate recovery administrator authorization required")?;vault::provision(&self.config)?;},
   Message::Activate {}=>{
    require(recovery&&self.config.backend==Backend::Real&&!cfg!(feature="qualification"),"Live activation requires a non-qualification build and separate administrator authorization")?;
    native::privacy_gate()?;
    let driver=vault::activated_adapter(self.config.clone())?;
    self.controller.adapter=Driver::Real(driver);
    for target in self.group.iter_mut().flat_map(|g|g.sides.iter_mut()){target.adapter=Driver::Real(vault::activated_adapter(self.config.clone())?);}
    self.active=true;
   },
   Message::Recovery{id,complete}=>{require(recovery&&self.active,"Recovery requires the authorized administrator and an active controller; offline recovery remains separate")?;match self.group.as_mut(){Some(group)=>group.recovery(&mut self.controller,true,&id,complete,at)?,None=>self.controller.recovery(true,&id,complete,at)?};},
   Message::TargetProbe{id,index,blocked}=>{
    require(recovery&&self.config.backend==Backend::Real&&!cfg!(feature="qualification")&&id.len()>=16&&id.len()<=80&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-'),"Explicit recovery-administrator authorization for a managed-target qualification is required")?;
    let names=self.config.access_policy.as_ref().ok_or("No selective policy is enrolled")?.names(&self.config.block_name);let target=names.get(index).ok_or("Managed target index is outside enrollment")?;
    let secret=vault::read_recovery_verified(&self.config)?;let phase=match blocked{true=>"start",false=>"stop"};
    let stem=format!("managed-probe-{id}-{index}-{phase}");
    vault::write_new(&self.config.data_root.join(format!("{stem}.json")),&serde_json::to_vec(&serde_json::json!({"version":1,"at":at,"target":target,"phase":phase,"outcome":"pending"})).map_err(|_|"Managed probe serialization failed")?)?;
    let result=native::managed_probe(&self.config,&secret,index,blocked);
    vault::write_new(&self.config.data_root.join(format!("{stem}-receipt.json")),&serde_json::to_vec(&serde_json::json!({"version":1,"at":now(),"target":target,"outcome":match result{Ok(0)=>"process_exit_zero_external_state_unverified",_=>"failed_or_unknown"}})).map_err(|_|"Managed probe receipt failed")?)?;
    require(result==Ok(0),"Managed qualification failed or is unknown; do not replay automatically")?;
   },
   Message::Probe{id,blocked}=>{
    require(recovery&&self.config.backend==Backend::Real&&!cfg!(feature="qualification")&&id.len()>=16&&id.len()<=80&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-'),"Explicit recovery-administrator authorization for the enrolled disposable block is required")?;
    let secret=vault::read_recovery_verified(&self.config)?;let phase=match blocked{true=>"start",false=>"stop"};
    let record=self.config.data_root.join(format!("native-probe-{id}-{phase}.json"));
    vault::write_new(&record,&serde_json::to_vec(&serde_json::json!({"version":1,"at":at,"id":id,"phase":phase,"outcome":"pending"})).map_err(|_|"Probe audit serialization failed")?)?;
    let result=native::qualification_probe(&self.config,&secret,blocked);
    vault::write_new(&self.config.data_root.join(format!("native-probe-{id}-{phase}-receipt.json")),&serde_json::to_vec(&serde_json::json!({"version":1,"at":now(),"outcome":match result{Ok(0)=>"process_exit_zero_external_state_unverified",_=>"failed_or_unknown"}})).map_err(|_|"Probe receipt serialization failed")?)?;
    require(result==Ok(0),"Native qualification failed or its external outcome is unknown; do not repeat automatically")?;
   },
  }
  Ok(Response{access:self.group.as_ref().map(|g|g.report(&self.controller)),mock:self.controller.adapter.is_mock(),state:Some(Status::from(&self.controller.state)),error:match (status_only,self.active,self.group.as_ref().is_some_and(|g|g.ledger.pending)){(true,false,_)=>Some("Service prepared; live activation and verified independent recovery are still required".into()),(true,_,true)=>Some("Managed transaction interrupted; separate owner recovery is required".into()),_=>None}})
 }
 pub fn tick(&mut self,at:u64)->Result<()>{match self.active{true=>match self.group.as_mut(){Some(group)=>group.tick(&mut self.controller,at),None=>self.controller.tick(at)},false=>Ok(())}}
}
pub fn read_protected(path:&Path)->Result<Enrollment>{let config=Enrollment::read(path)?;native::verify_installation(&config,path)?;Ok(config)}
pub fn read_for_recovery(path:&Path)->Result<Enrollment>{let config=Enrollment::read(path)?;native::verify_recovery_installation(&config,path)?;Ok(config)}
pub fn launch(path:PathBuf)->Result<()> {
 require(!cfg!(feature="qualification"),"Qualification binaries cannot run as a privileged service")?;
 CONFIG.set(path).map_err(|_|"Service configuration already initialized")?;
 let mut name=native::wide(SERVICE_NAME);let table=[SERVICE_TABLE_ENTRYW{lpServiceName:name.as_mut_ptr(),lpServiceProc:Some(service_main)},SERVICE_TABLE_ENTRYW{lpServiceName:std::ptr::null_mut(),lpServiceProc:None}];
 require(unsafe{StartServiceCtrlDispatcherW(table.as_ptr())}!=0,"SCM service dispatcher unavailable; no controller was started")
}
unsafe extern "system" fn handler(control:u32,_:u32,_:*mut core::ffi::c_void,_:*mut core::ffi::c_void)->u32 {
 match control{SERVICE_CONTROL_STOP|SERVICE_CONTROL_SHUTDOWN=>{STOP.store(true,Ordering::SeqCst);NO_ERROR},SERVICE_CONTROL_INTERROGATE=>NO_ERROR,_=>ERROR_CALL_NOT_IMPLEMENTED}
}
unsafe extern "system" fn service_main(_:u32,_:*mut *mut u16){
 let handle=unsafe{RegisterServiceCtrlHandlerExW(native::wide(SERVICE_NAME).as_ptr(),Some(handler),std::ptr::null())};
 if handle.is_null(){return;}
 let set=|state,code,accepted|{let status=SERVICE_STATUS{dwServiceType:SERVICE_WIN32_OWN_PROCESS,dwCurrentState:state,dwControlsAccepted:accepted,dwWin32ExitCode:code,dwServiceSpecificExitCode:0,dwCheckPoint:0,dwWaitHint:match state{SERVICE_START_PENDING=>10_000,_=>0}};unsafe{SetServiceStatus(handle,&status);}};
 set(SERVICE_START_PENDING,NO_ERROR,0);
 let outcome=(||->Result<()>{
  let path=CONFIG.get().ok_or("Service enrollment path unavailable")?;let config=read_protected(path)?;
  require(crate::pipe::identity(std::process::id())?==config.service_sid&&crate::pipe::process_session(std::process::id())?==0,"SCM did not use the enrolled service account and Session 0")?;
  let mut server=Server::create_service(Pin::enrolled(&config.client.image,&config.client.sid,false)?,Pin::enrolled(&config.recovery.image,&config.recovery.sid,false)?)?;
  let mut host=Host::open(config)?;
  set(SERVICE_RUNNING,NO_ERROR,SERVICE_ACCEPT_STOP|SERVICE_ACCEPT_SHUTDOWN);
  while !STOP.load(Ordering::SeqCst){host.tick(now())?;server.poll_with(|message,client,recovery|host.dispatch(message,client,recovery,now()))?;std::thread::sleep(std::time::Duration::from_millis(100));}
  Ok(())
 })();
 // No password, command line, vendor output or account records enter the SCM status.
 set(SERVICE_STOPPED,match outcome{Ok(())=>NO_ERROR,Err(_)=>ERROR_SERVICE_SPECIFIC_ERROR},0);
}
pub fn require_disabled_stopped()->Result<&'static str> {
 struct ServiceHandle(SC_HANDLE);impl Drop for ServiceHandle{fn drop(&mut self){unsafe{CloseServiceHandle(self.0);}}}
 let manager=ServiceHandle(unsafe{OpenSCManagerW(std::ptr::null(),std::ptr::null(),SC_MANAGER_CONNECT)});require(!manager.0.is_null(),"SCM inspection denied")?;
 let service=ServiceHandle(unsafe{OpenServiceW(manager.0,native::wide(SERVICE_NAME).as_ptr(),SERVICE_QUERY_CONFIG|SERVICE_QUERY_STATUS)});
 if service.0.is_null(){return match unsafe{GetLastError()}{ERROR_SERVICE_DOES_NOT_EXIST=>Ok("controller_absent"),_=>Err("Service state cannot be verified for offline recovery".into())};}
 let mut needed=0;unsafe{QueryServiceConfigW(service.0,std::ptr::null_mut(),0,&mut needed);}
 require(needed>0&&needed<64*1024,"Service configuration size invalid")?;
 let mut buffer=vec![0usize;(needed as usize).div_ceil(std::mem::size_of::<usize>())];let configuration=buffer.as_mut_ptr().cast::<QUERY_SERVICE_CONFIGW>();
 require(unsafe{QueryServiceConfigW(service.0,configuration,needed,&mut needed)}!=0,"Service configuration inspection denied")?;
 let mut status:SERVICE_STATUS=unsafe{std::mem::zeroed()};require(unsafe{QueryServiceStatus(service.0,&mut status)}!=0,"Service status inspection denied")?;
 require(unsafe{(*configuration).dwStartType}==SERVICE_DISABLED&&status.dwCurrentState==SERVICE_STOPPED,"Disable and stop only the JEQQI controller before offline recovery")?;Ok("controller_disabled_stopped")
}
pub fn offline_recovery(path:&Path,incident:&str,qualification:bool,sealed_path:Option<&Path>)->Result<()> {
 let config=read_for_recovery(path)?;
 require(crate::pipe::identity(std::process::id())?==config.recovery.sid&&crate::pipe::elevated(std::process::id())?,"Separate elevated recovery identity required")?;
 require(incident.len()>=16&&incident.len()<=80&&incident.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-'),"Invalid recovery incident ID")?;
 let controller_state=require_disabled_stopped()?;
 let (sealed,_)=match sealed_path{Some(path)=>vault::load_recovery_copy(&config,path)?,None=>vault::load(&config,true)?};
 use std::io::Read;let mut input=zeroize::Zeroizing::new(Vec::new());std::io::stdin().take(129).read_to_end(&mut input).map_err(|_|"Recovery input unavailable")?;
 let secret=crate::secret::Secret::decode(&input)?;sealed.verify_recovered(&config,&secret)?;
 let audit=config.data_root.join(format!("offline-recovery-{incident}.json"));
 let pending=serde_json::json!({"version":1,"incident":incident,"at":now(),"controllerState":controller_state,"operation":match qualification{true=>"qualification_block_stop",false=>"designated_block_stop"},"outcome":"pending","enrollmentSha256":config.fingerprint()?});
 vault::write_new(&audit,&serde_json::to_vec(&pending).map_err(|_|"Recovery audit serialization failed")?)?;
 let targets=match qualification{true=>vec![config.qualification_block.clone().ok_or("No enrolled qualification block")?],false=>config.access_policy.as_ref().map_or_else(||vec![config.block_name.clone()],|p|p.names(&config.block_name))};
 let result=(||->Result<i32>{for (index,target) in targets.iter().enumerate(){
  vault::write_new(&config.data_root.join(format!("offline-recovery-{incident}-{index}-pending.json")),&serde_json::to_vec(&serde_json::json!({"target":target,"at":now(),"outcome":"pending"})).map_err(|_|"Recovery serialization failed")?)?;
  let result=native::offline_stop_named(&config,&secret,target,qualification);
  vault::write_new(&config.data_root.join(format!("offline-recovery-{incident}-{index}-receipt.json")),&serde_json::to_vec(&serde_json::json!({"target":target,"at":now(),"outcome":match result{Ok(0)=>"process_exit_zero_external_state_unverified",_=>"failed_or_unknown"}})).map_err(|_|"Recovery serialization failed")?)?;
  require(result==Ok(0),"A managed recovery outcome is unknown; inspect targets before further action")?;
 }Ok(0)})();
 let outcome=match result{Ok(0)=>"process_exit_zero_external_state_unverified",Ok(_)=>"process_rejected",Err(_)=>"outcome_unknown_or_not_dispatched"};
 let receipt=serde_json::json!({"version":1,"incident":incident,"at":now(),"outcome":outcome});
 vault::write_new(&config.data_root.join(format!("offline-recovery-{incident}-receipt.json")),&serde_json::to_vec(&receipt).map_err(|_|"Recovery receipt serialization failed")?)?;
 require(result==Ok(0),"Recovery did not return a successful process receipt; inspect the designated block before any further action")
}
pub fn verify_evidence(config:&Enrollment,approval:&crate::enrollment::Approval)->Result<()> {
 let path=config.install_root.join("qualification-evidence.json");native::verify_acl(&path,&["S-1-5-18","S-1-5-32-544",config.recovery.sid.as_str()],&[config.service_sid.as_str()])?;
 let bytes=bounded_read(&path,64*1024)?;
 require(crate::enrollment::hash(&bytes)==approval.evidence_sha256,"Qualification evidence hash mismatch")?;
 match &config.access_policy{None=>Ok(()),Some(policy)=>{
  let value:serde_json::Value=serde_json::from_slice(&bytes).map_err(|_|"Invalid selective-access evidence")?;
  require(policy.disjoint_reviewed&&["selectiveTargetsQualified","allTargetRecoveryQualified","trustedPublisherQualified","breakAuthorizationQualified"].iter().all(|key|value.get(key).and_then(|v|v.as_bool())==Some(true)),"Selective activation requires target isolation, independent recovery and publisher authorization evidence")
 }}
}
