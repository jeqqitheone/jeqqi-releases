use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::Manager;

const EXECUTABLE: &str = "Cold Turkey Blocker.exe";
static COMMAND_LOCK: Mutex<()> = Mutex::new(());

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Action {
    Start, Stop,
    #[serde(rename = "grant_delay_break")]
    GrantDelayBreak,
    #[serde(rename = "revoke_delay_break")]
    RevokeDelayBreak,
}
impl Action {
    fn flag(self) -> &'static str { match self { Self::Start => "-start", Self::Stop => "-stop", Self::GrantDelayBreak => "-start-delay-break", Self::RevokeDelayBreak => "-stop-delay-break" } }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Failure { InvalidName, Missing, TrayRunning, DiscoveryFailed, SpawnFailed, ProcessFailed, Timeout }
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Receipt {
    success: bool, exit_code: Option<i32>, error: Option<Failure>, mock: bool, dispatch: Dispatch,
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct Dispatch { block_name: String, action: Action, args: Option<[String; 2]> }
struct Installation { executable: PathBuf, ui_running: bool }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Info { executable: Option<String>, ui_running: bool, dev: bool, error: Option<Failure> }

struct DevSession { real_enabled: bool, page_url: Option<String>, nonce: String, epoch: u64 }
impl Default for DevSession {
    fn default() -> Self {
        static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
        let serial = NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let started = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).expect("System time is invalid.").as_nanos();
        Self { real_enabled: false, page_url: None, nonce: format!("{}:{started}:{serial}", std::process::id()), epoch: 0 }
    }
}
#[derive(Default)]
pub struct DevControl { inner: Mutex<DevSession> }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DevPermission { dev: bool, real_enabled: bool, can_enable_real: bool, runtime_id: String }
impl DevControl {
    pub fn page_started(&self, url: &str) {
        let mut session = self.inner.lock().expect("Cold Turkey Dev permission lock poisoned");
        session.epoch += u64::from(session.page_url.as_deref() == Some(url));
        session.real_enabled &= session.page_url.as_deref() != Some(url);
        session.page_url = Some(url.to_owned());
    }
    fn update(&self, enabled: Option<bool>, identifier: &str, debug: bool) -> Result<DevPermission, String> {
        let can_enable_real = identifier == "com.jeqqi.desktop.dev";
        if enabled == Some(true) && !can_enable_real { return Err("dev_only".into()); }
        let mut session = self.inner.lock().expect("Cold Turkey Dev permission lock poisoned");
        session.real_enabled = enabled.unwrap_or(session.real_enabled) && can_enable_real;
        Ok(DevPermission { dev: dev_mode(identifier, debug), real_enabled: session.real_enabled, can_enable_real, runtime_id: format!("{}:{}", session.nonce, session.epoch) })
    }
}

#[tauri::command]
pub fn cold_turkey_dev_control(app: tauri::AppHandle, state: tauri::State<'_, DevControl>, enabled: Option<bool>) -> Result<DevPermission, String> {
    state.update(enabled, &app.config().identifier, cfg!(debug_assertions))
}

fn dev_mode(identifier: &str, debug: bool) -> bool { identifier != "com.jeqqi.desktop" || debug }
fn valid_name(name: &str) -> bool {
    !name.is_empty() && name.encode_utf16().count() <= 120 && name.trim() == name && !name.starts_with('-')
        && !name.chars().any(|c| c.is_control() || c == '"' || c == '\\')
}

fn perform(name: &str, action: Action, dev: bool, dev_opt_in: bool,
    discover: impl FnOnce() -> Result<Installation, Failure>,
    runner: impl FnOnce(&Path, [&str; 2]) -> Result<i32, Failure>) -> Receipt {
    let receipt = |success, exit_code, error, mock, args| Receipt { success, exit_code, error, mock,
        dispatch: Dispatch { block_name: name.to_owned(), action, args },
    };
    let failure = |error| receipt(false, None, Some(error), false, None);
    if !valid_name(name) { return failure(Failure::InvalidName); }
    if dev && !dev_opt_in { return receipt(true, None, None, true, None); }
    let installation = match discover() { Ok(value) => value, Err(error) => return failure(error) };
    if installation.ui_running { return failure(Failure::TrayRunning); }
    assert!(installation.executable.is_absolute());
    assert_eq!(installation.executable.file_name().and_then(|s| s.to_str()), Some(EXECUTABLE));
    let args = [action.flag(), name];
    match runner(&installation.executable, args) {
        Ok(code) => receipt(code == 0, Some(code), (code != 0).then_some(Failure::ProcessFailed), false, Some(args.map(str::to_owned))),
        Err(error) => receipt(false, None, Some(error), false, Some(args.map(str::to_owned))),
    }
}

#[cfg(windows)]
fn tray_running() -> Result<bool, Failure> {
    use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, ERROR_NO_MORE_FILES, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS};
    // The documented tray prerequisite is checked through the public Windows process snapshot API.
    struct Snapshot(windows_sys::Win32::Foundation::HANDLE);
    impl Drop for Snapshot { fn drop(&mut self) { unsafe { CloseHandle(self.0); } } }
    let snapshot = Snapshot(unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) });
    if snapshot.0 == INVALID_HANDLE_VALUE { return Err(Failure::DiscoveryFailed); }
    let mut entry: PROCESSENTRY32W = unsafe { std::mem::zeroed() };
    entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
    let mut found = unsafe { Process32FirstW(snapshot.0, &mut entry) };
    while found != 0 {
        let end = entry.szExeFile.iter().position(|c| *c == 0).unwrap_or(entry.szExeFile.len());
        if String::from_utf16_lossy(&entry.szExeFile[..end]).eq_ignore_ascii_case(EXECUTABLE) { return Ok(true); }
        found = unsafe { Process32NextW(snapshot.0, &mut entry) };
    }
    match unsafe { GetLastError() } { ERROR_NO_MORE_FILES => Ok(false), _ => Err(Failure::DiscoveryFailed) }
}

