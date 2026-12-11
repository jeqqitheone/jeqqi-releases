//! The Dev desktop bridge uses mock IPC or an administrator-enrolled service. No password enters this process.
use jeqqi_work_protection::{Observation,Request,Status};
use serde::{Serialize,Deserialize};
use jeqqi_work_protection::{access::{Plan,Frame},group::Report};
#[derive(Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Proposal {plan:Plan,active:Option<String>}
use std::sync::{Arc,Mutex,OnceLock};
#[derive(Clone)]
struct Intent {observation:Observation,block:String,access:Option<Proposal>,seen:std::time::Instant,wall:std::time::SystemTime}
type Enrollment=Arc<Mutex<Option<Intent>>>;
static ENROLLMENT:OnceLock<Enrollment>=OnceLock::new();
fn renderer_live(age:std::time::Duration,wall:Option<std::time::Duration>)->bool {
    age<std::time::Duration::from_secs(15)&&wall.is_some_and(|age|age<std::time::Duration::from_secs(15))
}

fn enrollment()->&'static Enrollment {
    ENROLLMENT.get_or_init(||{
        let state:Enrollment=Arc::new(Mutex::new(None));let runtime=state.clone();
        // This thread is native and cannot be throttled with a minimized WebView. It never starts a controller.
        std::thread::spawn(move||loop {
            std::thread::sleep(std::time::Duration::from_secs(10));
            let current=runtime.lock().expect("Protection observation lock poisoned").clone();
            if let Some(intent)=current.filter(|intent|renderer_live(intent.seen.elapsed(),intent.wall.elapsed().ok())) {let _receipt=exchange(Some(intent.observation),intent.block,intent.access);}
        });
        state
    })
}

#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub struct Reply { #[serde(skip_serializing_if="Option::is_none")] pub access:Option<Report>,pub available:bool,pub mock:bool,pub state:Option<Status>,pub error:Option<String> }

#[tauri::command]
pub async fn work_protection(app:tauri::AppHandle, observation:Option<Observation>, block_name:String,access:Option<Proposal>) -> Result<Reply,String> {
    // Production cannot enroll, send state, provision credentials or activate enforcement in this batch.
    if app.config().identifier!="com.jeqqi.desktop.dev" {return Ok(Reply{access:None,available:false,mock:true,state:None,error:Some("Owner activation is not available in this build".into())});}
    tauri::async_runtime::spawn_blocking(move|| {
        match observation {
            None=>exchange(None,block_name,None),
            Some(observation)=>{
                let mut current=enrollment().lock().map_err(|_|"Protection observation lock poisoned")?;
                // Retain the latest intent even while the controller is disconnected. Never replay an older Break.
                *current=Some(Intent{observation:observation.clone(),block:block_name.clone(),access:access.clone(),seen:std::time::Instant::now(),wall:std::time::SystemTime::now()});
                drop(current);
                exchange(Some(observation),block_name,access)
            },
        }
    }).await.map_err(|_|"Work Protection bridge failed".to_string())?
}
#[cfg(windows)]
fn exchange(observation:Option<Observation>,block_name:String,access:Option<Proposal>)->Result<Reply,String> {
    use jeqqi_work_protection::pipe::{exchange,Message,Pin};
    static SERIAL:std::sync::Mutex<()>=std::sync::Mutex::new(());
    let _serial=SERIAL.lock().map_err(|_|"Controller bridge serialization failed")?;
    let result=(||{
        let enrollment=jeqqi_work_protection::client::installed()?;
        let (endpoint,pin)=match enrollment.filter(|record|record.use_service){
            Some(record)=>(jeqqi_work_protection::enrollment::SERVICE_PIPE,Pin::enrolled(&record.controller,&record.service_sid,true)?),
            None=>{let executable=std::env::current_exe().map_err(|_|"Dev executable path unavailable")?.with_file_name("jeqqi-work-protection.exe");(jeqqi_work_protection::MOCK_PIPE,Pin::for_file(&executable)?)},
        };
        let response=exchange(endpoint,&pin,&Message::Status {})?;
        if response.state.as_ref().is_some_and(|state|state.block_name!=block_name){return Err("Controller protected block does not match Settings".into());}
        let mut response=match observation {
            None=>response,
            Some(observation)=>{
                let state=response.state.as_ref().ok_or("Controller status unavailable")?;
                let observed_at=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|_|"Invalid system clock")?.as_millis() as u64;
                let mut request=Request{sequence:state.sequence+1,observed_at,observation};
                match response.access.as_ref(){None=>exchange(endpoint,&pin,&Message::Observe{request})?,Some(report)=>{
                    let access=access.ok_or("Selective policy requires an Adaptive Schedule proposal")?;
                    if report.revision.as_deref()!=Some(&access.plan.revision){
                        if request.observation.salah||matches!(request.observation.mode,jeqqi_work_protection::Mode::Working|jeqqi_work_protection::Mode::Paused)||request.observation.mode==jeqqi_work_protection::Mode::TrackingPaused&&access.active.is_none(){
                            let restricted=exchange(endpoint,&pin,&Message::Access{frame:Frame{request:request.clone(),revision:report.revision.clone().unwrap_or_else(||Plan::new(vec![]).revision),active:None}})?;
                            if let Some(error)=restricted.error{return Err(error);}
                            request.sequence=restricted.state.ok_or("Restriction receipt unavailable")?.sequence+1;
                        }
                        let accepted=exchange(endpoint,&pin,&Message::Plan{plan:access.plan.clone()})?;if let Some(error)=accepted.error{return Err(error);}
                    }
                    exchange(endpoint,&pin,&Message::Access{frame:Frame{request,revision:access.plan.revision,active:access.active}})?
                }}
            },
        };
        Ok::<_,String>(Reply{access:response.access.take(),available:response.error.is_none(),mock:response.mock,state:response.state.take(),error:response.error.take()})
    })();
    match result {Ok(reply)=>Ok(reply),Err(error)=>Ok(Reply{access:None,available:false,mock:true,state:None,error:Some(error)})}
}
#[cfg(not(windows))]
fn exchange(_:Option<Observation>,_:String,_:Option<Proposal>)->Result<Reply,String>{Ok(Reply{access:None,available:false,mock:true,state:None,error:Some("Windows mock controller required".into())})}

#[cfg(test)]mod quals {
    use super::*;
    use std::time::Duration;
    #[test]fn renderer_liveness_expires_at_fifteen_seconds(){assert!(renderer_live(Duration::from_secs(10),Some(Duration::from_secs(10))));assert!(!renderer_live(Duration::from_secs(15),Some(Duration::from_secs(10))));assert!(!renderer_live(Duration::from_secs(10),Some(Duration::from_secs(15))));}
    #[test]fn sleep_and_wall_clock_rollback_cannot_renew_cached_break_intent(){assert!(!renderer_live(Duration::from_secs(1),Some(Duration::from_secs(3600))));assert!(!renderer_live(Duration::from_secs(1),None));}
}
