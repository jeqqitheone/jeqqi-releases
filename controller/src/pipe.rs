//! Local-only, bounded, role-authenticated transport for mock and protected service endpoints.
use crate::{file_hash, require, Adapter, Controller, Request, Result, Status};
use serde::{Deserialize,Serialize};
use std::{fs::File,io::{Read,Write},os::windows::io::{AsRawHandle,FromRawHandle},path::{Path,PathBuf},time::{Duration,Instant}};
use windows_sys::Win32::{Foundation::*,Security::{*,Authorization::*},Storage::FileSystem::*,System::{Pipes::*,Threading::*}};

const MAX_FRAME:usize=16_384;
#[derive(Serialize,Deserialize)]
#[serde(tag="operation",rename_all="snake_case",deny_unknown_fields)]
pub enum Message { Status {}, Plan { plan:crate::access::Plan }, Access { frame:crate::access::Frame }, Observe { request:Request }, Recovery { id:String, complete:bool }, Provision {}, Activate {}, Probe {id:String,blocked:bool}, TargetProbe {id:String,index:usize,blocked:bool} }
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Response { #[serde(default,skip_serializing_if="Option::is_none")] pub access:Option<crate::group::Report>, pub mock:bool, pub state:Option<Status>, pub error:Option<String> }
pub enum Session {Exact(u32),Interactive}
pub struct Pin { pub path:PathBuf, pub hash:String, pub sid:String, pub session:Session }
struct Handle(HANDLE);
impl Drop for Handle { fn drop(&mut self) { unsafe {CloseHandle(self.0);} } }
fn wide(s:&str)->Vec<u16>{s.encode_utf16().chain(Some(0)).collect()}

fn token(pid:u32)->Result<Handle> {
    let process=Handle(unsafe{OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION,0,pid)});
    require(!process.0.is_null(),"Peer process inspection denied")?;
    let mut handle=std::ptr::null_mut();
    require(unsafe{OpenProcessToken(process.0,TOKEN_QUERY,&mut handle)}!=0,"Peer token inspection denied")?;
    Ok(Handle(handle))
}
fn sid(pid:u32)->Result<String> {
    let token=token(pid)?; let mut length=0;
    unsafe{GetTokenInformation(token.0,TokenUser,std::ptr::null_mut(),0,&mut length);}
    require(length>0&&length<=65_536,"Invalid peer token size")?;
    let mut buffer=vec![0usize;(length as usize).div_ceil(std::mem::size_of::<usize>())];
    require(unsafe{GetTokenInformation(token.0,TokenUser,buffer.as_mut_ptr().cast(),length,&mut length)}!=0,"Peer token inspection denied")?;
    let user=unsafe{&*(buffer.as_ptr() as *const TOKEN_USER)};
    let mut text=std::ptr::null_mut();
    require(unsafe{ConvertSidToStringSidW(user.User.Sid,&mut text)}!=0,"Peer SID conversion failed")?;
    let mut count=0; unsafe{while *text.add(count)!=0 {count+=1;}}
    let value=String::from_utf16(unsafe{std::slice::from_raw_parts(text,count)}).map_err(|_|"Invalid peer SID")?;
    unsafe{LocalFree(text.cast());} Ok(value)
}
fn image(pid:u32)->Result<PathBuf> {
    let handle=Handle(unsafe{OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION,0,pid)});
    require(!handle.0.is_null(),"Peer process inspection denied")?;
    let mut text=vec![0u16;32_768];let mut length=text.len() as u32;
    require(unsafe{QueryFullProcessImageNameW(handle.0,0,text.as_mut_ptr(),&mut length)}!=0,"Peer executable inspection denied")?;
    Ok(PathBuf::from(String::from_utf16(&text[..length as usize]).map_err(|_|"Invalid peer executable path")?))
}
fn session(pid:u32)->Result<u32>{let token=token(pid)?;let mut value=0u32;let mut length=0;require(unsafe{GetTokenInformation(token.0,TokenSessionId,(&mut value as *mut u32).cast(),4,&mut length)}!=0,"Peer session inspection denied")?;Ok(value)}
pub fn identity(pid:u32)->Result<String>{sid(pid)}
pub fn process_session(pid:u32)->Result<u32>{session(pid)}
pub fn elevated(pid:u32)->Result<bool> {
    let token=token(pid)?;let mut elevation:TOKEN_ELEVATION=unsafe{std::mem::zeroed()};let mut length=0;
    require(unsafe{GetTokenInformation(token.0,TokenElevation,(&mut elevation as *mut TOKEN_ELEVATION).cast(),std::mem::size_of::<TOKEN_ELEVATION>() as u32,&mut length)}!=0,"Recovery token inspection denied")?;
    Ok(elevation.TokenIsElevated!=0)
}
impl Pin {
    pub fn for_file(path:&Path)->Result<Self> {
        require(path.is_absolute(),"Peer executable pin must be absolute")?;
        let pid=std::process::id();
        Ok(Self { path:std::fs::canonicalize(path).map_err(|_|"Peer executable unavailable")?,hash:file_hash(path)?,sid:sid(pid)?,session:Session::Exact(session(pid)?) })
    }
    pub fn enrolled(image:&crate::enrollment::Image,sid:&str,service:bool)->Result<Self>{
        image.validate()?;require(crate::enrollment::sid(sid),"Invalid enrolled peer SID")?;
        Ok(Self{path:std::fs::canonicalize(&image.path).map_err(|_|"Enrolled executable unavailable")?,hash:image.sha256.clone(),sid:sid.into(),session:match service{true=>Session::Exact(0),false=>Session::Interactive}})
    }
    pub fn verify(&self,pid:u32)->Result<()> {
        let path=image(pid)?;
        require(sid(pid)?==self.sid && match self.session{Session::Exact(expected)=>session(pid)?==expected,Session::Interactive=>session(pid)?>0},"Peer account or session denied")?;
        require(std::fs::canonicalize(&path).map_err(|_|"Peer executable unavailable")?==self.path && file_hash(&path)?==self.hash,"Peer executable pin mismatch")
    }
}

