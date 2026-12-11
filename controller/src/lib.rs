//! Work protection has its own journal. It never reads or writes productivity accounting.
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{fs, io::Write, path::{Path, PathBuf}};

pub mod secret;
pub mod cold_turkey;
pub mod enrollment;
pub mod access;
pub mod group;
#[cfg(windows)] pub mod native;
#[cfg(windows)] mod acl;
#[cfg(windows)] pub mod vault;
#[cfg(windows)] pub mod service;
#[cfg(windows)] pub mod client;
#[cfg(windows)] pub mod pipe;

pub const LEASE_MS: u64 = 60_000;
pub const RECOVERY_DELAY_MS: u64 = 15 * 60_000;
pub const MAX_JOURNAL: usize = 4 * 1024 * 1024;
const MAX_SAFE_INTEGER:u64=9_007_199_254_740_991;
pub const MOCK_PIPE: &str = r"\\.\pipe\JEQQI.WorkProtection.Mock.v1";
pub type Result<T> = std::result::Result<T, String>;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all="snake_case")]
pub enum Mode { Idle, Working, Breaking, Paused, TrackingPaused, OffDuty }
impl Mode {
    pub fn blocked(self) -> bool { matches!(self, Self::Working | Self::Paused | Self::TrackingPaused) }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields, rename_all="camelCase")]
pub struct Observation {
    pub session: Option<String>, pub mode: Mode, pub boundary: u64,
    pub ended_at: Option<u64>, pub salah: bool,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields, rename_all="camelCase")]
pub struct Request { pub sequence: u64, pub observed_at: u64, pub observation: Observation }
impl Request {
    fn validate(&self)->Result<()> {
        require(self.sequence>0&&self.sequence<=MAX_SAFE_INTEGER&&self.observed_at<=MAX_SAFE_INTEGER&&self.observation.boundary<=self.observed_at&&self.observation.ended_at.is_none_or(|at|at<=self.observed_at),"Invalid controller observation timestamps")?;
        require(self.observation.session.as_ref().is_none_or(|s|!s.is_empty()&&s.len()<=160&&!s.chars().any(char::is_control)),"Invalid session identity")?;
        require(matches!(self.observation.mode,Mode::Idle|Mode::OffDuty)||self.observation.session.is_some(),"Session identity required")
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all="snake_case")]
pub enum Outcome { Queued, Applied, Deferred, Uncertain, Recovered }
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields, rename_all="camelCase")]
pub struct Entry { pub id: u64, pub at: u64, pub blocked: bool, pub outcome: Outcome, pub code: String }

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields, rename_all="camelCase")]
pub struct Recovery { pub id: String, pub requested_at: u64, pub completed: bool }

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields, rename_all="camelCase")]
pub struct State {
    pub version: u32, pub block_name: String, pub sequence: u64,
    pub last: Option<Request>, pub lease_until: u64, pub desired: bool,
    pub applied: Option<bool>, pub pending: bool, pub uncertain: bool,
    pub recovery: Option<Recovery>, pub audit: Vec<Entry>,
}

#[derive(Clone,Debug,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct Status {
    pub block_name:String, pub sequence:u64, pub desired:bool, pub applied:Option<bool>,
    pub pending:bool, pub uncertain:bool, pub code:Option<String>, pub audit_count:usize,
}
impl From<&State> for Status {
    fn from(s:&State)->Self {Self {block_name:s.block_name.clone(),sequence:s.sequence,desired:s.desired,applied:s.applied,pending:s.pending,uncertain:s.uncertain,
        code:s.audit.last().map(|e|e.code.clone()),audit_count:s.audit.len()}}
}

fn require(ok: bool, message: &str) -> Result<()> { match ok { true=>Ok(()), false=>Err(message.into()) } }
pub fn valid_block(name: &str) -> bool {
    !name.is_empty() && name.encode_utf16().count() <= 120 && name.trim() == name && !name.starts_with('-')
        && !name.chars().any(|c| c.is_control() || c == '"' || c == '\\')
}

