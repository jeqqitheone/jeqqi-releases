use jeqqi_work_protection::{Adapter,Controller,Journal,Receipt,Result};
use std::{path::PathBuf,time::{SystemTime,UNIX_EPOCH}};
struct Mock;
impl Adapter for Mock { fn execute(&mut self,_:&str,_:bool)->Receipt {Receipt::Applied} }
fn now()->u64 {SystemTime::now().duration_since(UNIX_EPOCH).expect("System clock predates Unix epoch").as_millis() as u64}
fn main() {
    let result=run();
    if let Err(error)=result {eprintln!("{error}");std::process::exit(1);}
}
fn run()->Result<()> {
    let args:Vec<String>=std::env::args().collect();
    if args.len()==1 {println!("J.E.Q.Q.I. Work Protection controller. Explicit mock or SCM service invocation is required. Installation, provisioning and activation are separate owner operations. See docs/cold-turkey-backend-activation.md.");return Ok(());}
    #[cfg(windows)] {
        use jeqqi_work_protection::pipe::{Pin,Server};
        if args.len()==3&&args[1]=="--validate-enrollment" {
            let config=jeqqi_work_protection::enrollment::Enrollment::read(std::path::Path::new(&args[2]))?;
            use base64::Engine;
            let public=base64::engine::general_purpose::STANDARD.decode(&config.recovery_public_key).map_err(|_|"Invalid public recovery encoding")?;
            let _public_probe=jeqqi_work_protection::vault::encrypt(&public,b"JEQQI_PUBLIC_RECOVERY_KEY_CHECK")?;
            println!("{}",config.fingerprint()?);return Ok(());
        }
        if args.len()==3&&args[1]=="--service" {return jeqqi_work_protection::service::launch(PathBuf::from(&args[2]));}
        if ![4,5,6].contains(&args.len())||args[1]!="--mock-pipe" {return Err("Expected --mock-pipe <new disposable directory> <allowed Dev executable> [protected block name] [synthetic access policy JSON]".into());}
        let root=PathBuf::from(&args[2]);
        if !root.is_absolute()||!root.to_string_lossy().contains("jeqqi-synthetic-controller") {return Err("A disposable jeqqi-synthetic-controller directory is required".into());}
        let client=Pin::for_file(&PathBuf::from(&args[3]))?;
        let own=std::env::current_exe().map_err(|_|"Controller executable unavailable")?;
        let mut server=Server::create(jeqqi_work_protection::MOCK_PIPE,client,Pin::for_file(&own.with_file_name("jeqqi-work-protection-recovery.exe"))?)?;
        if !root.exists(){std::fs::create_dir_all(&root).map_err(|_|"Disposable controller directory creation failed")?;}
        let marker=root.join("synthetic-only.marker");
        if root.read_dir().map_err(|_|"Disposable controller directory unavailable")?.next().is_some()&&!marker.is_file(){return Err("Existing directory is not a synthetic controller profile".into());}
        std::fs::write(marker,b"mock-only-v1").map_err(|_|"Synthetic marker write failed")?;
        let block=args.get(4).cloned().unwrap_or("J.E.Q.Q.I. Work Restrictions".into());
        let mut controller=Controller::open(Journal::new(root.join("controller.json"))?,block,Mock)?;
        let mut group=match args.get(5){None=>None,Some(path)=>{
            let policy:jeqqi_work_protection::access::Policy=serde_json::from_slice(&jeqqi_work_protection::enrollment::bounded_read(std::path::Path::new(path),16*1024)?).map_err(|_|"Invalid synthetic access policy")?;
            let drivers=policy.names(&controller.state.block_name).iter().skip(1).map(|_|Mock).collect();
            Some(jeqqi_work_protection::group::Group::open(policy,&controller.state.block_name,&root,drivers)?)
        }};
        println!("Mock controller ready; no Cold Turkey commands can execute.");
        loop {
            match group.as_mut(){None=>{controller.tick(now())?;server.poll(&mut controller,now())?;},Some(group)=>{
                group.tick(&mut controller,now())?;
                server.poll_with(|message,client,recovery|{
                    use jeqqi_work_protection::{pipe::{Message,Response},Status};
                    match message{Message::Status{}=>{},Message::Plan{plan}=>group.approve(plan,client,&mut controller,now())?,Message::Access{frame}=>{if !client{return Err("Access observation caller denied".into());}group.observe(frame,&mut controller,now())?;},Message::Recovery{id,complete}=>group.recovery(&mut controller,recovery,&id,complete,now())?,_=>return Err("Operation requires a separately enrolled service".into())};
                    Ok(Response{mock:true,state:Some(Status::from(&controller.state)),access:Some(group.report(&controller)),error:group.ledger.pending.then_some("Managed transaction interrupted; separate owner recovery is required".into())})
                })?;
            }}
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
    }
    #[cfg(not(windows))] Err("The mock named pipe host requires Windows".into())
}
