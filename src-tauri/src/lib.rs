mod oauth_broker;
mod idle;
mod activity_lock;
mod cold_turkey;
mod work_protection;
mod updater;
mod salah_guard;
mod salah_windows;
mod prayer_notifications;
mod qualification_profile;
mod credential_vault;
mod connections;
mod google_account;
mod cloud_backups;
use tauri::Manager;

fn setup_tls() {
  static READY: std::sync::OnceLock<()> = std::sync::OnceLock::new();
  READY.get_or_init(|| rustls::crypto::ring::default_provider().install_default().expect("TLS crypto provider must be configured once before application startup"));
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  setup_tls();
  let mut context=tauri::generate_context!();
  qualification_profile::apply(&mut context,std::env::args().collect()).expect("Invalid qualification profile arguments");
  tauri::Builder::default()
    .plugin(tauri_plugin_notification::init())
    .manage(cold_turkey::DevControl::default())
    .manage(activity_lock::ActivityGuard::default())
    .on_page_load(|webview, payload| {
      if webview.label() == "main" && payload.event() == tauri::webview::PageLoadEvent::Started {
        webview.state::<cold_turkey::DevControl>().page_started(payload.url().as_str());
      }
    })
    .on_window_event(|window,event| {
      if let tauri::WindowEvent::CloseRequested { api, .. } = event {
        if salah_windows::protected(window.app_handle()) || activity_lock::protected(window.app_handle()) { api.prevent_close(); }
      }
    })
    .invoke_handler(tauri::generate_handler![activity_lock::scheduled_activity_surface, work_protection::work_protection, prayer_notifications::prayer_notification_status, idle::system_idle, updater::updater_info, updater::updater_check, cold_turkey::cold_turkey_info, cold_turkey::cold_turkey_request, cold_turkey::cold_turkey_dev_control, salah_windows::salah_guard_get, salah_windows::salah_guard_begin, salah_windows::salah_guard_request_ack, salah_windows::salah_guard_complete, salah_windows::salah_guard_quit, salah_windows::salah_guard_dev, oauth_broker::connections_oauth,
            connections::connections_status, connections::connections_configure, connections::connections_connect_token, connections::connections_disconnect, connections::canvas_read, connections::notion_read, google_account::google_identity, google_account::google_connect, cloud_backups::cloud_backups])
    .setup(|app| {
      qualification_profile::setup(app)?;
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
        if salah_windows::protected(app) || activity_lock::protected(app) { api.prevent_exit(); }
      }
    });
}
