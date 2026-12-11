#![cfg(windows)]
use jeqqi_work_protection::{*,pipe::*};
use std::{sync::{Arc,atomic::{AtomicBool,Ordering}},time::{Duration,Instant}};
struct Mock;
impl Adapter for Mock{fn execute(&mut self,_:&str,_:bool)->Receipt{Receipt::Applied}}
fn now()->u64{std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() as u64}

#[test]
fn windows_pipe_checks_os_peer_and_pins_protocol_and_state_without_any_cold_turkey_process(){
 let executable=std::env::current_exe().unwrap();let pin=Pin::for_file(&executable).unwrap();
 let name=format!(r"\\.\pipe\JEQQI.WorkProtection.Mock.Qual.{}",std::process::id());
 let mut recovery=Pin::for_file(&executable).unwrap();recovery.hash="not-authorized-recovery-image".into();
 let mut server=Server::create(&name,Pin::for_file(&executable).unwrap(),recovery).unwrap();
 assert!(Server::create(&name,Pin::for_file(&executable).unwrap(),Pin::for_file(&executable).unwrap()).is_err());
 let stop=Arc::new(AtomicBool::new(false));let end=stop.clone();
 let thread=std::thread::spawn(move||{
   let dir=tempfile::tempdir().unwrap();let mut controller=Controller::open(Journal::new(dir.path().join("controller.json")).unwrap(),"J.E.Q.Q.I. Work Restrictions".into(),Mock).unwrap();
   let started=Instant::now();while !end.load(Ordering::SeqCst)&&started.elapsed()<Duration::from_secs(20){server.poll(&mut controller,now()).unwrap();std::thread::sleep(Duration::from_millis(10));}
 });
 let run=(||->Result<()>{
   let initial=exchange(&name,&pin,&Message::Status {})?;assert!(initial.mock);assert_eq!(initial.state.unwrap().sequence,0);
   let t=now();let request=Request {sequence:1,observed_at:t,observation:Observation {session:Some("pipe-session".into()),mode:Mode::Working,boundary:t,ended_at:None,salah:false}};
   let work=exchange(&name,&pin,&Message::Observe {request:request.clone()})?;assert_eq!(work.state.unwrap().applied,Some(true));
   let dupe=exchange(&name,&pin,&Message::Observe {request})?;assert_eq!(dupe.state.unwrap().audit_count,2);
   let denied=exchange(&name,&pin,&Message::Recovery{id:"synthetic-recovery-qualification".into(),complete:false})?;assert!(denied.error.is_some());
   let mut wrong=Pin::for_file(&executable)?;wrong.hash="incorrect-server-image".into();assert!(exchange(&name,&wrong,&Message::Status {}).is_err());
   Ok(())
 })();
 stop.store(true,Ordering::SeqCst);thread.join().unwrap();run.unwrap();
}

#[test] fn process_pin_rejects_a_different_image_and_hash(){
 let exe=std::env::current_exe().unwrap();let mut pin=Pin::for_file(&exe).unwrap();pin.verify(std::process::id()).unwrap();
 pin.hash="wrong".into();assert!(pin.verify(std::process::id()).is_err());
 let file=tempfile::NamedTempFile::new().unwrap();let pin=Pin::for_file(file.path()).unwrap();assert!(pin.verify(std::process::id()).is_err());
}
