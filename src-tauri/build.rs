fn main() {
    tauri_build::try_build(tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(&["system_idle", "updater_info", "updater_check", "cold_turkey_info", "cold_turkey_request", "cold_turkey_dev_control", "salah_guard_get", "salah_guard_begin", "salah_guard_request_ack", "salah_guard_complete", "salah_guard_quit", "salah_guard_dev"])))
        .expect("Tauri build failed")
}
