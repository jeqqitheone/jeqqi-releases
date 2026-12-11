use crate::salah_guard::{self, Record, Screen, Store};
use serde::Serialize;
use serde_json::Value;
use std::sync::{Mutex, atomic::{AtomicBool, AtomicU64, Ordering}};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, UserAttentionType, WebviewUrl, WebviewWindow};

const VIEW_EVENT: &str = "jeqqi-salah-view";
pub const ACK_EVENT: &str = "jeqqi-salah-ack-request";
const PREFIX: &str = "salah-screen-";

pub struct Guard {
    store: Mutex<Store>,
    active: AtomicBool,
    notice: AtomicBool,
    topology: Mutex<Vec<Screen>>,
    revision: AtomicU64,
}
#[derive(Clone, Serialize)]
#[serde(rename_all="camelCase")]
pub struct View {
    record: Option<Record>,
    now: i64,
    close_blocked: bool,
    recovery: Option<String>,
    dev: bool,
    fresh: bool,
    revision: u64,
}

pub fn activity_priority(app:&AppHandle)->bool {app.try_state::<Guard>().is_some_and(|g|g.active.load(Ordering::SeqCst))}

fn main_window(window: &WebviewWindow) -> Result<(), String> {
    match window.label() { "main" => Ok(()), _ => Err("SalahMainWindowRequired".into()) }
}
fn view(app: &AppHandle) -> Result<View,String> {
    let guard=app.state::<Guard>();
    let mut store=guard.store.lock().expect("Salah store mutex poisoned");
    let wall=salah_guard::wall_now();
    let record=store.load(wall)?;
    guard.active.store(record.as_ref().is_some_and(|r|r.active().is_some()),Ordering::SeqCst);
    Ok(View{now:record.as_ref().map_or(wall,|r|r.now(wall)),record,close_blocked:guard.notice.load(Ordering::SeqCst),recovery:store.diagnostic.clone(),dev:store.dev,fresh:false,revision:guard.revision.fetch_add(1,Ordering::SeqCst)+1})
}
fn announce(app:&AppHandle) -> Result<View,String> {
    let state=view(app)?;
    app.emit(VIEW_EVENT,&state).map_err(|e|e.to_string())?;
    schedule_screens(app);
    Ok(state)
}

pub fn protected(app:&AppHandle) -> bool {
    let active=match view(app) {
        Ok(state)=>state.record.is_some_and(|r|r.active().is_some()),
        Err(error)=>{eprintln!("SalahCloseValidation: {error}");false},
    };
    match active {
        true=>{
            app.state::<Guard>().notice.store(true,Ordering::SeqCst);
            match announce(app) {Ok(_)=>(),Err(error)=>eprintln!("SalahCloseNotice: {error}")}
            true
        }
        false=>false,
    }
}

pub fn setup(app:&tauri::App) -> Result<(),Box<dyn std::error::Error>> {
    let dev=app.config().identifier=="com.jeqqi.desktop.dev";
    let store=Store{path:app.path().app_local_data_dir()?.join("salah-guard.v1.json"),dev,diagnostic:None};
    app.manage(Guard{store:Mutex::new(store),active:AtomicBool::new(false),notice:AtomicBool::new(false),topology:Mutex::new(vec![]),revision:AtomicU64::new(0)});
    view(app.handle()).map_err(std::io::Error::other)?;
    let handle=app.handle().clone();
    std::thread::spawn(move||loop{
        std::thread::sleep(std::time::Duration::from_secs(1));
        crate::activity_lock::poll(&handle);
        match handle.emit_to("main","jeqqi-prayer-clock",salah_guard::wall_now()) {Ok(())=>(),Err(error)=>eprintln!("PrayerClockDelivery: {error}")}
        match handle.state::<Guard>().active.load(Ordering::SeqCst) {true=>schedule_screens(&handle),false=>()}
    });
    Ok(())
}

