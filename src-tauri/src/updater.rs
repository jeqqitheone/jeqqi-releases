use serde::Serialize;
use tauri::Manager;
use tauri_plugin_updater::UpdaterExt;

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Availability {
    Ready,
    Dev,
    Pending,
}

#[derive(Clone, Serialize)]
pub struct UpdaterInfo {
    version: String,
    availability: Availability,
}

// Registration and the frontend's policy share this gate. Dev never receives the updater plugin.
fn policy(identifier: &str, debug: bool, config: &tauri_plugin_updater::Config) -> Availability {
    assert!(!config.dangerous_insecure_transport_protocol);
    assert!(!config.dangerous_accept_invalid_certs);
    assert!(!config.dangerous_accept_invalid_hostnames);
    assert!(!config.allow_downgrades);
    assert!(config.require_signed_version);
    assert!(config.endpoints.iter().all(|url| url.scheme() == "https"
        && url.username().is_empty() && url.password().is_none()
        && url.query().is_none() && url.fragment().is_none()));
    match (identifier == "com.jeqqi.desktop" && !debug,
        !config.pubkey.is_empty() && !config.endpoints.is_empty()) {
        (false, _) => Availability::Dev,
        (true, false) => Availability::Pending,
        (true, true) => Availability::Ready,
    }
}

pub fn setup(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let config: tauri_plugin_updater::Config = serde_json::from_value(
        app.config().plugins.0.get("updater").expect("Missing updater configuration").clone())?;
    let availability = policy(&app.config().identifier, cfg!(debug_assertions), &config);
    if availability == Availability::Ready {
        app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
    }
    app.manage(UpdaterInfo { version: app.package_info().version.to_string(), availability });
    Ok(())
}

#[tauri::command]
pub fn updater_info(info: tauri::State<'_, UpdaterInfo>) -> UpdaterInfo {
    info.inner().clone()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Metadata {
    rid: tauri::ResourceId,
    current_version: String,
    version: String,
    body: Option<String>,
    raw_json: serde_json::Value,
}

fn require_ready(availability: &Availability) -> Result<(), String> {
    if *availability != Availability::Ready {
        return Err("Updater is unavailable for this application identity or release configuration".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn updater_check(webview: tauri::Webview, info: tauri::State<'_, UpdaterInfo>) -> Result<Option<Metadata>, String> {
    require_ready(&info.availability)?;
    // The official plugin carries this client configuration into its download resource, including redirects.
    let updater = webview.updater_builder()
        .configure_client(|client| client.https_only(true))
        .timeout(std::time::Duration::from_secs(30))
        .build().map_err(|error| error.to_string())?;
    let update = updater.check().await.map_err(|error| error.to_string())?;
    Ok(update.map(|update| Metadata {
        current_version: update.current_version.clone(), version: update.version.clone(),
        body: update.body.clone(), raw_json: update.raw_json.clone(),
        rid: webview.resources_table().add(update),
    }))
}

#[cfg(test)]
mod quals {
    use super::*;

    fn config() -> tauri_plugin_updater::Config {
        serde_json::from_value(serde_json::json!({
            "pubkey": "public-key-fixture-not-for-signing", "endpoints": ["https://example.com/latest.json"], "requireSignedVersion": true
        })).unwrap()
    }
    #[test]
    fn only_configured_production_release_can_register() {
        assert_eq!(policy("com.jeqqi.desktop", false, &config()), Availability::Ready);
        assert_eq!(policy("com.jeqqi.desktop.dev", false, &config()), Availability::Dev);
        assert_eq!(policy("com.jeqqi.desktop.dev", true, &config()), Availability::Dev);
        assert_eq!(policy("com.jeqqi.desktop", true, &config()), Availability::Dev);
        assert_eq!(policy("unknown", false, &config()), Availability::Dev);
    }
    #[test]
    fn embedded_production_key_and_endpoint_do_not_enable_dev() {
        let production: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let configured: tauri_plugin_updater::Config = serde_json::from_value(production["plugins"]["updater"].clone()).unwrap();
        assert!(!configured.pubkey.is_empty());
        assert_eq!(configured.endpoints.iter().map(|url| url.as_str()).collect::<Vec<_>>(),
            vec!["https://github.com/jeqqitheone/jeqqi-releases/releases/latest/download/latest.json"]);
        assert!(!configured.allow_downgrades);
        assert_eq!(policy("com.jeqqi.desktop", false, &configured), Availability::Ready);
        for (identifier, debug) in [("com.jeqqi.desktop.dev", false), ("com.jeqqi.desktop.dev", true), ("com.jeqqi.desktop", true)] {
            let availability = policy(identifier, debug, &configured);
            assert_eq!(availability, Availability::Dev);
            assert!(require_ready(&availability).is_err());
        }
    }
    #[test]
    fn missing_key_or_endpoint_remains_pending() {
        let mut pending = config(); pending.pubkey.clear();
        assert_eq!(policy("com.jeqqi.desktop", false, &pending), Availability::Pending);
        pending = config(); pending.endpoints.clear();
        assert_eq!(policy("com.jeqqi.desktop", false, &pending), Availability::Pending);
    }
    #[test]
    #[should_panic]
    fn insecure_transport_is_rejected_even_in_dev() {
        let mut insecure = config(); insecure.dangerous_insecure_transport_protocol = true;
        policy("com.jeqqi.desktop.dev", true, &insecure);
    }
    #[test]
    #[should_panic]
    fn downgrade_configuration_is_rejected() {
        let mut insecure = config(); insecure.allow_downgrades = true;
        policy("com.jeqqi.desktop", false, &insecure);
    }
    #[test]
    #[should_panic]
    fn credential_bearing_endpoint_is_rejected() {
        let mut insecure = config(); insecure.endpoints = vec!["https://user:password@example.com/latest.json".parse().unwrap()];
        policy("com.jeqqi.desktop", false, &insecure);
    }
    #[test]
    fn native_check_guard_rejects_dev_and_pending_before_accessing_plugin_state() {
        assert!(require_ready(&Availability::Dev).is_err());
        assert!(require_ready(&Availability::Pending).is_err());
        assert!(require_ready(&Availability::Ready).is_ok());
    }
    #[test]
    fn unsafe_tls_and_missing_version_binding_fail_loudly() {
        let mut certs = config(); certs.dangerous_accept_invalid_certs = true;
        let mut hosts = config(); hosts.dangerous_accept_invalid_hostnames = true;
        let mut unbound = config(); unbound.require_signed_version = false;
        for unsafe_config in [certs, hosts, unbound] {
            assert!(std::panic::catch_unwind(|| policy("com.jeqqi.desktop", false, &unsafe_config)).is_err());
        }
    }
}