pub struct Server { file:File, client:Pin, recovery:Pin, mock:bool }
impl Server {
    pub fn create(name:&str,client:Pin,recovery:Pin)->Result<Self> {
        require(name.starts_with(r"\\.\pipe\JEQQI.WorkProtection.Mock."),"Only the mock pipe namespace is available")?;
        Self::open(name,client,recovery,true)
    }
    pub fn create_service(client:Pin,recovery:Pin)->Result<Self>{Self::open(crate::enrollment::SERVICE_PIPE,client,recovery,false)}
    fn open(name:&str,client:Pin,recovery:Pin,mock:bool)->Result<Self>{
        let sddl=wide(&format!("D:P(A;;GA;;;SY)(A;;GA;;;{})(A;;GRGW;;;{})(A;;GRGW;;;{})",sid(std::process::id())?,client.sid,recovery.sid));
        let mut descriptor=std::ptr::null_mut();
        require(unsafe{ConvertStringSecurityDescriptorToSecurityDescriptorW(sddl.as_ptr(),1,&mut descriptor,std::ptr::null_mut())}!=0,"Pipe ACL creation failed")?;
        let attributes=SECURITY_ATTRIBUTES {nLength:std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,lpSecurityDescriptor:descriptor,bInheritHandle:0};
        let handle=unsafe{CreateNamedPipeW(wide(name).as_ptr(),PIPE_ACCESS_DUPLEX|FILE_FLAG_FIRST_PIPE_INSTANCE,
            PIPE_TYPE_BYTE|PIPE_READMODE_BYTE|PIPE_NOWAIT|PIPE_REJECT_REMOTE_CLIENTS,1,MAX_FRAME as u32,MAX_FRAME as u32,2000,&attributes)};
        unsafe{LocalFree(descriptor);}
        require(handle!=INVALID_HANDLE_VALUE,"Controller pipe already running or creation denied")?;
        Ok(Self {file:unsafe{File::from_raw_handle(handle)},client,recovery,mock})
    }
    pub fn poll<A:Adapter>(&mut self,controller:&mut Controller<A>,now:u64)->Result<bool> {
        self.poll_with(|message,client,recovery|{
            match message {
                Message::Status {}=>{},
                Message::Observe{request}=>{require(client,"Observation caller denied")?;controller.observe(request,now)?;},
                Message::Recovery{id,complete}=>controller.recovery(recovery,&id,complete,now)?,
                Message::Plan{..}|Message::Access{..}|Message::Provision {}|Message::Activate {}|Message::Probe{..}|Message::TargetProbe{..}=>return Err("Privileged service operations are unavailable on the mock endpoint".into()),
            }
            Ok(Response{access:None,mock:controller.adapter.is_mock(),state:Some(Status::from(&controller.state)),error:None})
        })
    }
    pub fn poll_with(&mut self,mut dispatch:impl FnMut(Message,bool,bool)->Result<Response>)->Result<bool>{
        let handle=self.file.as_raw_handle();
        let connected=unsafe{ConnectNamedPipe(handle,std::ptr::null_mut())}!=0;
        let error=unsafe{GetLastError()};
        if !connected && error!=ERROR_PIPE_CONNECTED {return Ok(false);}
        let mut pid=0;
        let result=(||->Result<Response>{
            require(unsafe{GetNamedPipeClientProcessId(handle,&mut pid)}!=0,"Pipe peer identification failed")?;
            let client=self.client.verify(pid).is_ok();let recovery=self.recovery.verify(pid).is_ok()&&elevated(pid)?;
            require(client||recovery,"Unauthorized controller caller")?;
            let started=Instant::now();let mut bytes=Vec::new();let mut chunk=[0u8;1024];
            loop {
                match self.file.read(&mut chunk) {
                    Ok(0)=>{},
                    Ok(n)=>{bytes.extend_from_slice(&chunk[..n]);require(bytes.len()<=MAX_FRAME,"Controller request too large")?;if bytes.last()==Some(&b'\n'){break;}},
                    Err(e) if e.raw_os_error()==Some(ERROR_NO_DATA as i32)=>{},
                    Err(_)=>return Err("Controller request read failed".into()),
                }
                require(started.elapsed()<Duration::from_secs(2),"Controller request timed out")?;
                std::thread::sleep(Duration::from_millis(10));
            }
            let message:Message=serde_json::from_slice(&bytes).map_err(|_|"Invalid controller protocol")?;
            dispatch(message,client,recovery)
        })();
        // Caller-controlled strings, credentials, command arguments and CLI output never enter diagnostics.
        let response=match result {Ok(value)=>value,Err(error)=>Response{access:None,mock:self.mock,state:None,error:Some(error)}};
        let mut bytes=serde_json::to_vec(&response).map_err(|_|"Controller response serialization failed")?;bytes.push(b'\n');
        let sent=self.file.write_all(&bytes);
        // Wait for a bounded acknowledgement rather than discarding buffered bytes or using an unbounded flush.
        let delivered=Instant::now();let mut ack=[0u8;1];
        while sent.is_ok() && delivered.elapsed()<Duration::from_millis(500) {
            match self.file.read(&mut ack) {Ok(1)=>break,Ok(0)=>{},Err(e) if e.raw_os_error()==Some(ERROR_NO_DATA as i32)=>{},_=>break}
            std::thread::sleep(Duration::from_millis(5));
        }
        unsafe{DisconnectNamedPipe(handle);}
        Ok(true)
    }
}

