fn main() {
    tauri_build::try_build(tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(&["system_idle", "updater_info", "updater_check", "cold_turkey_info", "cold_turkey_request", "cold_turkey_dev_control"])))
        .expect("Tauri build failed")
}
