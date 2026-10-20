use tauri::utils::config::AppDirectoriesOverride;

pub fn label(identifier:&str,args:&[String]) -> Result<Option<&'static str>,String> {
    let requested=args.iter().any(|arg|arg=="--jeqqi-qual-profile");
    match (requested,identifier) {
        (false,_)=>Ok(None),
        (true,"com.jeqqi.desktop.dev")=>Ok(Some("--jeqqi-qual-profile")),
        _=>Err("QualificationDevRequired".into()),
    }
}
pub fn apply(context:&mut tauri::Context<tauri::Wry>,args:Vec<String>) -> Result<(),String> {
    match label(&context.config().identifier,&args)? {
        None=>Ok(()),
        Some(flag)=>{
            let valid=args.len()==3&&args[1]==flag&&!args[2].is_empty()&&args[2].len()<=64&&args[2].bytes().all(|c|c.is_ascii_alphanumeric()||c==b'-'||c==b'_');
            match valid {true=>(),false=>return Err("QualificationLabelInvalid".into())}
            let root=std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("target/qualification-profiles").join(&args[2]);
            context.config_mut().app.app_directories_override=Some(AppDirectoriesOverride::Root(root));
            Ok(())
        }
    }
}
#[cfg(test)]
mod quals {
    use super::*;
    #[test] fn qualification_override_is_impossible_in_production() {
        let args=vec!["jeqqi.exe".into(),"--jeqqi-qual-profile".into(),"native-salah".into()];
        assert!(label("com.jeqqi.desktop",&args).is_err());assert!(label("com.jeqqi.desktop.dev",&args).unwrap().is_some());
        assert_eq!(label("com.jeqqi.desktop",&["jeqqi.exe".into()]).unwrap(),None);
    }
}
