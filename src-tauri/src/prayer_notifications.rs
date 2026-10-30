use serde::{Deserialize,Serialize};

#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub struct Status { enabled:Option<bool>, setting:&'static str, shell:Option<i32>, app_id:String, product_name:String, executable:String, history_count:Option<u32>, history_matches:Option<u32>, history_error:Option<String> }
#[derive(Deserialize)]
pub struct Probe {title:String,body:String}

#[cfg(windows)]
fn matches(xml:&windows::Data::Xml::Dom::XmlDocument,wanted:&Probe)->windows::core::Result<bool> {
    use windows::core::HSTRING;
    // notify-rust's Windows backend puts its summary in id 1, subtitle in id 2 and body in id 3.
    let title=xml.SelectSingleNode(&HSTRING::from("toast/visual/binding/text[@id='1']"))?.InnerText()?.to_string();
    let body=xml.SelectSingleNode(&HSTRING::from("toast/visual/binding/text[@id='3']"))?.InnerText()?.to_string();
    Ok(title==wanted.title&&body==wanted.body)
}

#[cfg(windows)]
fn history(identifier:&str,probe:Option<&Probe>)->windows::core::Result<(u32,Option<u32>)> {
    use windows::{core::HSTRING,UI::Notifications::ToastNotificationManager};
    let entries=ToastNotificationManager::History()?.GetHistoryWithId(&HSTRING::from(identifier))?;
    let count=entries.Size()?;
    let matches=probe.map(|wanted|->windows::core::Result<u32>{
        let mut found=0;
        for index in 0..count {
            let xml=entries.GetAt(index)?.Content()?;
            found+=u32::from(matches(&xml,wanted)?);
        }
        Ok(found)
    }).transpose()?;
    Ok((count,matches))
}

fn setting_name(code:i32)->Result<&'static str,String> {
    match code {0=>Ok("enabled"),1=>Ok("application"),2=>Ok("user"),3=>Ok("policy"),4=>Ok("manifest"),_=>Err(format!("PrayerNotificationSetting: {code}"))}
}

#[cfg(windows)]
fn shell_state()->Result<i32,String> {
    let mut state=0;
    // This API only reads notification eligibility; it never changes Windows preferences.
    let result=unsafe{windows_sys::Win32::UI::Shell::SHQueryUserNotificationState(&mut state)};
    match result>=0&&(1..=7).contains(&state) {true=>Ok(state),false=>Err(format!("PrayerNotificationShell: {result}"))}
}

#[cfg(windows)]
fn query(identifier:&str,product_name:&str,probe:Option<&Probe>)->Result<Status,String> {
    use windows::{core::HSTRING,UI::Notifications::ToastNotificationManager};
    let notifier=ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(identifier)).map_err(|e|format!("PrayerNotificationIdentity: {e}"))?;
    let code=notifier.Setting().map_err(|e|format!("PrayerNotificationSetting: {e}"))?.0;
    let (history_count,history_matches,history_error)=match history(identifier,probe){Ok((count,matches))=>(Some(count),matches,None),Err(error)=>(None,None,Some(error.to_string()))};
    Ok(Status{enabled:Some(code==0),setting:setting_name(code)?,shell:Some(shell_state()?),app_id:identifier.into(),product_name:product_name.into(),executable:std::env::current_exe().map_err(|e|e.to_string())?.display().to_string(),history_count,history_matches,history_error})
}

#[cfg(not(windows))]
fn query(identifier:&str,product_name:&str,_probe:Option<&Probe>)->Result<Status,String> {Ok(Status{enabled:None,setting:"unavailable",shell:None,app_id:identifier.into(),product_name:product_name.into(),executable:std::env::current_exe().map_err(|e|e.to_string())?.display().to_string(),history_count:None,history_matches:None,history_error:Some("Windows notification history is unavailable on this platform".into())})}

#[tauri::command]
pub fn prayer_notification_status(app:tauri::AppHandle,window:tauri::WebviewWindow,probe:Option<Probe>)->Result<Status,String> {
    match probe.as_ref().is_none_or(|p|!p.title.is_empty()&&p.title.len()<=256&&p.body.len()<=2048){true=>(),false=>return Err("Invalid notification history probe".into())}
    match window.label() {"main"=>query(&app.config().identifier,app.config().product_name.as_deref().unwrap_or("J.E.Q.Q.I."),probe.as_ref()),_=>Err("PrayerMainWindowRequired".into())}
}

#[cfg(test)]
mod quals {
    use super::*;
    #[cfg(windows)]
    #[test]
    fn history_matches_the_locked_tauri_backend_body_slot_and_exact_content() {
        use windows::{core::HSTRING,Data::Xml::Dom::XmlDocument};
        let xml=XmlDocument::new().unwrap();
        xml.LoadXml(&HSTRING::from("<toast><visual><binding template='ToastGeneric'><text id='1'>Prayer title</text><text id='2'>Subtitle</text><text id='3'>Prayer body</text></binding></visual></toast>")).unwrap();
        assert!(matches(&xml,&Probe{title:"Prayer title".into(),body:"Prayer body".into()}).unwrap());
        assert!(!matches(&xml,&Probe{title:"Prayer title".into(),body:"Subtitle".into()}).unwrap());
        assert!(!matches(&xml,&Probe{title:"Other prayer".into(),body:"Prayer body".into()}).unwrap());
    }
    #[test]
    fn windows_blocks_are_distinct_and_unknown_codes_fail() {
        assert_eq!((0..=4).map(|n|setting_name(n).unwrap()).collect::<Vec<_>>(),vec!["enabled","application","user","policy","manifest"]);
        assert!(setting_name(-1).is_err());assert!(setting_name(5).is_err());
    }
    #[cfg(windows)]
    #[test]
    fn native_windows_notification_eligibility_is_readable_without_sending_a_toast() {
        assert!((1..=7).contains(&shell_state().expect("Windows notification eligibility must be readable")));
    }
}
