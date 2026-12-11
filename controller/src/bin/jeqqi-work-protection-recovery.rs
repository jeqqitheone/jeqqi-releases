//! Deliberate, administrator-only recovery client for the mock transport. No password retrieval exists.
fn main(){if let Err(error)=run(){eprintln!("{error}");std::process::exit(1);}}
fn run()->Result<(),String>{
    let args:Vec<String>=std::env::args().collect();
    if args.len()==1 {println!("Work Protection recovery requires an explicit mock, enrolled service or independent offline operation. Online completion has a 15-minute delay. Live operations require the separate recovery administrator and prior native qualification. See the owner activation guide; no operation runs by default.");return Ok(());}
    #[cfg(windows)] {
        use jeqqi_work_protection::{pipe::*,MOCK_PIPE};
        if args.len()==3&&args[1]=="--fingerprint" {
            let config=jeqqi_work_protection::service::read_for_recovery(std::path::Path::new(&args[2]))?;
            if !elevated(std::process::id())?||identity(std::process::id())?!=config.recovery.sid{return Err("Separate elevated recovery identity required".into());}
            println!("{}",config.fingerprint()?);return Ok(());
        }
        if args.len()==3&&args[1]=="--assert-disabled" {
            let config=jeqqi_work_protection::service::read_protected(std::path::Path::new(&args[2]))?;
            if !elevated(std::process::id())?||identity(std::process::id())?!=config.recovery.sid{return Err("Separate elevated recovery identity required".into());}
            jeqqi_work_protection::service::require_disabled_stopped()?;println!("Controller is disabled and stopped.");return Ok(());
        }
        if args.len()==4&&["--offline-stop","--offline-probe-stop"].contains(&args[1].as_str()) {return jeqqi_work_protection::service::offline_recovery(std::path::Path::new(&args[2]),&args[3],args[1]=="--offline-probe-stop",None);}
        if args.len()==5&&["--offline-kit-stop","--offline-kit-probe-stop"].contains(&args[1].as_str()){return jeqqi_work_protection::service::offline_recovery(std::path::Path::new(&args[2]),&args[3],args[1]=="--offline-kit-probe-stop",Some(std::path::Path::new(&args[4])));}
        if args.len()>=4&&args[1]=="--service" {
            let config=jeqqi_work_protection::service::read_protected(std::path::Path::new(&args[2]))?;
            if !elevated(std::process::id())?||identity(std::process::id())?!=config.recovery.sid {return Err("Separate elevated recovery identity required".into());}
            let message=match(args[3].as_str(),args.len()){
                ("--status",4)=>Message::Status{},("--provision",4)=>Message::Provision{},("--activate",4)=>Message::Activate{},
                ("--request",5)=>Message::Recovery{id:args[4].clone(),complete:false},("--complete",5)=>Message::Recovery{id:args[4].clone(),complete:true},
                ("--managed-probe-start",6)=>Message::TargetProbe{id:args[5].clone(),index:args[4].parse().map_err(|_|"Invalid managed target index")?,blocked:true},("--managed-probe-stop",6)=>Message::TargetProbe{id:args[5].clone(),index:args[4].parse().map_err(|_|"Invalid managed target index")?,blocked:false},
                ("--probe-start",5)=>Message::Probe{id:args[4].clone(),blocked:true},("--probe-stop",5)=>Message::Probe{id:args[4].clone(),blocked:false},
                _=>return Err("Invalid service recovery operation".into()),
            };
            let response=exchange(jeqqi_work_protection::enrollment::SERVICE_PIPE,&Pin::enrolled(&config.controller,&config.service_sid,true)?,&message)?;
            return match response.error {Some(error)=>Err(error),None=>{println!("Service operation recorded. External Cold Turkey state remains unverified.");Ok(())}};
        }
        if args.len()!=3||!["--request","--complete"].contains(&args[1].as_str()){return Err("Expected --request or --complete and one incident ID".into());}
        if !elevated(std::process::id())? {return Err("Separate administrator recovery authorization required".into());}
        let server=std::env::current_exe().map_err(|_|"Recovery executable unavailable")?.with_file_name("jeqqi-work-protection.exe");
        let response=exchange(MOCK_PIPE,&Pin::for_file(&server)?,&Message::Recovery {id:args[2].clone(),complete:args[1]=="--complete"})?;
        match response.error {Some(error)=>Err(error),None=>{println!("Mock recovery action recorded. No real Cold Turkey command was sent.");Ok(())}}
    }
    #[cfg(not(windows))] Err("Windows recovery client required".into())
}
