use tauri::utils::config::AppDirectoriesOverride;
use tauri::Manager;

const ACCEPTANCE:Option<&str>=option_env!("JEQQI_ACCEPTANCE_LABEL");
const SCENARIOS:[&str;6]=["new","intermediate","longterm","grandfathered","estimates","pause"];
fn entry_page(label:&str)->&'static str {match label.rsplit('-').next(){Some("new"|"grandfathered")=>"settings.html",_=>"index.html"}}

fn acceptance_label(required:Option<&str>,identifier:&str,args:&[String])->Result<(),String> {
    match required {
        None=>Ok(()),
        Some(prefix)=>match (identifier,args) {
            ("com.jeqqi.desktop.dev",[_,flag,value]) if flag=="--jeqqi-qual-profile"&&SCENARIOS.iter().any(|s|value==&format!("{prefix}-{s}"))=>Ok(()),
            _=>Err("AcceptanceProfileRequired".into()),
        }
    }
}
fn root(label:&str)->std::path::PathBuf {std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("target/qualification-profiles").join(label)}
fn safe_root(path:&std::path::Path)->Result<(),String> {
    let parent=path.parent().ok_or("AcceptanceRootInvalid")?;
    for directory in path.ancestors().take(3) {
        let metadata=std::fs::symlink_metadata(directory).map_err(|_|"AcceptanceDirectoryRequired")?;
        #[cfg(windows)] let linked={use std::os::windows::fs::MetadataExt;metadata.file_attributes()&0x400!=0};
        #[cfg(not(windows))] let linked=metadata.file_type().is_symlink();
        match metadata.is_dir()&&!linked {true=>(),false=>return Err("AcceptanceLinkRejected".into())}
    }
    match path.canonicalize().map_err(|_|"AcceptanceRootInvalid")?.parent()==Some(parent.canonicalize().map_err(|_|"AcceptanceRootInvalid")?.as_path()) {true=>Ok(()),false=>Err("AcceptanceRootInvalid".into())}
}

pub fn label(identifier:&str,args:&[String]) -> Result<Option<&'static str>,String> {
    let requested=args.iter().any(|arg|arg=="--jeqqi-qual-profile");
    match (requested,identifier) {
        (false,_)=>Ok(None),
        (true,"com.jeqqi.desktop.dev")=>Ok(Some("--jeqqi-qual-profile")),
        _=>Err("QualificationDevRequired".into()),
    }
}
pub fn apply(context:&mut tauri::Context<tauri::Wry>,args:Vec<String>) -> Result<(),String> {
    acceptance_label(ACCEPTANCE,&context.config().identifier,&args)?;
    match label(&context.config().identifier,&args)? {
        None=>Ok(()),
        Some(flag)=>{
            let valid=args.len()==3&&args[1]==flag&&!args[2].is_empty()&&args[2].len()<=64&&args[2].bytes().all(|c|c.is_ascii_alphanumeric()||c==b'-'||c==b'_');
            match valid {true=>(),false=>return Err("QualificationLabelInvalid".into())}
            let root=root(&args[2]);
            match ACCEPTANCE {Some(_)=>{safe_root(&root)?;for window in &mut context.config_mut().app.windows {window.create=false;}},None=>()}
            context.config_mut().app.app_directories_override=Some(AppDirectoriesOverride::Root(root));
            Ok(())
        }
    }
}

