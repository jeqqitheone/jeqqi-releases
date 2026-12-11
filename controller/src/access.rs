//! Controller-owned, bounded permissions. This ledger has no wallet or productivity transactions.
use crate::{require,Result,Request,Mode,LEASE_MS,enrollment::{hash,digest},valid_block};
use serde::{Serialize,Deserialize};
const MINUTE:u64=60_000;
fn civil_date(date:&str)->bool {
 let parts=date.split('-').collect::<Vec<_>>();
 match parts.as_slice(){[y,m,d] if y.len()==4&&m.len()==2&&d.len()==2&&parts.iter().all(|s|s.bytes().all(|b|b.is_ascii_digit()))=>{
  match (y.parse::<u32>(),m.parse::<usize>(),d.parse::<u32>()){
   (Ok(y),Ok(m),Ok(d)) if (1900..=2200).contains(&y)&&(1..=12).contains(&m)=>d>=1&&d<=[31,28+u32::from(y%4==0&&(y%100!=0||y%400==0)),31,30,31,30,31,31,30,31,30,31][m-1],_=>false
  }
 },_=>false}
}
#[derive(Clone,Debug,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Policy {
 pub version:u32,pub youtube_block:String,pub recreation_block:Option<String>,pub meals:bool,
 pub free_youtube:bool,pub free_recreation:bool,pub free_general:bool,pub off_duty:[bool;3],pub allow_break:bool,
 pub meal_minutes:u64,pub free_minutes:u64,pub meal_daily_minutes:u64,pub free_daily_minutes:u64,pub disjoint_reviewed:bool,
}
impl Policy {
 pub fn validate(&self,general:&str)->Result<()> {
  let names=std::iter::once(general).chain(std::iter::once(self.youtube_block.as_str())).chain(self.recreation_block.as_deref()).collect::<Vec<_>>();
  require(self.version==1&&names.iter().all(|s|valid_block(s)&&!s.eq_ignore_ascii_case("Frozen Turkey"))&&names.iter().enumerate().all(|(i,n)|names[..i].iter().all(|old|!old.eq_ignore_ascii_case(n))),"Managed block names must be valid, distinct and explicitly designated")?;
  require(!self.free_recreation||self.recreation_block.is_some(),"Recreation permission requires its own managed block")?;
  require((1..=90).contains(&self.meal_minutes)&&(1..=180).contains(&self.free_minutes)&&(1..=360).contains(&self.meal_daily_minutes)&&(1..=180).contains(&self.free_daily_minutes),"Invalid bounded access allowance")
 }
 pub fn names(&self,general:&str)->Vec<String>{std::iter::once(general.to_owned()).chain(std::iter::once(self.youtube_block.clone())).chain(self.recreation_block.clone()).collect()}
 pub fn decide(&self,f:&Frame,kind:Option<Kind>,now:u64)->[bool;3] {
  let o=&f.request.observation;
  let leased=now>=f.request.observed_at&&now<f.request.observed_at.saturating_add(LEASE_MS);
  match (o.salah||!self.disjoint_reviewed,o.mode,kind,leased) {
   (true,_,_,_)=>[true;3],
   (_,Mode::Idle|Mode::OffDuty,Some(Kind::Free),true)=>[!(self.off_duty[0]||self.free_general),!(self.off_duty[1]||self.free_youtube),!(self.off_duty[2]||self.free_recreation)],
   (_,Mode::Idle|Mode::OffDuty,Some(_),true) if self.meals=>[!self.off_duty[0],false,!self.off_duty[2]],
   (_,Mode::Idle|Mode::OffDuty,_,_)=>self.off_duty.map(|allowed|!allowed),
   (_,Mode::Breaking,_,true) if self.allow_break=>[false;3],
   (_,Mode::TrackingPaused,Some(Kind::Free),true)=>[!self.free_general,!self.free_youtube,!self.free_recreation],
   (_,Mode::TrackingPaused,Some(_),true) if self.meals=>[true,false,true],
   _=>[true;3],
  }
 }
}
#[derive(Clone,Copy,Debug,Serialize,Deserialize,PartialEq,Eq)]
#[serde(rename_all="snake_case")]
pub enum Kind {Breakfast,Lunch,Dinner,Suhur,Iftar,Free}
impl Kind {pub fn id(self)->&'static str{match self{Self::Breakfast=>"breakfast",Self::Lunch=>"lunch",Self::Dinner=>"dinner",Self::Suhur=>"suhur",Self::Iftar=>"iftar",Self::Free=>"free"}}}
#[derive(Clone,Debug,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Window {pub id:String,pub kind:Kind,pub start:u64,pub end:u64,pub youtube:bool}
#[derive(Clone,Debug,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Plan {pub revision:String,pub windows:Vec<Window>}
impl Plan {
 pub fn new(windows:Vec<Window>)->Self{let revision=hash(&serde_json::to_vec(&windows).expect("Serializable windows"));Self{revision,windows}}
 pub fn validate(&self,p:&Policy,now:u64)->Result<()> {
  require(self.windows.len()<=128&&digest(&self.revision)&&self.revision==hash(&serde_json::to_vec(&self.windows).map_err(|_|"Plan serialization failed")?),"Invalid access plan digest or size")?;
  for (i,w) in self.windows.iter().enumerate(){
   let date=w.id.split(':').next().unwrap_or("");
   require(civil_date(date)&&w.id==format!("{date}:{}",w.kind.id())&&!self.windows[..i].iter().any(|old|old.id==w.id),"Only stable builtin occurrence identities can authorize access")?;
   let cap=match w.kind{Kind::Free=>p.free_minutes,_=>p.meal_minutes}*MINUTE;
   require(w.start<w.end&&w.end-w.start<=cap&&w.start>=now.saturating_sub(86_400_000)&&w.end<=now.saturating_add(14*86_400_000),"Access window exceeds its approved duration or horizon")?;
   require(!self.windows[..i].iter().any(|old|(old.kind==Kind::Free)!=(w.kind==Kind::Free)&&old.start<w.end&&w.start<old.end),"Free Period conflicts with a meal access window")?;
  }Ok(())
 }
}
#[derive(Clone,Debug,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Frame {pub request:Request,pub revision:String,pub active:Option<String>}
#[derive(Clone,Debug,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Grant {pub id:String,pub kind:Kind,pub start:u64,pub end:u64,pub cancelled:bool,pub youtube:bool}
#[derive(Clone,Default,Debug,Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
pub struct Ledger {pub plan:Option<Plan>,pub last:Option<Frame>,pub grants:Vec<Grant>,pub pending:bool,pub recovered:bool}
impl Ledger {
 pub fn validate(&self,p:&Policy)->Result<()> {
  require(self.grants.len()<=4096&&self.grants.iter().enumerate().all(|(i,g)|g.start<g.end&&g.end<=9_007_199_254_740_991&&g.end-g.start<=match g.kind{Kind::Free=>p.free_minutes,_=>p.meal_minutes}*MINUTE&&g.id.split(':').next().is_some_and(|date|civil_date(date)&&g.id==format!("{date}:{}",g.kind.id()))&&!self.grants[..i].iter().any(|old|old.id==g.id)),"Invalid durable access allowance ledger")?;
  self.last.as_ref().map_or(Ok(()),|f|{f.request.validate()?;require(digest(&f.revision),"Invalid durable access revision")})?;
  self.plan.as_ref().map_or(Ok(()),|plan|plan.validate(p,plan.windows.iter().map(|w|w.end).max().unwrap_or(0).saturating_sub(14*86_400_000)))
 }
 pub fn approve(&mut self,plan:Plan,publisher:bool,p:&Policy,now:u64)->Result<()> {
  require(publisher,"Access plan publisher denied")?;plan.validate(p,now)?;
  require(!self.recovered&&!self.pending,"Access recovery or incomplete transaction requires owner review")?;
  let changed=self.plan.as_ref().is_none_or(|old|old.revision!=plan.revision);
  changed.then(||self.grants.iter_mut().filter(|g|!self.plan.as_ref().is_some_and(|old|old.windows.iter().find(|w|w.id==g.id)==plan.windows.iter().find(|w|w.id==g.id))).for_each(|g|g.cancelled=true));self.plan=Some(plan);Ok(())
 }
 pub fn accept(&mut self,f:Frame,p:&Policy,now:u64)->Result<[bool;3]> {
  f.request.validate()?;require(!self.recovered&&!self.pending,"Access recovery or incomplete transaction requires owner review")?;
  require(digest(&f.revision)&&f.request.observed_at<=now&&now-f.request.observed_at<=10_000,"Stale access observation")?;
  let old=self.last.as_ref();require(old.map_or(f.request.sequence==1,|old|f.request.sequence==old.request.sequence&&*old==f||f.request.sequence==old.request.sequence+1&&f.request.observed_at>=old.request.observed_at),"Reused, unordered or altered access observation")?;
  require(self.grants.len()<4096,"Access allowance ledger requires owner archival")?;
  if old==Some(&f){return Ok(self.decide(p,now));}
  let matches=self.plan.as_ref().is_some_and(|plan|plan.revision==f.revision);
  self.grants.iter_mut().filter(|g|!matches||f.active.as_deref()!=Some(&g.id)).for_each(|g|g.cancelled=true);
  let available=self.plan.as_ref().filter(|_|matches).and_then(|plan|plan.windows.iter().find(|w|Some(&w.id)==f.active.as_ref()&&now>=w.start&&now<w.end));
  if let Some(w)=available.filter(|w|!self.grants.iter().any(|g|g.id==w.id)&&(match w.kind{Kind::Free=>p.free_general||p.free_recreation||p.free_youtube&&w.youtube,_=>p.meals&&w.youtube})&&matches!(f.request.observation.mode,Mode::TrackingPaused|Mode::Idle|Mode::OffDuty)&&!f.request.observation.salah){
   let free=w.kind==Kind::Free;let cap=match free{true=>p.free_daily_minutes,false=>p.meal_daily_minutes}*MINUTE;
   let used=self.grants.iter().filter(|g|(g.kind==Kind::Free)==free&&g.start>=now.saturating_sub(86_400_000)).map(|g|g.end-g.start).sum::<u64>();
   let end=w.end.min(now.saturating_add(cap.saturating_sub(used)));
   (end>now).then(||self.grants.push(Grant{id:w.id.clone(),kind:w.kind,start:now,end,cancelled:false,youtube:w.youtube}));
  }
  self.last=Some(f);Ok(self.decide(p,now))
 }
 pub fn decide(&self,p:&Policy,now:u64)->[bool;3] {
  let grant=self.last.as_ref().filter(|f|self.plan.as_ref().is_some_and(|plan|plan.revision==f.revision)).and_then(|f|self.grants.iter().find(|g|!g.cancelled&&Some(&g.id)==f.active.as_ref()&&now>=g.start&&now<g.end));
  match self.last.as_ref(){Some(f) if !self.recovered&&!self.pending=>{
   let mut desired=p.decide(f,grant.map(|g|g.kind),now);
   let independent=matches!(f.request.observation.mode,Mode::Idle|Mode::OffDuty)&&p.off_duty[1]||f.request.observation.mode==Mode::Breaking&&p.allow_break&&now>=f.request.observed_at&&now<f.request.observed_at.saturating_add(LEASE_MS);
   desired[1]|=grant.is_some_and(|g|!g.youtube)&&!independent;desired
  },_=>[true;3]}
 }
}