#[cfg(windows)]
fn discover() -> Result<Installation, Failure> {
    let executable = ["ProgramW6432", "ProgramFiles", "ProgramFiles(x86)"].into_iter()
        .filter_map(std::env::var_os).map(|root| PathBuf::from(root).join("Cold Turkey").join(EXECUTABLE))
        .find(|path| path.is_absolute() && path.is_file()).ok_or(Failure::Missing)?;
    Ok(Installation { executable, ui_running: tray_running()? })
}
#[cfg(not(windows))]
fn discover() -> Result<Installation, Failure> { Err(Failure::Missing) }

#[cfg(windows)]
fn run_process(executable: &Path, args: [&str; 2]) -> Result<i32, Failure> {
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};
    use std::time::{Duration, Instant};
    let mut child = Command::new(executable).args(args).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
        .creation_flags(0x08000000).spawn().map_err(|_| Failure::SpawnFailed)?;
    let started = Instant::now();
    loop {
        match child.try_wait().map_err(|_| Failure::ProcessFailed)? {
            Some(status) => return status.code().ok_or(Failure::ProcessFailed),
            None => {
                // A timeout is an unknown outcome. Never kill Cold Turkey or claim the block stopped.
                if started.elapsed() >= Duration::from_secs(15) { return Err(Failure::Timeout); }
                std::thread::sleep(Duration::from_millis(50));
            }
        }
    }
}
#[cfg(not(windows))]
fn run_process(_: &Path, _: [&str; 2]) -> Result<i32, Failure> { Err(Failure::Missing) }

#[tauri::command]
pub async fn cold_turkey_info(app: tauri::AppHandle) -> Result<Info, String> {
    let dev = dev_mode(&app.config().identifier, cfg!(debug_assertions));
    tauri::async_runtime::spawn_blocking(move || match discover() {
        Ok(value) => Info { executable: Some(value.executable.to_string_lossy().into_owned()), ui_running: value.ui_running, dev, error: None },
        Err(error) => Info { executable: None, ui_running: false, dev, error: Some(error) },
    }).await.map_err(|_| "discovery_failed".into())
}