fn seed_script(seed:&serde_json::Value,label:&str)->Result<String,String> {
    let entries=seed["entries"].as_object().ok_or("AcceptanceSeedInvalid")?;
    let keys=["thirdtimer_productivity_v1","jeqqi.timerState","jeqqi.timerStateVersion","jeqqi.salah","jeqqi.personalization.v1","jeqqi.adaptive.v1","jeqqi.achievement-actions.v1","jeqqi.schedule-guide.v1","focus_mode_enabled","notifications_enabled"];
    match seed["version"]==1&&seed["profile"]==label&&!entries.is_empty()&&entries.iter().all(|(key,value)|keys.contains(&key.as_str())&&value.is_string()) {true=>(),false=>return Err("AcceptanceSeedInvalid".into())}
    Ok(format!("({})({});",include_str!("acceptance-seed.js"),serde_json::to_string(seed).map_err(|_|"AcceptanceSeedInvalid")?))
}
pub fn setup(app:&tauri::App)->Result<(),Box<dyn std::error::Error>> {
    match ACCEPTANCE {
        None=>Ok(()),
        Some(_)=>{
            let args:Vec<String>=std::env::args().collect();acceptance_label(ACCEPTANCE,&app.config().identifier,&args)?;
            let directory=root(&args[2]);safe_root(&directory)?;
            let seed:serde_json::Value=serde_json::from_str(&std::fs::read_to_string(directory.join("acceptance-seed.json"))?)?;
            let script=seed_script(&seed,&args[2])?;
            let mut config=app.config().app.windows.iter().find(|w|w.label=="main").cloned().ok_or("AcceptanceMainWindowRequired")?;
            config.url=tauri::WebviewUrl::App(entry_page(&args[2]).into());
            match app.get_webview_window("main") {Some(_)=>return Err("AcceptanceWindowAlreadyExists".into()),None=>()}
            tauri::WebviewWindowBuilder::from_config(app,&config)?.initialization_script(script).build()?;
            Ok(())
        }
    }
}
#[cfg(test)]
mod quals {
    use super::*;
    #[test] fn zero_and_legacy_acceptance_begin_in_settings_without_the_main_page_recognition_loop(){for scenario in SCENARIOS{let expected=match scenario{"new"|"grandfathered"=>"settings.html",_=>"index.html"};assert_eq!(entry_page(&format!("review-{scenario}")),expected);}}
    #[test] fn qualification_override_is_impossible_in_production() {
        let args=vec!["jeqqi.exe".into(),"--jeqqi-qual-profile".into(),"native-salah".into()];
        assert!(label("com.jeqqi.desktop",&args).is_err());assert!(label("com.jeqqi.desktop.dev",&args).unwrap().is_some());
        assert_eq!(label("com.jeqqi.desktop",&["jeqqi.exe".into()]).unwrap(),None);
    }
    #[test] fn acceptance_build_requires_its_exact_disposable_arguments(){for scenario in SCENARIOS{let args=vec!["acceptance.exe".into(),"--jeqqi-qual-profile".into(),format!("review-{scenario}")];assert!(acceptance_label(Some("review"),"com.jeqqi.desktop.dev",&args).is_ok());assert!(acceptance_label(Some("review"),"com.jeqqi.desktop",&args).is_err());}assert!(acceptance_label(Some("review"),"com.jeqqi.desktop.dev",&["acceptance.exe".into()]).is_err());assert!(acceptance_label(Some("review"),"com.jeqqi.desktop.dev",&["acceptance.exe".into(),"--jeqqi-qual-profile".into(),"ordinary-dev".into()]).is_err());}
    #[test] fn acceptance_seed_rejects_account_keys_and_profile_mismatches(){let seed=serde_json::json!({"version":1,"profile":"review-new","entries":{"jeqqi.timerState":"{}"}});assert!(seed_script(&seed,"review-new").unwrap().contains("localStorage.length!==0"));assert!(seed_script(&seed,"review-pause").is_err());let mut secret=seed;secret["entries"]["refreshToken"]=serde_json::json!("synthetic");assert!(seed_script(&secret,"review-new").is_err());}
    #[test] fn acceptance_directory_must_exist_and_cannot_be_a_file(){let temporary=tempfile::tempdir().unwrap();let parent=temporary.path().join("profiles");std::fs::create_dir(&parent).unwrap();let directory=parent.join("review-new");assert!(safe_root(&directory).is_err());std::fs::create_dir(&directory).unwrap();assert!(safe_root(&directory).is_ok());std::fs::remove_dir(&directory).unwrap();std::fs::write(&directory,b"synthetic").unwrap();assert!(safe_root(&directory).is_err());}
}
