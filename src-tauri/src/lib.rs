mod idle;
mod cold_turkey;
mod updater;
mod salah_guard;
mod salah_windows;
mod qualification_profile;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let mut context=tauri::generate_context!();
  qualification_profile::apply(&mut context,std::env::args().collect()).expect("Invalid qualification profile arguments");
  tauri::Builder::default()
    .plugin(tauri_plugin_notification::init())
    .manage(cold_turkey::DevControl::default())
    .on_page_load(|webview, payload| {
      if webview.label() == "main" && payload.event() == tauri::webview::PageLoadEvent::Started {
        webview.state::<cold_turkey::DevControl>().page_started(payload.url().as_str());
      }
    })
    .on_window_event(|window,event| {
      if let tauri::WindowEvent::CloseRequested { api, .. } = event {
        if salah_windows::protected(window.app_handle()) { api.prevent_close(); }
      }
    })
    .invoke_handler(tauri::generate_handler![idle::system_idle, updater::updater_info, updater::updater_check, cold_turkey::cold_turkey_info, cold_turkey::cold_turkey_request, cold_turkey::cold_turkey_dev_control, salah_windows::salah_guard_get, salah_windows::salah_guard_begin, salah_windows::salah_guard_request_ack, salah_windows::salah_guard_complete, salah_windows::salah_guard_quit, salah_windows::salah_guard_dev])
    .setup(|app| {
      updater::setup(app)?;
      salah_windows::setup(app)?;
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .build(context)
    .expect("error while building tauri application")
    .run(|app,event| {
      if let tauri::RunEvent::ExitRequested { api, .. } = event {
        if salah_windows::protected(app) { api.prevent_exit(); }
      }
    });
}