impl State {
    pub fn new(block_name: String) -> Result<Self> {
        require(valid_block(&block_name), "Invalid protected block name")?;
        Ok(Self { version:1, block_name, sequence:0, last:None, lease_until:0, desired:true,
            applied:None, pending:false, uncertain:false, recovery:None, audit:vec![] })
    }
    pub fn validate(&self) -> Result<()> {
        require(self.version == 1 && valid_block(&self.block_name), "Invalid controller journal schema")?;
        require(self.audit.len() < 10_000, "Controller audit requires owner archival")?;
        require(self.audit.iter().all(|e|!e.code.is_empty()&&e.code.len()<=80&&e.code.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'_')), "Invalid sanitized controller diagnostic code")?;
        require(self.audit.iter().enumerate().all(|(i,e)| e.id == i as u64 + 1), "Invalid controller audit sequence")?;
        require(self.last.as_ref().map_or(self.sequence == 0, |r| r.sequence == self.sequence), "Controller sequence mismatch")?;
        self.last.as_ref().map_or(Ok(()),Request::validate)
    }
    fn record(&mut self, now:u64, outcome:Outcome, code:&str) {
        self.audit.push(Entry { id:self.audit.len() as u64+1, at:now, blocked:self.desired, outcome, code:code.into() });
    }
    pub fn observe(&mut self, request:Request, now:u64) -> Result<bool> {
        self.validate()?;
        request.validate()?;
        require(self.recovery.as_ref().is_none_or(|r| !r.completed), "Recovery requires owner reactivation")?;
        require(request.observed_at <= now && now-request.observed_at <= 10_000, "Stale controller observation")?;
        require(request.observation.boundary <= request.observed_at, "Future session boundary")?;
        if request.sequence == self.sequence {
            require(self.last.as_ref() == Some(&request), "Sequence reused with different content")?;
            return Ok(false);
        }
        require(request.sequence == self.sequence+1, "Out-of-order controller observation")?;
        let next=&request.observation;
        if let Some(previous)=&self.last {
            let old=&previous.observation;
            let same=old.session==next.session;
            require(!next.salah || old.salah || same, "Salah cannot change session identity")?;
            require(!old.salah || next.salah || same && next.mode==old.mode, "Salah resume must retain the session and mode")?;
            require(request.observed_at >= previous.observed_at, "Observation clock moved backwards")?;
            if next.mode == Mode::Breaking && !next.salah {
                require(same && !matches!(old.mode,Mode::Idle|Mode::OffDuty) && (!old.salah || old.mode==Mode::Breaking),
                    "Break requires the running session transition")?;
                require(old.mode != Mode::Breaking || old.salah || next.boundary == old.boundary,
                    "Repeated Break cannot extend its authorization")?;
            }
            if matches!(next.mode,Mode::Idle|Mode::OffDuty) && !matches!(old.mode,Mode::Idle|Mode::OffDuty) {
                require(same && next.mode==Mode::OffDuty && next.ended_at.is_some_and(|at| at>=old.boundary && at<=request.observed_at),
                    "Off Duty requires the session end record")?;
            }
            require(same || next.mode==Mode::Working && matches!(old.mode,Mode::Idle|Mode::OffDuty), "Unauthorized session replacement")?;
        } else {
            // A fresh journal cannot bootstrap an unlock from an unaudited Break.
            require(next.mode!=Mode::Breaking && !next.salah, "Resume Work before enrolling protection")?;
        }
        let blocked=next.salah || next.mode.blocked();
        let changed=self.last.as_ref().is_none_or(|old| old.observation!=*next);
        self.sequence=request.sequence; self.last=Some(request); self.lease_until=now+LEASE_MS;
        self.desired=blocked;
        if changed {
            self.record(now,Outcome::Queued,"session_transition");
        }
        Ok(changed)
    }
    pub fn tick(&mut self, now:u64) {
        let expired=self.last.as_ref().is_some_and(|r| r.observation.mode==Mode::Breaking) && now>=self.lease_until;
        if expired && !self.desired {
            self.desired=true; self.record(now,Outcome::Queued,"break_connection_expired");
        }
    }
    pub fn request_recovery(&mut self, administrator:bool, id:&str, now:u64) -> Result<()> {
        require(administrator && id.len()>=16 && id.len()<=80 && id.chars().all(|c| c.is_ascii_alphanumeric()||c=='-'), "Recovery authorization denied")?;
        require(self.recovery.is_none(), "A recovery request already exists")?;
        self.recovery=Some(Recovery { id:id.into(), requested_at:now, completed:false });
        self.record(now,Outcome::Queued,"owner_recovery_requested"); Ok(())
    }
    pub fn complete_recovery(&mut self, administrator:bool, id:&str, now:u64) -> Result<()> {
        let r=self.recovery.as_ref().ok_or("No recovery request")?;
        require(administrator && r.id==id && !r.completed && now>=r.requested_at.saturating_add(RECOVERY_DELAY_MS), "Recovery authorization denied")?;
        self.recovery.as_mut().unwrap().completed=true;
        self.desired=false; self.uncertain=false; self.pending=false;
        self.record(now,Outcome::Recovered,"owner_recovery_authorized"); Ok(())
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Receipt { Applied, UiOpen, Unavailable, Rejected, Unknown, UnsafeEnvironment }
pub trait Adapter {
    fn execute(&mut self, block:&str, blocked:bool) -> Receipt;
    fn is_mock(&self)->bool{true}
    fn applied_code(&self)->&'static str{"mock_process_exit_zero"}
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope { sha256:String, state:State }
pub struct Journal { path:PathBuf }
impl Journal {
    pub fn new(path:PathBuf) -> Result<Self> { require(path.is_absolute(),"Controller journal path must be absolute")?; Ok(Self{path}) }
    pub fn load(&self) -> Result<State> {
        require(fs::metadata(&self.path).map_err(|_|"Controller journal unavailable")?.len()<=MAX_JOURNAL as u64,"Controller journal too large")?;
        let envelope:Envelope=serde_json::from_slice(&fs::read(&self.path).map_err(|_|"Controller journal read failed")?).map_err(|_|"Malformed controller journal")?;
        let bytes=serde_json::to_vec(&envelope.state).map_err(|_|"Controller journal serialization failed")?;
        require(format!("{:x}",Sha256::digest(&bytes))==envelope.sha256,"Controller journal checksum mismatch")?;
        envelope.state.validate()?;
        Ok(envelope.state)
    }
    pub fn exists(&self) -> bool { self.path.exists() }
    pub fn save(&self, state:&State) -> Result<()> {
        state.validate()?;
        let bytes=serde_json::to_vec(state).map_err(|_|"Controller journal serialization failed")?;
        let envelope=Envelope { sha256:format!("{:x}",Sha256::digest(&bytes)), state:state.clone() };
        let data=serde_json::to_vec(&envelope).map_err(|_|"Controller journal serialization failed")?;
        require(data.len()<=MAX_JOURNAL,"Controller journal too large")?;
        let mut temp=tempfile::NamedTempFile::new_in(self.path.parent().ok_or("Controller journal directory missing")?).map_err(|_|"Controller journal staging failed")?;
        temp.write_all(&data).and_then(|_|temp.as_file().sync_all()).map_err(|_|"Controller journal flush failed")?;
        temp.persist(&self.path).map_err(|_|"Controller journal commit failed")?;
        Ok(())
    }
}

pub struct Controller<A:Adapter> { pub state:State, pub adapter:A, journal:Journal, retry_at:u64 }
impl<A:Adapter> Controller<A> {
    pub fn open(journal:Journal, block:String, adapter:A) -> Result<Self> {
        let mut state=match journal.exists() { true=>journal.load()?, false=>State::new(block.clone())? };
        require(state.block_name==block,"Protected block cannot be changed through the controller")?;
        // A crash between dispatch and commit is an unknown external outcome, never a successful unlock.
        state.uncertain|=state.pending;
        journal.save(&state)?;
        Ok(Self { state, adapter, journal, retry_at:0 })
    }
    pub fn observe(&mut self, request:Request, now:u64) -> Result<()> {
        let mut next=self.state.clone(); next.observe(request,now)?;
        self.journal.save(&next)?; self.state=next; self.reconcile(now)
    }
    pub fn tick(&mut self, now:u64) -> Result<()> {
        let mut next=self.state.clone(); next.tick(now);
        if next!=self.state { self.journal.save(&next)?; self.state=next; }
        self.reconcile(now)
    }
    pub fn recovery(&mut self, administrator:bool, id:&str, complete:bool, now:u64) -> Result<()> {
        let mut next=self.state.clone();
        match complete { true=>next.complete_recovery(administrator,id,now)?, false=>next.request_recovery(administrator,id,now)? };
        self.journal.save(&next)?; self.state=next; self.reconcile(now)
    }
    pub(crate) fn persist_scope(&mut self, state:State) -> Result<()> {
        self.journal.save(&state)?; self.state=state; Ok(())
    }
    pub(crate) fn reconcile(&mut self, now:u64) -> Result<()> {
        if self.state.last.is_none() && self.state.recovery.is_none() || self.state.uncertain || self.state.applied==Some(self.state.desired) || now<self.retry_at { return Ok(()); }
        self.state.pending=true; self.journal.save(&self.state)?;
        let receipt=self.adapter.execute(&self.state.block_name,self.state.desired);
        self.state.pending=false;
        let (outcome,code)=match receipt {
            Receipt::Applied=>{self.state.applied=Some(self.state.desired);(Outcome::Applied,self.adapter.applied_code())},
            Receipt::UiOpen=>(Outcome::Deferred,"interface_open"),
            Receipt::Unavailable=>(Outcome::Deferred,"cli_unavailable"),
            Receipt::Rejected=>(Outcome::Deferred,"command_rejected"),
            Receipt::UnsafeEnvironment=>(Outcome::Deferred,"privacy_review_required"),
            Receipt::Unknown=>{self.state.uncertain=true;(Outcome::Uncertain,"external_outcome_unknown")},
        };
        self.state.record(now,outcome,code); self.retry_at=match receipt {Receipt::Applied=>0,_=>now+5_000};
        // A failed receipt commit leaves the durable pending marker intact for crash recovery.
        self.journal.save(&self.state)
    }
}

pub fn file_hash(path:&Path) -> Result<String> {
    Ok(format!("{:x}",Sha256::digest(fs::read(path).map_err(|_|"Pinned executable read failed")?)))
}
