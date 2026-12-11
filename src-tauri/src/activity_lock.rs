use serde::Serialize;
use std::sync::Mutex;
use std::time::Instant;
use tauri::{Manager, WebviewWindow};

const AUTHORIZED: bool = false;
const MAX_MILLIS: i64 = 30 * 60 * 1000;
#[derive(Default)]
pub struct ActivityGuard(pub Mutex<Option<Lease>>);
pub struct Lease { key: String, deadline: i64, started: Instant, budget: i64, fullscreen: bool, minimized: bool }
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub struct Status { authorized: bool, fullscreen: bool, remaining_millis: i64 }
fn validate(key: &str, deadline: i64, now: i64) -> Result<(), String> {
    match !key.is_empty() && key.len() <= 300 && deadline >= now && deadline - now <= MAX_MILLIS {
        true => Ok(()), false => Err("ActivityDeadlineInvalid".into())
    }
}
fn remaining(deadline: i64, wall: i64, budget: i64, elapsed: i64) -> i64 { (deadline-wall).min(budget-elapsed).max(0) }
fn authorization(main: bool, enabled: bool, salah: bool) -> Result<(), String> {
    match (main, enabled, salah) { (false,_,_)=>Err("ActivityMainWindowRequired".into()),(_,false,_)=>Err("ActivityLockNotAuthorized".into()),(_,_,true)=>Err("SalahHasPriority".into()),_=>Ok(()) }
}
fn release(window: &WebviewWindow, lease: &Lease) -> Result<(), String> {
    window.set_fullscreen(lease.fullscreen).map_err(|e|e.to_string())?;
    match lease.minimized { true=>window.minimize().map_err(|e|e.to_string()),false=>Ok(()) }
}
#[tauri::command]
pub fn scheduled_activity_surface(window: WebviewWindow, action: String, occurrence: Option<String>, deadline: Option<i64>, reason: Option<String>) -> Result<Status,String> {
    let app=window.app_handle();
    match action.as_str() {
        "status" => Ok(Status{authorized:AUTHORIZED,fullscreen:false,remaining_millis:0}),
        "begin" => {
            authorization(window.label()=="main",AUTHORIZED,crate::salah_windows::activity_priority(app))?;
            let now=crate::salah_guard::wall_now();let key=occurrence.ok_or("ActivityOccurrenceRequired")?;let end=deadline.ok_or("ActivityDeadlineRequired")?;validate(&key,end,now)?;
            let guard=app.state::<ActivityGuard>();let mut active=guard.0.lock().map_err(|_|"ActivityStateUnavailable")?;
            match active.as_ref() {Some(lease) if lease.key==key=>Ok(Status{authorized:true,fullscreen:true,remaining_millis:remaining(lease.deadline,now,lease.budget,lease.started.elapsed().as_millis() as i64)}),Some(_)=>Err("ActivitySurfaceAlreadyActive".into()),None=>{*active=Some(Lease{key,deadline:end,started:Instant::now(),budget:end-now,fullscreen:window.is_fullscreen().map_err(|e|e.to_string())?,minimized:window.is_minimized().map_err(|e|e.to_string())?});let applied=window.unminimize().and_then(|_|window.set_fullscreen(true)).and_then(|_|window.set_focus());match applied {Ok(())=>Ok(Status{authorized:true,fullscreen:true,remaining_millis:end-now}),Err(error)=>{let lease=active.as_mut().expect("Activity lease must precede surface changes");lease.budget=0;lease.deadline=now;match release(&window,lease){Ok(())=>{*active=None;},Err(rollback)=>eprintln!("ActivitySurfaceRollback: {rollback}")};Err(error.to_string())}}}}
        },
        "release" | "recover" => {
            authorization(window.label()=="main",AUTHORIZED,false)?;
            let guard=app.state::<ActivityGuard>();let mut active=guard.0.lock().map_err(|_|"ActivityStateUnavailable")?;
            let can_release=active.as_ref().is_none_or(|lease|remaining(lease.deadline,crate::salah_guard::wall_now(),lease.budget,lease.started.elapsed().as_millis() as i64)==0||crate::salah_windows::activity_priority(app)||action=="recover"&&reason.as_ref().is_some_and(|r|r.trim().len()>=10));
            match can_release {true=>{match active.as_ref(){Some(lease)=>release(&window,lease)?,None=>()};*active=None;Ok(Status{authorized:true,fullscreen:false,remaining_millis:0})},false=>Err("ActivityMinimumNotElapsed".into())}
        },
        _ => Err("ActivityActionInvalid".into())
    }
}
pub fn poll(app:&tauri::AppHandle) {let Some(guard)=app.try_state::<ActivityGuard>() else{return;};match guard.0.lock(){Ok(mut slot)=>{let due=slot.as_ref().is_some_and(|l|remaining(l.deadline,crate::salah_guard::wall_now(),l.budget,l.started.elapsed().as_millis() as i64)==0||crate::salah_windows::activity_priority(app));match (due,slot.as_ref(),app.get_webview_window("main")){(true,Some(lease),Some(window))=>match release(&window,lease){Ok(())=>{*slot=None;},Err(e)=>eprintln!("ActivitySurfaceRecovery: {e}")},_=>()}},Err(e)=>eprintln!("ActivityStateRecovery: {e}")};}
pub fn protected(app:&tauri::AppHandle)->bool {app.try_state::<ActivityGuard>().is_some_and(|g|g.0.lock().is_ok_and(|slot|slot.as_ref().is_some_and(|l|remaining(l.deadline,crate::salah_guard::wall_now(),l.budget,l.started.elapsed().as_millis() as i64)>0)))}
#[cfg(test)]
mod quals {use super::*;
 #[test]fn production_activation_is_disabled(){assert!(!AUTHORIZED);assert!(authorization(true,AUTHORIZED,false).is_err());}
 #[test]fn main_window_and_salah_priority_are_mandatory(){assert!(authorization(false,true,false).is_err());assert!(authorization(true,true,true).is_err());assert!(authorization(true,true,false).is_ok());}
 #[test]fn invalid_and_unbounded_deadlines_fail(){assert!(validate("",200,100).is_err());assert!(validate("occurrence",99,100).is_err());assert!(validate("occurrence",100+MAX_MILLIS+1,100).is_err());assert!(validate("occurrence",300100,100).is_ok());}
 #[test]fn monotonic_backstop_and_wall_deadline_release_after_sleep(){assert_eq!(remaining(300000,600000,300000,100),0);assert_eq!(remaining(300000,-600000,300000,300001),0);assert_eq!(remaining(300000,100000,300000,100000),200000);}
}
