//! Managed targets share one access transaction; the original per-target command journal remains authoritative.
use crate::{access::{Policy,Plan,Frame,Ledger},enrollment::{hash,bounded_read},require,Adapter,Controller,Journal,Status,Entry,Outcome,Result,MAX_JOURNAL};
use serde::{Serialize,Deserialize};
use std::{path::{Path,PathBuf},io::Write};
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope {sha256:String,ledger:Ledger}
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Report {pub policy:Policy,pub revision:Option<String>,pub active:Option<String>,pub pending:bool,pub recovered:bool,pub grants:usize,pub targets:Vec<Status>,pub logs:Vec<Log>}
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Log {pub block_name:String,pub entry:Entry}
pub struct Group<A:Adapter>{pub ledger:Ledger,pub policy:Policy,pub sides:Vec<Controller<A>>,path:PathBuf}
impl<A:Adapter> Group<A>{
 pub fn open(policy:Policy,general:&str,root:&Path,drivers:Vec<A>)->Result<Self>{
  policy.validate(general)?;let names=policy.names(general);require(drivers.len()+1==names.len(),"Managed target driver count mismatch")?;
  let path=root.join("access.json");
  let ledger=match path.exists(){false=>Ledger::default(),true=>{let envelope:Envelope=serde_json::from_slice(&bounded_read(&path,MAX_JOURNAL)?).map_err(|_|"Invalid access journal")?;require(hash(&serde_json::to_vec(&envelope.ledger).map_err(|_|"Access serialization failed")?)==envelope.sha256,"Access journal checksum mismatch")?;envelope.ledger.validate(&policy)?;envelope.ledger}};
  let sides=names.into_iter().skip(1).zip(drivers).map(|(name,driver)|Controller::open(Journal::new(root.join(format!("target-{}.json",hash(name.as_bytes()))))?,name,driver)).collect::<Result<Vec<_>>>()?;
  let group=Self{ledger,policy,sides,path};group.save()?;Ok(group)
 }
 fn save(&self)->Result<()>{
  self.ledger.validate(&self.policy)?;let bytes=serde_json::to_vec(&self.ledger).map_err(|_|"Access serialization failed")?;
  let data=serde_json::to_vec(&Envelope{sha256:hash(&bytes),ledger:self.ledger.clone()}).map_err(|_|"Access envelope serialization failed")?;require(data.len()<=MAX_JOURNAL,"Access journal requires owner archival")?;
  let mut temp=tempfile::NamedTempFile::new_in(self.path.parent().ok_or("Access journal directory missing")?).map_err(|_|"Access staging failed")?;temp.write_all(&data).and_then(|_|temp.as_file().sync_all()).map_err(|_|"Access journal flush failed")?;temp.persist(&self.path).map_err(|_|"Access journal commit failed")?;Ok(())
 }
 pub fn approve(&mut self,plan:Plan,publisher:bool,general:&mut Controller<A>,now:u64)->Result<()>{let mut next=self.ledger.clone();next.approve(plan,publisher,&self.policy,now)?;self.ledger=next;self.save()?;self.tick(general,now)}
 pub fn observe(&mut self,frame:Frame,general:&mut Controller<A>,now:u64)->Result<()>{
  let mut states=std::iter::once(&*general).chain(self.sides.iter()).map(|c|{let mut s=c.state.clone();s.observe(frame.request.clone(),now)?;Ok(s)}).collect::<Result<Vec<_>>>()?;
  let mut next=self.ledger.clone();let desired=next.accept(frame,&self.policy,now)?;
  self.ledger=next;self.ledger.pending=true;self.save()?;
  for ((c,s),blocked) in std::iter::once(&mut *general).chain(self.sides.iter_mut()).zip(states.drain(..)).zip(desired){let mut s=s;s.desired=blocked;c.persist_scope(s)?;}
  self.reconcile(general,now)?;self.ledger.pending=false;self.save()
 }
 pub fn tick(&mut self,general:&mut Controller<A>,now:u64)->Result<()>{
  if self.ledger.pending {
   for c in std::iter::once(general).chain(self.sides.iter_mut()).filter(|c|!c.state.uncertain){let mut s=c.state.clone();s.uncertain=true;s.record(now,Outcome::Uncertain,"managed_transaction_interrupted");c.persist_scope(s)?;}
   return Ok(());
  }
  if self.ledger.last.is_none()||self.ledger.recovered{return self.reconcile(general,now);}
  let desired=self.ledger.decide(&self.policy,now);
  if std::iter::once(&*general).chain(self.sides.iter()).zip(desired).all(|(c,d)|c.state.desired==d){return self.reconcile(general,now);}
  self.ledger.pending=true;self.save()?;
  for (c,blocked) in std::iter::once(&mut *general).chain(self.sides.iter_mut()).zip(desired){let mut s=c.state.clone();if s.desired!=blocked{s.desired=blocked;s.record(now,Outcome::Queued,"bounded_access_transition");c.persist_scope(s)?;}}
  self.reconcile(general,now)?;self.ledger.pending=false;self.save()
 }
 fn reconcile(&mut self,general:&mut Controller<A>,now:u64)->Result<()>{
  let mut authorized=self.ledger.clone();authorized.pending=false;
  for c in std::iter::once(&mut *general).chain(self.sides.iter_mut()).filter(|c|c.state.desired){c.reconcile(now)?;}
  let restrictive=std::iter::once(&*general).chain(self.sides.iter()).all(|c|!c.state.uncertain&&(!c.state.desired||c.state.applied==Some(true)));
  for (i,c) in std::iter::once(general).chain(self.sides.iter_mut()).enumerate().filter(|(_,c)|!c.state.desired&&restrictive){
   let at=match c.adapter.is_mock(){true=>now,false=>std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|_|"Invalid dispatch clock")?.as_millis() as u64};
   if authorized.recovered||!authorized.decide(&self.policy,at)[i]{c.reconcile(at)?;}
  }Ok(())
 }
 pub fn recovery(&mut self,general:&mut Controller<A>,authorized:bool,id:&str,complete:bool,now:u64)->Result<()>{
  let mut states=std::iter::once(&*general).chain(self.sides.iter()).map(|c|{let mut s=c.state.clone();match complete{true=>s.complete_recovery(authorized,id,now)?,false=>s.request_recovery(authorized,id,now)?};Ok(s)}).collect::<Result<Vec<_>>>()?;
  self.ledger.pending=true;self.save()?;
  for (c,s) in std::iter::once(&mut *general).chain(self.sides.iter_mut()).zip(states.drain(..)){c.persist_scope(s)?;c.reconcile(now)?;}
  self.ledger.recovered=complete;self.ledger.pending=false;self.save()
 }
 pub fn report(&self,general:&Controller<A>)->Report{Report{policy:self.policy.clone(),revision:self.ledger.plan.as_ref().map(|p|p.revision.clone()),active:self.ledger.last.as_ref().and_then(|f|f.active.clone()),pending:self.ledger.pending,recovered:self.ledger.recovered,grants:self.ledger.grants.len(),targets:std::iter::once(general).chain(self.sides.iter()).map(|c|Status::from(&c.state)).collect(),logs:std::iter::once(general).chain(self.sides.iter()).flat_map(|c|c.state.audit.iter().rev().take(4).map(|entry|Log{block_name:c.state.block_name.clone(),entry:entry.clone()})).collect()}}
}
