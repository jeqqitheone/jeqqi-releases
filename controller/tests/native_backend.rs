#![cfg(all(windows,feature="qualification"))]
use jeqqi_work_protection::{native::*,enrollment::Image,file_hash};
#[test] fn real_windows_process_primitive_runs_only_the_synthetic_fixture_and_preserves_exit_status(){
 let path=std::path::PathBuf::from(env!("CARGO_BIN_EXE_jeqqi-cli-fixture"));let image=Image{sha256:file_hash(&path).unwrap(),path};
 unsafe{std::env::set_var("JEQQI_SYNTHETIC_ENVIRONMENT_MUST_NOT_LEAK","synthetic-only");}
 assert_eq!(qualification_process(&image,&["--synthetic-only","ok","SYNTHETIC_ONLY_process_credential"],3000).unwrap(),0);
 assert_eq!(qualification_process(&image,&["--synthetic-only","reject","SYNTHETIC_ONLY_process_credential"],3000).unwrap(),7);
 assert!(qualification_process(&image,&["-start","real","not-allowed"],3000).is_err());
 unsafe{std::env::remove_var("JEQQI_SYNTHETIC_ENVIRONMENT_MUST_NOT_LEAK");}
}
#[test] fn timeout_is_an_unknown_outcome_and_does_not_kill_the_executed_fixture(){
 let path=std::path::PathBuf::from(env!("CARGO_BIN_EXE_jeqqi-cli-fixture"));let image=Image{sha256:file_hash(&path).unwrap(),path};
 let marker=format!("SYNTHETIC_ONLY_completion_{:032x}",rand::random::<u128>());let receipt=std::env::temp_dir().join(format!("{marker}.completed"));
 assert!(!receipt.exists());
 assert!(qualification_process(&image,&["--synthetic-only","slow",&marker],1).unwrap_err().contains("unknown"));
 std::thread::sleep(std::time::Duration::from_secs(1));
 assert_eq!(std::fs::read(&receipt).unwrap(),b"synthetic_completed_after_timeout");std::fs::remove_file(receipt).unwrap();
}
#[test] fn executable_pin_failure_happens_before_any_child_can_start(){let image=Image{path:std::path::PathBuf::from(env!("CARGO_BIN_EXE_jeqqi-cli-fixture")),sha256:"0".repeat(64)};assert!(qualification_process(&image,&["--synthetic-only","ok","SYNTHETIC_ONLY_process_credential"],3000).is_err());}
