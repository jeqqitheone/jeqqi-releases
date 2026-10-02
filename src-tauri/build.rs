fn main() {
    tauri_build::try_build(tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(&["system_idle", "updater_info", "updater_check"])))
        .expect("Tauri build failed")
}
