mod idle;
mod cold_turkey;
mod updater;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_notification::init())
    .manage(cold_turkey::DevControl::default())
    .on_page_load(|webview, payload| {
      if payload.event() == tauri::webview::PageLoadEvent::Started {
        webview.state::<cold_turkey::DevControl>().page_started(payload.url().as_str());
      }
    })
    .invoke_handler(tauri::generate_handler![idle::system_idle, updater::updater_info, updater::updater_check, cold_turkey::cold_turkey_info, cold_turkey::cold_turkey_request, cold_turkey::cold_turkey_dev_control])
    .setup(|app| {
      updater::setup(app)?;
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