#[tauri::command]
pub async fn cold_turkey_request(app: tauri::AppHandle, block_name: String, action: Action) -> Result<Receipt, String> {
    let dev = dev_mode(&app.config().identifier, cfg!(debug_assertions));
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = COMMAND_LOCK.lock().expect("Cold Turkey command lock poisoned");
        let dev_opt_in = app.state::<DevControl>().update(None, &app.config().identifier, cfg!(debug_assertions))?.real_enabled;
        Ok(perform(&block_name, action, dev, dev_opt_in, discover, run_process))
    }).await.map_err(|_| "process_failed".to_string())?
}

#[cfg(test)]
mod quals {
    use super::*;
    use std::cell::RefCell;

    #[test]
    fn school_runtime_identity_survives_navigation_and_changes_on_reload_or_restart() {
        let session = DevControl::default();
        session.page_started("http://127.0.0.1:1421/");
        let first = session.update(None, "com.jeqqi.desktop.dev", true).unwrap().runtime_id;
        session.page_started("http://127.0.0.1:1421/settings.html");
        assert_eq!(first, session.update(None, "com.jeqqi.desktop.dev", true).unwrap().runtime_id);
        session.page_started("http://127.0.0.1:1421/");
        assert_eq!(first, session.update(None, "com.jeqqi.desktop.dev", true).unwrap().runtime_id);
        session.page_started("http://127.0.0.1:1421/");
        assert_ne!(first, session.update(None, "com.jeqqi.desktop.dev", true).unwrap().runtime_id);
        assert_ne!(first, DevControl::default().update(None, "com.jeqqi.desktop.dev", true).unwrap().runtime_id);
    }

    #[test]
    fn dev_permission_survives_navigation_but_resets_on_reload_and_restart() {
        let session = DevControl::default();
        session.page_started("http://127.0.0.1:1421/");
        assert!(!session.update(None, "com.jeqqi.desktop.dev", true).unwrap().real_enabled);
        assert!(session.update(Some(true), "com.jeqqi.desktop.dev", true).unwrap().real_enabled);
        session.page_started("http://127.0.0.1:1421/settings.html");
        assert!(session.update(None, "com.jeqqi.desktop.dev", true).unwrap().real_enabled);
        session.page_started("http://127.0.0.1:1421/");
        assert!(session.update(None, "com.jeqqi.desktop.dev", true).unwrap().real_enabled);
        session.page_started("http://127.0.0.1:1421/");
        assert!(!session.update(None, "com.jeqqi.desktop.dev", true).unwrap().real_enabled);
        assert!(!DevControl::default().update(None, "com.jeqqi.desktop.dev", true).unwrap().real_enabled);
    }
    #[test]
    fn production_and_unknown_identities_cannot_enable_dev_permission() {
        for (id, debug) in [("com.jeqqi.desktop", false), ("com.jeqqi.desktop", true), ("other", true)] {
            let session = DevControl::default();
            assert!(session.update(Some(true), id, debug).is_err());
            assert!(!session.update(None, id, debug).unwrap().real_enabled);
            assert!(!session.update(None, id, debug).unwrap().can_enable_real);
        }
    }
    #[test]
    fn shared_permission_controls_fake_main_requests_without_any_real_process() {
        let session = DevControl::default();
        let read = || session.update(None, "com.jeqqi.desktop.dev", true).unwrap().real_enabled;
        assert!(perform("Qual Block", Action::Start, true, read(), || panic!("Discovery forbidden"), |_, _| panic!("Process forbidden")).mock);
        session.update(Some(true), "com.jeqqi.desktop.dev", true).unwrap();
        for action in [Action::Start, Action::Stop] {
            assert!(!perform("Qual Block", action, true, read(), || Ok(installed()), |_, _| Ok(0)).mock);
        }
        session.update(Some(false), "com.jeqqi.desktop.dev", true).unwrap();
        assert!(perform("Qual Block", Action::Start, true, read(), || panic!("Discovery forbidden"), |_, _| panic!("Process forbidden")).mock);
    }

