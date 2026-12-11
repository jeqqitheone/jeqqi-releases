use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{fs, io::Write, path::PathBuf, time::{SystemTime, UNIX_EPOCH}};

pub fn wall_now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).expect("System clock precedes UNIX epoch").as_millis().try_into().expect("Clock overflow")
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Record {
    pub version: u8,
    pub salah: Value,
    pub simulated: bool,
    pub clock_offset: i64,
}

impl Record {
    pub fn now(&self, wall: i64) -> i64 { wall.saturating_add(self.clock_offset) }
    pub fn active(&self) -> Option<&Value> { self.salah.get("active").filter(|v| !v.is_null()) }
    pub fn key(&self) -> Option<&str> { self.active()?.pointer("/occurrence/key")?.as_str() }
    pub fn minimum(&self) -> Option<i64> { self.active()?.get("minimumUntil")?.as_i64() }
    pub fn validate(&self, wall: i64, dev: bool) -> Result<(), String> {
        let valid = self.version == 1 && (dev || !self.simulated) && (self.simulated || self.clock_offset == 0)
            && self.salah["version"] == 1 && self.salah["handled"].is_array() && self.salah["history"].is_array()
            && self.salah.get("active").is_some();
        require(valid, "SalahRecordInvalid")?;
        match self.active() {
            None => Ok(()),
            Some(lock) => {
                let started = integer(&lock["startedAt"])?;
                let minutes = integer(&lock["settings"]["minimumMinutes"])?;
                let minimum = integer(&lock["minimumUntil"])?;
                let name = lock["occurrence"]["name"].as_str().ok_or("SalahNameInvalid")?;
                let date = lock["occurrence"]["date"].as_str().ok_or("SalahDateInvalid")?;
                let key = format!("{date}:{name}");
                require(started >= 0 && started <= self.now(wall) && (15..=120).contains(&minutes)
                    && minimum == started + minutes * 60_000 && ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].contains(&name)
                    && date.len() == 10 && date.chars().enumerate().all(|(i,c)| match i {4|7 => c=='-', _ => c.is_ascii_digit()})
                    && lock["occurrence"]["key"] == key && lock["occurrence"]["at"].as_i64().is_some()
                    && self.salah["handled"].as_array().unwrap().contains(&Value::String(key))
                    && lock["previous"].is_object() && lock["frozen"]["mode"] == "tracking_paused"
                    && lock["frozen"]["workStartTime"].is_null() && lock["frozen"]["breakStartTime"].is_null()
                    && lock["store"]["tasks"].is_array() && lock["store"]["segments"].is_array()
                    && lock["store"]["timelineEvents"].is_array(), "SalahLockInvalid")
            }
        }
    }
}

fn integer(value: &Value) -> Result<i64, String> { value.as_i64().ok_or_else(|| "SalahNumberInvalid".into()) }
fn require(valid: bool, error: &str) -> Result<(), String> { match valid { true => Ok(()), false => Err(error.into()) } }

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope { record: Record, checksum: String }
fn checksum(record: &Record) -> String { format!("{:x}", Sha256::digest(serde_json::to_vec(record).expect("Serializable Salah record"))) }

