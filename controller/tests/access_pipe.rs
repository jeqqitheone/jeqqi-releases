//! Synthetic cross-process selective IPC; hidden fixture children never invoke Cold Turkey or SCM.
#[cfg(windows)]
fn main(){
 use jeqqi_work_protection::{*,access::*,group::Group,pipe::*};
 use std::{path::PathBuf,process::{Command,Stdio},os::windows::process::CommandExt,sync::{Arc,atomic::{AtomicBool,Ordering}},time::{Duration,Instant,SystemTime,UNIX_EPOCH}};
 let now=||SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as u64;
 let args:Vec<String>=std::env::args().collect();
 if args.get(1).map(String::as_str)==Some("--synthetic-access-client"){
  let pin=Pin::for_file(&PathBuf::from(&args[3])).unwrap();let at=now();let plan=Plan::new(vec![Window{id:"2026-11-06:lunch".into(),kind:Kind::Lunch,start:at,end:at+60_000,youtube:true}]);let revision=plan.revision.clone();
  let response=exchange(&args[2],&pin,&Message::Plan{plan}).unwrap();
  if args[4]=="denied"{assert_eq!(response.error.as_deref(),Some("Unauthorized controller caller"));return;}
  assert!(response.error.is_none());
  for (i,mode) in [Mode::Working,Mode::TrackingPaused].into_iter().enumerate(){let at=now();let request=Request{sequence:i as u64+1,observed_at:at,observation:Observation{session:Some("synthetic-access-session".into()),mode,boundary:at,ended_at:None,salah:false}};let response=exchange(&args[2],&pin,&Message::Access{frame:Frame{request,revision:revision.clone(),active:(i==1).then_some("2026-11-06:lunch".into())}}).unwrap();assert!(response.error.is_none());assert!(response.mock);let targets=response.access.unwrap().targets;assert_eq!(targets.iter().map(|s|s.applied).collect::<Vec<_>>(),match i{0=>vec![Some(true);3],_=>vec![Some(true),Some(false),Some(true)]});}
  return;
 }
 struct Mock;impl Adapter for Mock{fn execute(&mut self,b:&str,_:bool)->Receipt{assert!(b.starts_with("Synthetic "));Receipt::Applied}}
 let exe=std::env::current_exe().unwrap();let name=format!(r"\\.\pipe\JEQQI.WorkProtection.Mock.Selective.{}",std::process::id());let client=Pin::for_file(&exe).unwrap();let mut recovery=Pin::for_file(&exe).unwrap();recovery.hash="denied-recovery-pin".into();let mut server=Server::create(&name,client,recovery).unwrap();let stop=Arc::new(AtomicBool::new(false));let end=stop.clone();
 let thread=std::thread::spawn(move||{let root=tempfile::tempdir().unwrap();let mut c=Controller::open(Journal::new(root.path().join("general.json")).unwrap(),"Synthetic general".into(),Mock).unwrap();let p=Policy{version:1,youtube_block:"Synthetic YouTube".into(),recreation_block:Some("Synthetic games".into()),meals:true,free_youtube:false,free_recreation:false,free_general:false,off_duty:[true;3],allow_break:true,meal_minutes:60,free_minutes:120,meal_daily_minutes:120,free_daily_minutes:180,disjoint_reviewed:true};let mut group=Group::open(p,"Synthetic general",root.path(),vec![Mock,Mock]).unwrap();let started=Instant::now();while !end.load(Ordering::SeqCst)&&started.elapsed()<Duration::from_secs(20){let at=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as u64;group.tick(&mut c,at).unwrap();server.poll_with(|message,client,recovery|{match message{Message::Status{}=>{},Message::Plan{plan}=>group.approve(plan,client,&mut c,at)?,Message::Access{frame}=>{assert!(client);group.observe(frame,&mut c,at)?;},Message::Recovery{id,complete}=>group.recovery(&mut c,recovery,&id,complete,at)?,_=>return Err("Unavailable selective fixture operation".into())};Ok(Response{mock:true,state:Some(Status::from(&c.state)),access:Some(group.report(&c)),error:None})}).unwrap();std::thread::sleep(Duration::from_millis(5));}assert_eq!(c.state.sequence,2);assert_eq!(group.ledger.grants.len(),1);});
 let run=|path:&std::path::Path,expected:&str|{let result=Command::new(path).args(["--synthetic-access-client",&name,exe.to_str().unwrap(),expected]).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped()).creation_flags(0x08000000).output().unwrap();assert!(result.status.success(),"Hidden synthetic client failed: {}",String::from_utf8_lossy(&result.stderr));};
 let root=tempfile::tempdir().unwrap();let denied=root.path().join("unauthorized-selective-client.exe");std::fs::copy(&exe,&denied).unwrap();run(&denied,"denied");run(&exe,"allowed");stop.store(true,Ordering::SeqCst);thread.join().unwrap();println!("Selective cross-process qualification passed: pinned schedule publisher accepted, alternate executable denied, meal releases only YouTube.");
}
#[cfg(not(windows))]
fn main(){println!("Windows selective pipe qualification unavailable on this platform.");}
