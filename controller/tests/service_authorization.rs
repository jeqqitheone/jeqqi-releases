#![cfg(windows)]
use jeqqi_work_protection::{*,enrollment::*,pipe::Message,service::Host};
fn config(root:&std::path::Path,backend:Backend)->Enrollment{
 let install=root.join("install");let image=|name:&str|Image{path:install.join(name),sha256:"a".repeat(64)};
 Enrollment{version:1,service_name:SERVICE_NAME.into(),service_sid:"S-1-5-80-11-22-33-44-55".into(),install_root:install.clone(),data_root:root.join("data"),controller:image("controller.exe"),client:Peer{image:image("client.exe"),sid:"S-1-5-21-11-22-33-1001".into()},recovery:Peer{image:image("recovery.exe"),sid:"S-1-5-21-11-22-33-1002".into()},cli:Image{path:root.join("vendor/Cold Turkey Blocker.exe"),sha256:"b".repeat(64)},block_name:"Synthetic designated block".into(),recovery_public_key:"A".repeat(600),recovery_thumbprint:"A".repeat(40),backend,qualification_block:Some("JEQQI Qualification Disposable".into()),access_policy:None}
}
fn host(backend:Backend)->(tempfile::TempDir,Host){let root=tempfile::tempdir().unwrap();std::fs::create_dir(root.path().join("data")).unwrap();let h=Host::open(config(root.path(),backend)).unwrap();(root,h)}
fn observation(sequence:u64,mode:Mode,at:u64)->Request{Request{sequence,observed_at:at,observation:Observation{session:Some("synthetic-service-session".into()),mode,boundary:at,ended_at:(mode==Mode::OffDuty).then_some(at),salah:false}}}
#[test] fn standard_client_cannot_provision_activate_probe_or_recover_a_service(){
 let (_root,mut h)=host(Backend::Mock);let before=h.controller.state.clone();
 for message in [Message::Provision{},Message::Activate{},Message::Probe{id:"synthetic-incident-qualification".into(),blocked:false},Message::TargetProbe{id:"synthetic-incident-qualification".into(),index:0,blocked:true},Message::Recovery{id:"synthetic-incident-qualification".into(),complete:true}]{assert!(h.dispatch(message,true,false,1000).is_err());}
 assert_eq!(h.controller.state,before);
}
#[test] fn inactive_real_service_does_not_observe_or_execute_before_recovery_and_owner_approval(){
 let (root,mut h)=host(Backend::Real);assert!(h.dispatch(Message::Observe{request:observation(1,Mode::Working,1000)},true,false,1000).is_err());
 let status=h.dispatch(Message::Status{},true,false,1000).unwrap();assert!(status.error.unwrap().contains("activation"));assert_eq!(h.controller.state.applied,None);
 assert!(h.dispatch(Message::Provision{},false,true,1000).is_err());assert!(!root.path().join("data/vault.json").exists());
}
#[test] fn mock_service_transitions_and_restarts_preserve_sequence_and_never_upgrade_mock_receipts_to_real(){
 let (root,mut h)=host(Backend::Mock);
 for(i,mode)in [Mode::Working,Mode::Breaking,Mode::TrackingPaused,Mode::Paused,Mode::OffDuty].into_iter().enumerate(){let at=1000+i as u64*1000;let response=h.dispatch(Message::Observe{request:observation(i as u64+1,mode,at)},true,false,at).unwrap();assert!(response.mock);}
 let before=h.controller.state.clone();drop(h);let mut restarted=Host::open(config(root.path(),Backend::Mock)).unwrap();restarted.tick(50_000).unwrap();assert_eq!(before,restarted.controller.state);
 let real=Host::open(config(root.path(),Backend::Real)).unwrap();assert_eq!(real.controller.state.sequence,0);assert_eq!(real.controller.state.applied,None);
}
#[test] fn a_recovery_client_cannot_forge_an_ordinary_session_observation(){let (_root,mut h)=host(Backend::Mock);assert!(h.dispatch(Message::Observe{request:observation(1,Mode::Working,1000)},false,true,1000).is_err());assert_eq!(h.controller.state.sequence,0);}
#[test] fn role_collisions_and_device_targets_fail_enrollment_before_any_state_file_is_opened(){let root=tempfile::tempdir().unwrap();let mut c=config(root.path(),Backend::Mock);c.recovery.sid=c.client.sid.clone();assert!(c.validate().is_err());let mut c=config(root.path(),Backend::Mock);c.block_name="Frozen Turkey".into();assert!(c.validate().is_err());let mut c=config(root.path(),Backend::Mock);c.qualification_block=Some("Unrelated block".into());assert!(c.validate().is_err());}
#[test] fn selective_service_binds_its_policy_and_rejects_legacy_or_unauthorized_publishers(){
 use access::*;
 let root=tempfile::tempdir().unwrap();std::fs::create_dir(root.path().join("data")).unwrap();let mut c=config(root.path(),Backend::Mock);let legacy=c.fingerprint().unwrap();
 c.access_policy=Some(Policy{version:1,youtube_block:"Synthetic YouTube".into(),recreation_block:Some("Synthetic games".into()),meals:true,free_youtube:false,free_recreation:false,free_general:false,off_duty:[true;3],allow_break:true,meal_minutes:60,free_minutes:120,meal_daily_minutes:120,free_daily_minutes:180,disjoint_reviewed:true});assert_ne!(c.fingerprint().unwrap(),legacy);
 let mut h=Host::open(c).unwrap();let plan=Plan::new(vec![Window{id:"2026-11-06:lunch".into(),kind:Kind::Lunch,start:1000,end:100000,youtube:true}]);
 for (client,recovery) in [(false,false),(false,true)]{assert!(h.dispatch(Message::Plan{plan:plan.clone()},client,recovery,1000).is_err());}
 assert!(h.dispatch(Message::Observe{request:observation(1,Mode::Breaking,1000)},true,false,1000).is_err());
 h.dispatch(Message::Plan{plan:plan.clone()},true,false,1000).unwrap();let frame=Frame{request:observation(1,Mode::TrackingPaused,1000),revision:plan.revision,active:Some("2026-11-06:lunch".into())};
 assert!(h.dispatch(Message::Access{frame:frame.clone()},false,true,1000).is_err());let response=h.dispatch(Message::Access{frame},true,false,1000).unwrap();assert!(response.mock);assert_eq!(response.access.unwrap().targets.iter().map(|t|t.desired).collect::<Vec<_>>(),vec![true,false,true]);
}
#[test] fn legacy_enrollment_fingerprint_does_not_gain_an_absent_optional_policy(){let root=tempfile::tempdir().unwrap();let config=config(root.path(),Backend::Mock);let bytes=serde_json::to_vec(&config).unwrap();assert!(!String::from_utf8_lossy(&bytes).contains("accessPolicy"));assert_eq!(hash(&bytes),config.fingerprint().unwrap());}
#[test] fn managed_qualification_cannot_run_before_independent_recovery_and_never_accepts_an_unknown_target(){
 let (root,mut h)=host(Backend::Real);h.config.access_policy=Some(serde_json::from_str(include_str!("../examples/access-policy.json")).unwrap());
 for index in [0,99]{assert!(h.dispatch(Message::TargetProbe{id:"synthetic-managed-qualification".into(),index,blocked:true},false,true,1000).is_err());}
 assert!(!std::fs::read_dir(root.path().join("data")).unwrap().any(|e|e.unwrap().file_name().to_string_lossy().starts_with("managed-probe-")));assert_eq!(h.controller.state.applied,None);
}