    fn installed() -> Installation {
        Installation { executable: std::path::PathBuf::from(r"C:\Program Files\Cold Turkey\Cold Turkey Blocker.exe"), ui_running: false }
    }
    #[test]
    fn native_delay_break_actions_use_only_their_exact_flag_and_literal_name() {
        for (action, json, flag) in [(Action::GrantDelayBreak, "grant_delay_break", "-start-delay-break"), (Action::RevokeDelayBreak, "revoke_delay_break", "-stop-delay-break")] {
            assert_eq!(serde_json::from_value::<Action>(serde_json::json!(json)).unwrap(), action);
            for name in ["School YouTube", "School Youtube", "School  Videos"] {
                let receipt = perform(name, action, false, false, || Ok(installed()), |path, args| {
                    assert_eq!(path, installed().executable); assert_eq!(args, [flag, name]); Ok(0)
                });
                assert!(receipt.success && !receipt.mock);
                assert_eq!(receipt.dispatch.args, Some([flag.to_owned(), name.to_owned()]));
            }
        }
    }
    #[test]
    fn both_native_break_actions_remain_mock_without_dev_session_permission() {
        for action in [Action::GrantDelayBreak, Action::RevokeDelayBreak] {
            let receipt = perform("School Videos", action, true, false, || panic!("Discovery forbidden"), |_, _| panic!("Process forbidden"));
            assert!(receipt.success && receipt.mock); assert_eq!(receipt.dispatch.args, None);
        }
    }
    #[test]
    fn native_break_actions_preserve_tray_prerequisite_and_timeout_provenance() {
        for action in [Action::GrantDelayBreak, Action::RevokeDelayBreak] {
            let tray = perform("School Videos", action, false, false, || Ok(Installation { ui_running: true, ..installed() }), |_, _| panic!("Process forbidden"));
            assert_eq!(tray.error, Some(Failure::TrayRunning)); assert_eq!(tray.dispatch.args, None);
            let timeout = perform("School Videos", action, true, true, || Ok(installed()), |_, _| Err(Failure::Timeout));
            assert_eq!(timeout.error, Some(Failure::Timeout)); assert!(!timeout.success);
            assert_eq!(timeout.dispatch.args, Some([action.flag().to_owned(), "School Videos".to_owned()]));
        }
    }
    #[test]
    fn school_receipts_bind_exact_user_name_and_action_to_two_runner_arguments() {
        for name in ["Alpha", "My School Video Block", "YouTube", "J.E.Q.Q.I. Test", "J.E.Q.Q.I. YouTube"] {
            for action in [Action::Start, Action::Stop] {
                let receipt = perform(name, action, true, true, || Ok(installed()), |_, args| {
                    assert_eq!(args, [action.flag(), name]); Ok(0)
                });
                assert_eq!(receipt.dispatch.block_name, name);
                assert_eq!(receipt.dispatch.action, action);
                assert_eq!(receipt.dispatch.args, Some([action.flag().to_owned(), name.to_owned()]));
                assert!(receipt.success && !receipt.mock);
                let json = serde_json::to_value(&receipt).unwrap();
                assert_eq!(json["dispatch"]["blockName"], name);
                assert_eq!(json["dispatch"]["action"], serde_json::to_value(action).unwrap());
                assert_eq!(json["dispatch"]["args"][1], name);
            }
        }
    }
    #[test]
    fn simulated_school_receipt_has_target_but_no_process_arguments() {
        let receipt = perform("Alpha", Action::Start, true, false, || panic!("Discovery forbidden"), |_, _| panic!("Process forbidden"));
        assert!(receipt.mock && receipt.success);
        assert_eq!(receipt.dispatch.block_name, "Alpha"); assert_eq!(receipt.dispatch.action, Action::Start);
        assert_eq!(receipt.dispatch.args, None); assert_eq!(receipt.exit_code, None);
    }
    #[test]
    fn school_prerequisite_and_runner_failures_distinguish_no_dispatch_from_attempted_arguments() {
        let tray = perform("Alpha", Action::Start, true, true, || Ok(Installation { ui_running: true, ..installed() }), |_, _| panic!("Process forbidden"));
        assert_eq!(tray.dispatch.args, None); assert_eq!(tray.error, Some(Failure::TrayRunning));
        let timeout = perform("Alpha", Action::Start, true, true, || Ok(installed()), |_, _| Err(Failure::Timeout));
        assert_eq!(timeout.dispatch.args, Some(["-start".into(), "Alpha".into()]));
        assert_eq!(timeout.error, Some(Failure::Timeout)); assert!(!timeout.success);
    }
    #[test]
    fn exact_start_and_stop_arguments_keep_spaces_in_one_argument() {
        let calls = RefCell::new(Vec::new());
        for action in [Action::Start, Action::Stop] {
            let result = perform("Qual Block With Spaces", action, false, false, || Ok(installed()), |path, args| {
                calls.borrow_mut().push((path.to_path_buf(), args.map(str::to_string))); Ok(0)
            });
            assert!(result.success); assert!(!result.mock); assert_eq!(result.exit_code, Some(0));
        }
        assert_eq!(calls.borrow()[0], (installed().executable, ["-start".into(), "Qual Block With Spaces".into()]));
        assert_eq!(calls.borrow()[1].1, ["-stop".to_string(), "Qual Block With Spaces".to_string()]);
    }
    #[test]
    fn malformed_names_are_rejected_before_discovery_or_process_creation() {
        for name in ["", " ", "-start", "x\n", "x\0", "x\"", "x\\", &"x".repeat(121)] {
            assert!(!perform(name, Action::Start, false, false, || panic!("Discovery forbidden"), |_, _| panic!("Process forbidden")).success);
        }
    }
    #[test]
    fn shell_looking_names_are_literal_arguments_not_shell_commands() {
        for name in ["Qual & calc.exe", "$(whoami)", "Name -lock 999", "Distractio ē"] {
            assert!(perform(name, Action::Stop, false, false, || Ok(installed()), |_, args| {
                assert_eq!(args, ["-stop", name]); Ok(0)
            }).success);
        }
    }
    #[test]
    fn dev_and_unknown_identities_mock_before_discovery_and_never_spawn() {
        for (id, debug) in [("com.jeqqi.desktop.dev", true), ("com.jeqqi.desktop.dev", false), ("com.jeqqi.desktop", true), ("other", false)] {
            assert!(dev_mode(id, debug));
            let result = perform("Qual Block", Action::Start, dev_mode(id, debug), false, || panic!("Discovery forbidden"), |_, _| panic!("Process forbidden"));
            assert!(result.success && result.mock); assert_eq!(result.exit_code, None);
        }
        assert!(!dev_mode("com.jeqqi.desktop", false));
    }
    #[test]
    fn explicit_dev_opt_in_is_required_for_a_real_process() {
        assert!(!perform("Qual Block", Action::Start, true, true, || Ok(installed()), |_, _| Ok(4)).mock);
    }
    #[test]
    fn unavailable_installation_and_running_tray_do_not_spawn() {
        let missing = perform("Qual Block", Action::Start, false, false, || Err(Failure::Missing), |_, _| panic!("Process forbidden"));
        assert_eq!(missing.error, Some(Failure::Missing));
        let tray = perform("Qual Block", Action::Start, false, false, || Ok(Installation { ui_running: true, ..installed() }), |_, _| panic!("Process forbidden"));
        assert_eq!(tray.error, Some(Failure::TrayRunning));
    }
    #[test]
    fn nonzero_status_and_runner_errors_return_structured_failure() {
        let failed = perform("Qual Block", Action::Start, false, false, || Ok(installed()), |_, _| Ok(7));
        assert!(!failed.success); assert_eq!(failed.exit_code, Some(7)); assert_eq!(failed.error, Some(Failure::ProcessFailed));
        let timeout = perform("Qual Block", Action::Stop, false, false, || Ok(installed()), |_, _| Err(Failure::Timeout));
        assert!(!timeout.success); assert_eq!(timeout.exit_code, None); assert_eq!(timeout.error, Some(Failure::Timeout));
    }
}
