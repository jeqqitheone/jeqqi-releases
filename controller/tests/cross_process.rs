//! A real cross-process Windows pipe qualification; both clients contain synthetic data only.
#[cfg(windows)]
fn main(){
 use jeqqi_work_protection::{*,pipe::*};
 use std::{path::PathBuf,process::{Command,Stdio},os::windows::process::CommandExt,sync::{Arc,atomic::{AtomicBool,Ordering}},time::{Duration,Instant,SystemTime,UNIX_EPOCH}};
 let args:Vec<String>=std::env::args().collect();
 if args.get(1).map(String::as_str)==Some("--synthetic-client") {
   let server=Pin::for_file(&PathBuf::from(&args[3])).unwrap();
   let at=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as u64;
   let response=exchange(&args[2],&server,&Message::Observe{request:Request{sequence:1,observed_at:at,observation:Observation{session:Some("cross-process-synthetic".into()),mode:Mode::Working,boundary:at,ended_at:None,salah:false}}}).unwrap();
   match args[4].as_str(){"allowed"=>{assert!(response.error.is_none());assert_eq!(response.state.unwrap().applied,Some(true));},"denied"=>{assert_eq!(response.error.as_deref(),Some("Unauthorized controller caller"));assert!(response.state.is_none());},_=>panic!("Invalid synthetic caller expectation")};
   return;
 }
 struct Mock;impl Adapter for Mock{fn execute(&mut self,_:&str,_:bool)->Receipt{Receipt::Applied}}
 let exe=std::env::current_exe().unwrap();let name=format!(r"\\.\pipe\JEQQI.WorkProtection.Mock.CrossProcess.{}",std::process::id());
 let client=Pin::for_file(&exe).unwrap();let mut recovery=Pin::for_file(&exe).unwrap();recovery.hash="unauthorized-recovery-pin".into();
 let mut server=Server::create(&name,client,recovery).unwrap();let stop=Arc::new(AtomicBool::new(false));let end=stop.clone();
 let thread=std::thread::spawn(move||{
   let root=tempfile::tempdir().unwrap();let mut controller=Controller::open(Journal::new(root.path().join("controller.json")).unwrap(),"Synthetic designated block".into(),Mock).unwrap();let started=Instant::now();
   while !end.load(Ordering::SeqCst)&&started.elapsed()<Duration::from_secs(20){let now=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as u64;server.poll(&mut controller,now).unwrap();std::thread::sleep(Duration::from_millis(10));}
   assert_eq!(controller.state.sequence,1);assert_eq!(controller.state.audit.len(),2);
 });
 let run=|path:&std::path::Path,expectation:&str|{
   let output=Command::new(path).args(["--synthetic-client",&name,exe.to_str().unwrap(),expectation]).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped()).creation_flags(0x08000000).output().unwrap();
   assert!(output.status.success(),"Synthetic {expectation} client failed: {}",String::from_utf8_lossy(&output.stderr));
 };
 let result=std::panic::catch_unwind(||{
   run(&exe,"allowed");
   let root=tempfile::tempdir().unwrap();let other=root.path().join("unapproved-synthetic-client.exe");std::fs::copy(&exe,&other).unwrap();run(&other,"denied");
 });
 stop.store(true,Ordering::SeqCst);thread.join().unwrap();result.unwrap();
 println!("Cross-process Windows qualification passed: enrolled image accepted; a different executable path denied without state changes. Elevated token: {}.",elevated(std::process::id()).unwrap());
}
#[cfg(not(windows))] fn main(){panic!("This qualification requires Windows; it must not be reported as passed on another platform");}
