use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemIdle {
    observed_at: u64,
    last_input_at: u64,
    idle_millis: u64,
}

fn snapshot(observed_at: u64, tick: u32, last_input: u32) -> SystemIdle {
    let idle_millis = u64::from(tick.wrapping_sub(last_input));
    // TODO: human review of native diagnostic copy.
    let last_input_at = observed_at.checked_sub(idle_millis).expect("Tempus systematis invalidum est.");
    SystemIdle { observed_at, last_input_at, idle_millis }
}

#[cfg(windows)]
#[tauri::command]
pub fn system_idle() -> SystemIdle {
    use std::time::{SystemTime, UNIX_EPOCH};
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    let mut input = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    // GetLastInputInfo covers all apps in this Windows login session; no webview input listeners.
    let success = unsafe { GetLastInputInfo(&mut input) };
    // TODO: human review of native diagnostic copy.
    assert_ne!(success, 0, "Informatio de ultima actione systematis legi non potest.");
    let tick = unsafe { GetTickCount() };
    let observed_at = SystemTime::now().duration_since(UNIX_EPOCH)
        .expect("Tempus systematis invalidum est.").as_millis() as u64;
    snapshot(observed_at, tick, input.dwTime)
}

#[cfg(not(windows))]
#[tauri::command]
pub fn system_idle() -> SystemIdle {
    // TODO: human review of unsupported-platform diagnostic copy.
    panic!("Haec functio Windows requirit.")
}

#[cfg(test)]
mod quals {
    use super::snapshot;

    #[test]
    fn cutoff_excludes_threshold() {
        let idle = snapshot(10_000_000, 4_000_000, 2_200_000);
        assert_eq!(idle.idle_millis, 1_800_000);
        assert_eq!(idle.last_input_at, 8_200_000);
    }

    #[test]
    fn tick_wrap_is_subtracted_without_overflow() {
        let idle = snapshot(10_000_000, 100, u32::MAX - 999);
        assert_eq!(idle.idle_millis, 1100);
        assert_eq!(idle.last_input_at, 9_998_900);
    }

    #[test]
    fn recent_input_from_another_app_resets_idle() {
        assert_eq!(snapshot(10_000_000, 4_000_000, 3_999_999).idle_millis, 1);
    }
}
