//! Qualification-only process. It has no Cold Turkey integration or network operations.
fn main(){
 let args:Vec<String>=std::env::args().collect();
 assert!(args.len()==4&&args[1]=="--synthetic-only"&&args[3].starts_with("SYNTHETIC_ONLY_")&&args[3].bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'));
 assert!(std::env::var_os("JEQQI_SYNTHETIC_ENVIRONMENT_MUST_NOT_LEAK").is_none());
 match args[2].as_str(){"ok"=>{},"reject"=>std::process::exit(7),"slow"=>{
  std::thread::sleep(std::time::Duration::from_millis(200));
  let path=std::env::temp_dir().join(format!("{}.completed",args[3]));let mut file=std::fs::OpenOptions::new().write(true).create_new(true).open(path).unwrap();
  use std::io::Write;file.write_all(b"synthetic_completed_after_timeout").unwrap();file.sync_all().unwrap();
 },_=>std::process::exit(9)}
}