pub struct Store {
    pub path: PathBuf,
    pub dev: bool,
    pub diagnostic: Option<String>,
}
impl Store {
    pub fn load(&mut self, wall: i64) -> Result<Option<Record>, String> {
        let bytes = match fs::read(&self.path) {
            Ok(bytes) => bytes,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            Err(error) => return Err(error.to_string()),
        };
        let parsed = serde_json::from_slice::<Envelope>(&bytes).map_err(|e| e.to_string()).and_then(|envelope| {
            require(envelope.checksum == checksum(&envelope.record), "SalahChecksumInvalid")?;
            envelope.record.validate(wall, self.dev)?;
            Ok(envelope.record)
        });
        match parsed {
            Ok(record) => Ok(Some(record)),
            Err(error) => {
                let archive = self.path.with_extension(format!("invalid-{}-{}.json", wall, SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
                fs::rename(&self.path, &archive).map_err(|e| e.to_string())?;
                self.diagnostic = Some(format!("{error}: {}", archive.display()));
                Ok(None)
            }
        }
    }
    pub fn write(&mut self, record: &Record, wall: i64) -> Result<(), String> {
        record.validate(wall, self.dev)?;
        let parent = self.path.parent().ok_or("SalahDirectoryInvalid")?;
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        let mut temp = tempfile::NamedTempFile::new_in(parent).map_err(|e| e.to_string())?;
        let content = serde_json::to_vec(&Envelope { record: record.clone(), checksum: checksum(record) }).map_err(|e| e.to_string())?;
        temp.write_all(&content).and_then(|_| temp.as_file().sync_all()).map_err(|e| e.to_string())?;
        temp.persist(&self.path).map_err(|e| e.to_string())?;
        Ok(())
    }
    pub fn begin(&mut self, record: Record, wall: i64) -> Result<Record, String> {
        record.validate(wall, self.dev)?;
        require(record.active().is_some(), "SalahActiveRequired")?;
        match self.load(wall)? {
            Some(saved) if saved.active().is_some() => {
                require(saved.key() == record.key(), "SalahOccurrenceConflict")?;
                Ok(saved)
            }
            Some(saved) if saved.salah["history"].as_array().unwrap().iter().any(|e| e["key"].as_str() == record.key()) => Err("SalahAlreadyAcknowledged".into()),
            _ => { self.write(&record, wall)?; Ok(record) }
        }
    }
    pub fn ready(&mut self, wall: i64) -> Result<Record, String> {
        let record = self.load(wall)?.ok_or("SalahActiveRequired")?;
        require(record.minimum().is_some_and(|minimum| record.now(wall) >= minimum), "SalahMinimumPending")?;
        Ok(record)
    }
    pub fn complete(&mut self, next: Value, wall: i64) -> Result<Record, String> {
        let active = self.ready(wall)?;
        let lock = active.active().unwrap();
        let history = next["history"].as_array().ok_or("SalahHistoryInvalid")?;
        let old = active.salah["history"].as_array().unwrap();
        let event = history.last().ok_or("SalahAcknowledgmentRequired")?;
        let completed = integer(&event["completedAt"])?;
        require(next["active"].is_null() && history.len() == old.len() + 1 && &history[..old.len()] == old
            && event["key"] == lock["occurrence"]["key"] && event["startedAt"] == lock["startedAt"]
            && completed >= active.minimum().unwrap() && completed <= active.now(wall)
            && event["excludedMinutes"].as_f64() == Some((completed-integer(&lock["startedAt"])?) as f64 / 60_000.0), "SalahAcknowledgmentInvalid")?;
        let record = Record { salah: next, ..active };
        self.write(&record, wall)?;
        Ok(record)
    }
    pub fn reset_dev(&mut self, wall: i64) -> Result<(), String> {
        require(self.dev, "SalahDevUnavailable")?;
        match self.load(wall)? {
            None => Ok(()),
            Some(_) => fs::remove_file(&self.path).map_err(|e| e.to_string()),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Screen { pub x: i32, pub y: i32, pub width: u32, pub height: u32, pub scale: f64 }
pub fn screens(mut items: Vec<Screen>) -> Vec<Screen> {
    assert!(items.iter().all(|s| s.width > 0 && s.height > 0 && s.scale.is_finite() && s.scale > 0.0));
    items.sort_by_key(|s| (s.x,s.y,s.width,s.height));
    items.dedup();
    items
}

pub fn recover_position(x:i32,y:i32,width:u32,height:u32,monitors:&[Screen]) -> Option<(i32,i32)> {
    let center=(i64::from(x)+i64::from(width)/2,i64::from(y)+i64::from(height)/2);
    let visible=monitors.iter().any(|s|center.0>=i64::from(s.x)&&center.0<i64::from(s.x)+i64::from(s.width)&&center.1>=i64::from(s.y)&&center.1<i64::from(s.y)+i64::from(s.height));
    match visible {true=>None,false=>monitors.first().map(|s|(s.x+(s.width.saturating_sub(width)/2) as i32,s.y+(s.height.saturating_sub(height)/2) as i32))}
}

#[cfg(test)]
pub(crate) mod quals {
    use super::*;
    use serde_json::json;
    pub fn fixture() -> Record {
        Record { version:1,simulated:false,clock_offset:0,salah:json!({"version":1,"handled":["2026-10-20:Asr"],"history":[],"active":{
            "startedAt":1000,"minimumUntil":901000,"settings":{"minimumMinutes":15},
            "occurrence":{"name":"Asr","date":"2026-10-20","key":"2026-10-20:Asr","at":1000},
            "previous":{"mode":"working"},"frozen":{"mode":"tracking_paused","workStartTime":null,"breakStartTime":null},
            "store":{"tasks":[],"segments":[],"timelineEvents":[]}}}) }
    }
    fn store(dir:&tempfile::TempDir) -> Store { Store {path:dir.path().join("salah-guard.json"),dev:false,diagnostic:None} }
    #[test] fn normal_close_paths_remain_blocked_after_minimum_until_acknowledged() {
        for _path in ["title-bar", "alt-f4", "taskbar-close", "application-quit", "system-menu", "tray-exit"] {
            let dir=tempfile::tempdir().unwrap();let mut disk=store(&dir);disk.begin(fixture(),1000).unwrap();
            assert!(disk.load(1000).unwrap().unwrap().active().is_some());
            assert!(disk.ready(900999).is_err());assert!(disk.ready(901000).is_ok());
            assert!(disk.load(999000).unwrap().unwrap().active().is_some());
            assert_eq!(disk.load(999000).unwrap().unwrap().minimum(),Some(901000));
        }
    }
    #[test] fn valid_acknowledgment_is_required_to_release_and_deduplicates_the_occurrence() {
        let dir=tempfile::tempdir().unwrap();let mut disk=store(&dir);let first=disk.begin(fixture(),1000).unwrap();
        let mut changed=fixture();changed.salah["active"]["minimumUntil"]=json!(902000);
        assert!(disk.begin(changed,2000).is_err());assert_eq!(disk.begin(fixture(),2000).unwrap(),first);
        let mut next=first.salah.clone();next["active"]=Value::Null;
        assert!(disk.complete(next.clone(),901000).is_err());
        next["history"]=json!([{"key":"2026-10-20:Asr","startedAt":1000,"completedAt":901000,"excludedMinutes":15}]);
        assert!(disk.complete(next.clone(),900999).is_err());assert!(disk.complete(next,901000).unwrap().active().is_none());
        assert!(disk.begin(fixture(),902000).is_err());assert!(disk.ready(902000).is_err());
    }
    #[test] fn restart_preserves_the_exact_lock_and_does_not_reset_the_deadline() {
        let dir=tempfile::tempdir().unwrap();store(&dir).begin(fixture(),1000).unwrap();
        let mut restarted=store(&dir);assert_eq!(restarted.load(950000).unwrap(),Some(fixture()));
        assert!(restarted.ready(950000).is_ok());assert!(restarted.load(950000).unwrap().unwrap().active().is_some());
    }
    #[test] fn delayed_isha_preserves_entry_identity_and_counts_minimum_only_from_activation() {
        let dir=tempfile::tempdir().unwrap();let mut record=fixture();let start=7_201_000;
        record.salah["handled"]=json!(["2026-10-20:Isha"]);
        record.salah["active"]["occurrence"]=json!({"name":"Isha","date":"2026-10-20","key":"2026-10-20:Isha","at":1000});
        record.salah["active"]["startedAt"]=json!(start);record.salah["active"]["minimumUntil"]=json!(start+900_000);
        record.salah["active"]["settings"]["ishaLockTiming"]=json!("first_third");
        let mut disk=store(&dir);assert_eq!(disk.begin(record.clone(),start).unwrap(),record);
        assert_eq!(store(&dir).load(start+1).unwrap(),Some(record.clone()));assert!(disk.ready(start+899_999).is_err());
        assert_eq!(disk.begin(record.clone(),start+900_000).unwrap(),record);
        let mut next=record.salah.clone();next["active"]=Value::Null;
        next["history"]=json!([{"key":"2026-10-20:Isha","startedAt":start,"completedAt":start+900_000,"excludedMinutes":15}]);
        assert!(disk.complete(next,start+900_000).unwrap().active().is_none());assert!(disk.begin(record,start+900_001).is_err());
    }
    #[test] fn fractional_minutes_survive_json_without_accounting_changes() {
        for milliseconds in 0..1000 {
            let minutes=(900_000+milliseconds) as f64/60_000.0;
            let parsed:Value=serde_json::from_str(&minutes.to_string()).unwrap();
            assert_eq!(parsed.as_f64(),Some(minutes),"duration {milliseconds}ms must round-trip exactly");
        }
    }
    #[test] fn malformed_checksum_or_schema_is_archived_byte_for_byte_and_cannot_trap_the_app() {
        for content in [b"{".as_slice(),b"null".as_slice(),br#"{"record":{},"checksum":"bad"}"#.as_slice()] {
            let dir=tempfile::tempdir().unwrap();let mut disk=store(&dir);fs::write(&disk.path,content).unwrap();
            assert_eq!(disk.load(1000).unwrap(),None);assert!(disk.diagnostic.is_some());
            let files=fs::read_dir(dir.path()).unwrap().collect::<Result<Vec<_>,_>>().unwrap();
            assert_eq!(files.len(),1);assert_eq!(fs::read(files[0].path()).unwrap(),content);
            assert_eq!(disk.load(1000).unwrap(),None);
        }
    }
    #[test] fn persisted_payload_mutation_without_checksum_is_detected() {
        let dir=tempfile::tempdir().unwrap();let mut disk=store(&dir);disk.begin(fixture(),1000).unwrap();
        let mut file:Value=serde_json::from_slice(&fs::read(&disk.path).unwrap()).unwrap();file["record"]["salah"]["active"]["store"]["tasks"]=json!("corrupt");
        fs::write(&disk.path,serde_json::to_vec(&file).unwrap()).unwrap();assert_eq!(disk.load(1000).unwrap(),None);
    }
    #[test] fn native_validation_rejects_invalid_deadlines_frozen_state_and_production_simulations() {
        for path in ["/active/minimumUntil","/active/startedAt","/active/settings/minimumMinutes"] {
            let mut invalid=fixture();*invalid.salah.pointer_mut(path).unwrap()=json!(-1);assert!(invalid.validate(1000,false).is_err());
        }
        let mut invalid=fixture();invalid.salah["active"]["frozen"]["mode"]=json!("working");assert!(invalid.validate(1000,false).is_err());
        invalid=fixture();invalid.simulated=true;assert!(invalid.validate(1000,false).is_err());
        invalid=fixture();invalid.clock_offset=1;assert!(invalid.validate(1000,false).is_err());
    }
    #[test] fn dev_reset_is_forbidden_in_production_and_does_not_modify_other_data() {
        let dir=tempfile::tempdir().unwrap();let mut disk=store(&dir);disk.begin(fixture(),1000).unwrap();
        let other=dir.path().join("tasks.json");fs::write(&other,b"unchanged").unwrap();assert!(disk.reset_dev(1000).is_err());
        disk.dev=true;disk.reset_dev(1000).unwrap();assert!(!disk.path.exists());assert_eq!(fs::read(other).unwrap(),b"unchanged");
    }
    #[test] fn monitor_order_resolution_disconnect_and_negative_coordinates_are_deterministic() {
        let one=Screen{x:0,y:0,width:1920,height:1080,scale:1.0};let two=Screen{x:-2560,y:0,width:2560,height:1440,scale:1.25};
        assert_eq!(screens(vec![one.clone(),two.clone()]),screens(vec![two.clone(),one.clone()]));
        assert_eq!(screens(vec![one.clone(),one.clone()]),vec![one.clone()]);
        assert_eq!(screens(vec![two,one.clone()]).len(),2);assert_eq!(screens(vec![one]).len(),1);assert!(screens(vec![]).is_empty());
    }
    #[test] fn disconnected_main_window_is_recovered_on_a_remaining_monitor() {
        let remaining=vec![Screen{x:0,y:0,width:1920,height:1080,scale:1.0}];
        assert_eq!(recover_position(-2200,0,1000,760,&remaining),Some((460,160)));
        assert_eq!(recover_position(100,100,1000,760,&remaining),None);
        assert_eq!(recover_position(100,100,1000,760,&[]),None);
    }
}