fn schedule_screens(app:&AppHandle) {
    let handle=app.clone();
    // WebView2 creation must leave synchronous IPC/event callbacks before pumping its Windows messages.
    std::thread::spawn(move||match reconcile_screens(&handle){Ok(())=>(),Err(e)=>eprintln!("SalahMonitorRecovery: {e}")});
}
fn reconcile_screens(app:&AppHandle) -> tauri::Result<()> {
    let guard=app.state::<Guard>();
    let mut previous=guard.topology.lock().expect("Salah topology mutex poisoned");
    let state=view(app).map_err(|e|tauri::Error::Io(std::io::Error::other(e)))?;
    let desired=match state.record.as_ref().and_then(Record::active) {
        None=>vec![],
        Some(_)=>salah_guard::screens(app.available_monitors()?.into_iter().map(|m|Screen{x:m.position().x,y:m.position().y,width:m.size().width,height:m.size().height,scale:m.scale_factor()}).collect()),
    };
    let labels:Vec<_>=(0..desired.len()).map(|i|format!("{PREFIX}{i}")).collect();
    for (label,window) in app.webview_windows().into_iter().filter(|(label,_)|label.starts_with(PREFIX)&&!labels.contains(label)) {let _=label;window.destroy()?;}
    let changed=*previous!=desired;
    match changed {
        true=>{
            eprintln!("SalahMonitorTopology: {desired:?}");
            match app.get_webview_window("main") {
                Some(main)=>{
                    let position=main.outer_position()?;let size=main.outer_size()?;
                    match salah_guard::recover_position(position.x,position.y,size.width,size.height,&desired) {
                        Some((x,y))=>main.set_position(PhysicalPosition::new(x,y))?,None=>(),
                    }
                }
                None=>(),
            }
        }
        false=>(),
    }
    for (index,screen) in desired.iter().enumerate() {
        let label=format!("{PREFIX}{index}");
        let (window,created)=match app.get_webview_window(&label) {
            Some(window)=>(window,false),
            None=>(tauri::WebviewWindowBuilder::new(app,&label,WebviewUrl::App("salah.html".into()))
                .title("J.E.Q.Q.I. · Salah").visible(false).focused(false).decorations(false).resizable(false).skip_taskbar(true).always_on_top(true).build()?,true),
        };
        match changed||created {
            true=>{
                window.set_fullscreen_on_monitor(PhysicalPosition::new(f64::from(screen.x),f64::from(screen.y)))?;
                window.show()?;
            }
            false=>(),
        }
    }
    *previous=desired;
    Ok(())
}

fn present(app:&AppHandle) {
    match app.get_webview_window("main") {
        Some(window)=>{
            for result in [window.show(),window.unminimize(),window.request_user_attention(Some(UserAttentionType::Informational)),window.set_focus()] {
                match result {Ok(())=>(),Err(e)=>eprintln!("SalahWindowAttention: {e}")}
            }
        }
        None=>(),
    }
}

#[tauri::command]
pub fn salah_guard_get(app:AppHandle) -> Result<View,String> {view(&app)}

#[tauri::command]
pub fn salah_guard_begin(app:AppHandle,window:WebviewWindow,salah:Value,simulated_at:Option<i64>) -> Result<View,String> {
    main_window(&window)?;
    let wall=salah_guard::wall_now();
    let guard=app.state::<Guard>();
    let mut store=guard.store.lock().expect("Salah store mutex poisoned");
    match (simulated_at,store.dev) {(Some(_),false)=>return Err("SalahDevUnavailable".into()),_=>()}
    let fresh=store.load(wall)?.as_ref().and_then(Record::active).is_none();
    store.begin(Record{version:1,salah,simulated:simulated_at.is_some(),clock_offset:simulated_at.map_or(0,|at|at-wall)},wall)?;
    drop(store);
    guard.notice.store(false,Ordering::SeqCst);
    let mut result=announce(&app)?;result.fresh=fresh;
    match fresh {true=>present(&app),false=>()}
    Ok(result)
}

#[tauri::command]
pub fn salah_guard_request_ack(app:AppHandle) -> Result<(),String> {
    app.state::<Guard>().store.lock().expect("Salah store mutex poisoned").ready(salah_guard::wall_now())?;
    app.emit_to("main",ACK_EVENT,()).map_err(|e|e.to_string())
}

#[tauri::command]
pub fn salah_guard_complete(app:AppHandle,window:WebviewWindow,salah:Value) -> Result<View,String> {
    main_window(&window)?;
    app.state::<Guard>().store.lock().expect("Salah store mutex poisoned").complete(salah,salah_guard::wall_now())?;
    app.state::<Guard>().notice.store(false,Ordering::SeqCst);
    announce(&app)
}

#[tauri::command]
pub fn salah_guard_quit(app:AppHandle) { app.exit(0); }

#[tauri::command]
pub fn salah_guard_dev(app:AppHandle,window:WebviewWindow,action:String) -> Result<View,String> {
    let guard=app.state::<Guard>();
    let mut store=guard.store.lock().expect("Salah store mutex poisoned");
    match store.dev {true=>(),false=>return Err("SalahDevUnavailable".into())}
    let wall=salah_guard::wall_now();
    match action.as_str() {
        "reset"=>{store.reset_dev(wall)?;app.emit_to("main","jeqqi-salah-dev-reset",()).map_err(|e|e.to_string())?;},
        "minimum"=>{
            let mut record=store.load(wall)?.ok_or("SalahActiveRequired")?;
            match record.simulated {true=>(),false=>return Err("SalahSimulationRequired".into())}
            record.clock_offset=record.minimum().ok_or("SalahActiveRequired")?.max(record.now(wall))-wall;
            store.write(&record,wall)?;
        }
        "close"=>{window.close().map_err(|e|e.to_string())?;},
        "quit"|"tray-exit"=>app.exit(0),
        _=>return Err("SalahDevActionInvalid".into()),
    }
    drop(store);
    announce(&app)
}
