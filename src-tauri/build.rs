fn main() {
    tauri_build::try_build(tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(&["prayer_notification_status", "system_idle", "updater_info", "updater_check", "cold_turkey_info", "cold_turkey_request", "cold_turkey_dev_control", "salah_guard_get", "salah_guard_begin", "salah_guard_request_ack", "salah_guard_complete", "salah_guard_quit", "salah_guard_dev", "connections_oauth", "connections_status", "connections_configure", "connections_connect_token", "connections_disconnect", "canvas_read", "notion_read", "google_identity", "google_connect", "cloud_backups"])))
        .expect("Tauri build failed")
}