pub fn exchange(name:&str,server:&Pin,message:&Message)->Result<Response> {
    require(name.starts_with(r"\\.\pipe\JEQQI.WorkProtection.Mock.")||name==crate::enrollment::SERVICE_PIPE,"Unapproved controller pipe namespace")?;
    require(unsafe{WaitNamedPipeW(wide(name).as_ptr(),2000)}!=0,"Controller disconnected or busy")?;
    let mut file=std::fs::OpenOptions::new().read(true).write(true).open(name).map_err(|_|"Controller disconnected")?;
    let mut pid=0;
    require(unsafe{GetNamedPipeServerProcessId(file.as_raw_handle(),&mut pid)}!=0,"Controller identification failed")?;
    server.verify(pid)?;
    let mut bytes=serde_json::to_vec(message).map_err(|_|"Controller request serialization failed")?;bytes.push(b'\n');
    require(bytes.len()<=MAX_FRAME,"Controller request too large")?;
    file.write_all(&bytes).map_err(|_|"Controller request write failed")?;
    let mut response=Vec::new();let started=Instant::now();
    loop {
        let mut available=0;
        require(unsafe{PeekNamedPipe(file.as_raw_handle(),std::ptr::null_mut(),0,std::ptr::null_mut(),&mut available,std::ptr::null_mut())}!=0,&format!("Controller response unavailable (Windows error {})",unsafe{GetLastError()}))?;
        if available>0 {
            let mut part=vec![0u8;(available as usize).min(1024)];let n=file.read(&mut part).map_err(|_|"Controller response read failed")?;
            require(n>0,"Controller response was interrupted")?;response.extend_from_slice(&part[..n]);
            require(response.len()<=MAX_JOURNAL_FRAME,"Controller response too large")?;
            if response.last()==Some(&b'\n'){break;}
        }
        require(started.elapsed()<Duration::from_secs(3),"Controller response timed out")?;
        std::thread::sleep(Duration::from_millis(10));
    }
    let response=serde_json::from_slice(&response).map_err(|_|"Invalid controller response")?;
    file.write_all(&[1]).map_err(|_|"Controller response acknowledgement failed")?;
    Ok(response)
}
const MAX_JOURNAL_FRAME:usize=crate::MAX_JOURNAL+1024;
