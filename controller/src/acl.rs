//! Bounded owner/DACL snapshots. Inheritance templates are checked separately from effective access.
use crate::{require,Result};
// File/directory read, execute, synchronize and READ_CONTROL; generic rights remain unmapped here.
const READ:u32=0xA012_00A9;
const CREATOR_OWNER:&str="S-1-3-0";
pub(crate) const ADMINISTRATORS:[&str;3]=["S-1-5-18","S-1-5-32-544","S-1-5-80-956008885-3418522649-1831038044-1853292631-2271478464"];
pub(crate) const VENDOR_READERS:[&str;5]=["S-1-1-0","S-1-5-11","S-1-5-32-545","S-1-15-2-1","S-1-15-2-2"];
#[derive(Clone,Copy)]
pub(crate) enum Scope {Object{directory:bool},Vendor{directory:bool},Ancestor}
struct Ace {kind:u8,flags:u8,mask:u32,sid:String}
struct Snapshot {owner:String,aces:Vec<Ace>}
fn chunk(data:&[u8],at:usize,len:usize)->Result<&[u8]>{data.get(at..at.checked_add(len).ok_or("Security descriptor offset overflow")?).ok_or("Truncated security descriptor".into())}
fn word(data:&[u8],at:usize)->Result<u16>{Ok(u16::from_le_bytes(chunk(data,at,2)?.try_into().unwrap()))}
fn offset(data:&[u8],at:usize)->Result<usize>{Ok(u32::from_le_bytes(chunk(data,at,4)?.try_into().unwrap()) as usize)}
fn sid(data:&[u8],at:usize)->Result<(String,usize)>{
 require(at%4==0,"Unaligned security SID")?;let head=chunk(data,at,8)?;let count=head[1] as usize;
 require(head[0]==1&&count<=15,"Invalid security SID")?;let bytes=chunk(data,at,8+4*count)?;
 let authority=head[2..8].iter().fold(0u64,|n,b|(n<<8)|u64::from(*b));
 let parts=bytes[8..].chunks_exact(4).map(|b|u32::from_le_bytes(b.try_into().unwrap()).to_string()).collect::<Vec<_>>();
 Ok((std::iter::once(format!("S-1-{authority}")).chain(parts).collect::<Vec<_>>().join("-"),at+bytes.len()))
}
fn snapshot(data:&[u8])->Result<Snapshot>{
 require((20..=262144).contains(&data.len()),"Missing or oversized security descriptor")?;let control=word(data,2)?;
 require(data[0]==1&&data[1]==0&&control&0x8004==0x8004,"A self-relative owner and present DACL are required")?;
 require(offset(data,12)?==0,"Only owner and DACL snapshots are supported")?;
 let owner_at=offset(data,4)?;let group_at=offset(data,8)?;let acl_at=offset(data,16)?;
 require(owner_at>=20&&acl_at>=20&&acl_at%4==0,"A protected owner and non-null DACL are required")?;
 let (owner,owner_end)=sid(data,owner_at)?;let header=chunk(data,acl_at,8)?;let size=word(header,2)? as usize;
 require([2,4].contains(&header[0])&&header[1]==0&&word(header,6)?==0&&size>=8,"Malformed DACL header")?;
 let acl=chunk(data,acl_at,size)?;let acl_end=acl_at+size;
 require(owner_end<=acl_at||acl_end<=owner_at,"Overlapping owner and DACL")?;
 match group_at {0=>{},at=>{require(at>=20,"Invalid primary group offset")?;let (_,end)=sid(data,at)?;require((end<=acl_at||acl_end<=at)&&(end<=owner_at||owner_end<=at||at==owner_at&&end==owner_end),"Overlapping primary group")?;}}
 let mut aces=Vec::new();let mut cursor=8;
 for _ in 0..word(header,4)? {
  let head=chunk(acl,cursor,4)?;let size=word(head,2)? as usize;
  require(size>=16&&size%4==0&&head[0]<=1&&head[1]&!0x1f==0,"Unsupported or malformed DACL entry")?;
  let bytes=chunk(acl,cursor,size)?;let (principal,end)=sid(bytes,8)?;require(end==bytes.len(),"Malformed DACL SID size")?;
  aces.push(Ace{kind:head[0],flags:head[1],mask:u32::from_le_bytes(bytes[4..8].try_into().unwrap()),sid:principal});cursor+=size;
 }Ok(Snapshot{owner,aces})
}
pub(crate) fn validate(data:&[u8],scope:Scope,writers:&[&str],readers:&[&str])->Result<()>{
 let s=snapshot(data)?;require(writers.contains(&s.owner.as_str()),"Protected path has an untrusted owner")?;
 for ace in s.aces.iter().filter(|a|a.kind==0){
  let writer=writers.contains(&ace.sid.as_str());let reader=readers.contains(&ace.sid.as_str())&&ace.mask&!READ==0;
  let effective=ace.flags&8==0;
  let accepted=match scope{
   Scope::Ancestor=>!effective||writer||ace.mask&!(READ|0x6)==0,
   Scope::Object{directory}|Scope::Vendor{directory}=>{
    let descendants=directory&&ace.flags&3!=0;
    (!effective||writer||reader)&&(!descendants||writer||reader||!effective&&ace.sid==CREATOR_OWNER&&matches!(scope,Scope::Vendor{..}))
   }
  };
  require(accepted,"Protected path grants an unauthorized principal access")?;
 }Ok(())
}

#[cfg(test)]mod quals {
 use super::*;
 use windows_sys::Win32::Security::GetSecurityDescriptorLength;
 fn bytes(sddl:&str)->Vec<u8>{let sd=crate::native::descriptor(sddl).unwrap();unsafe{std::slice::from_raw_parts(sd.0.cast::<u8>(),GetSecurityDescriptorLength(sd.0) as usize)}.to_vec()}
 fn check(sddl:&str,directory:bool)->Result<()>{validate(&bytes(sddl),Scope::Vendor{directory},&ADMINISTRATORS,&VENDOR_READERS)}
 #[test]fn exact_installed_vendor_owner_and_acl_snapshots_are_accepted(){
  let values:Vec<serde_json::Value>=serde_json::from_str(include_str!("../quals/fixtures/vendor-acls.json")).unwrap();
  for v in values{let scope=match v["role"].as_str().unwrap(){"ancestor"=>Scope::Ancestor,_=>Scope::Vendor{directory:v["directory"].as_bool().unwrap()}};validate(&bytes(v["sddl"].as_str().unwrap()),scope,&ADMINISTRATORS,&VENDOR_READERS).unwrap();}
 }
 #[test]fn creator_owner_is_only_a_child_owner_template_not_an_effective_writer(){
  check("O:BAD:P(A;;FA;;;SY)(A;;FA;;;BA)(A;OICIIO;GA;;;CO)",true).unwrap();
  assert!(check("O:BAD:P(A;;FA;;;SY)(A;;FA;;;BA)(A;OICI;GA;;;CO)",true).is_err());
  assert!(check("O:BUD:P(A;;FA;;;SY)(A;OICIIO;GA;;;CO)",true).is_err());
  assert!(validate(&bytes("O:BAD:P(A;;FA;;;SY)(A;OICIIO;GA;;;CO)"),Scope::Object{directory:true},&ADMINISTRATORS,&[]).is_err());
 }
 #[test]fn application_packages_are_public_readers_only_and_never_private_readers(){
  for sid in ["S-1-15-2-1","S-1-15-2-2"]{let s=format!("O:BAD:P(A;;FA;;;SY)(A;;FRFX;;;{sid})(A;OICIIO;GRGX;;;{sid})");check(&s,true).unwrap();assert!(validate(&bytes(&s),Scope::Object{directory:true},&ADMINISTRATORS,&[]).is_err());for rights in ["FW","GA","WD","WO","SD","0x40"]{assert!(check(&format!("O:BAD:P(A;;FA;;;SY)(A;;{rights};;;{sid})"),true).is_err());}}
 }
 #[test]fn inherited_allows_never_make_untrusted_writes_trusted(){
  for flags in ["","ID","OICI","OICIIO","OICIIOID","OINPIO"]{assert!(check(&format!("O:BAD:P(A;;FA;;;SY)(A;{flags};FW;;;WD)"),true).is_err());}
 }
 #[test]fn read_execute_and_administrative_full_access_remain_distinct(){
  for rights in ["FRFX","GRGX","0x1200a9"]{check(&format!("O:BAD:P(A;;FA;;;SY)(A;;FA;;;BA)(A;;{rights};;;BU)"),false).unwrap();}
  for rights in ["FW","GA","WD","WO","SD","0x40","0x2","0x4","0x10","0x100","0x2000000","0x1000000","0x200"]{assert!(check(&format!("O:BAD:P(A;;FA;;;SY)(A;;{rights};;;BU)"),false).is_err());}
  assert!(check("O:BUD:P(A;;FA;;;BA)",false).is_err());
 }
 #[test]fn a_deny_cannot_be_used_to_launder_an_unsafe_allow(){assert!(check("O:BAD:P(D;;FW;;;WD)(A;;FW;;;WD)(A;;FA;;;BA)",false).is_err());}
 #[test]fn inheritable_untrusted_child_write_is_rejected_even_when_parent_is_read_only(){assert!(check("O:BAD:P(A;;FA;;;BA)(A;OIIO;FW;;;BU)",true).is_err());check("O:BAD:P(A;;FA;;;BA)(A;OIIO;FR;;;BU)",true).unwrap();}
 #[test]fn ancestor_topology_cannot_be_replaced_but_creating_a_sibling_is_not_replacement(){
  let scope=Scope::Ancestor;validate(&bytes("O:BAD:P(A;;FA;;;BA)(A;;0x4;;;AU)(A;OICIIO;GA;;;AU)"),scope,&ADMINISTRATORS,&[]).unwrap();
  for rights in ["GA","GW","WD","WO","SD","0x40","0x100","0x10"]{assert!(validate(&bytes(&format!("O:BAD:P(A;;FA;;;BA)(A;;{rights};;;AU)")),scope,&ADMINISTRATORS,&[]).is_err());}
 }
 #[test]fn missing_null_and_truncated_descriptors_and_dacls_are_rejected(){
  for raw in [vec![],vec![0;20],bytes("O:BA")]{assert!(validate(&raw,Scope::Object{directory:false},&ADMINISTRATORS,&VENDOR_READERS).is_err());}
  let good=bytes("O:BAD:P(A;;FA;;;BA)");for end in 0..good.len(){assert!(validate(&good[..end],Scope::Object{directory:false},&ADMINISTRATORS,&VENDOR_READERS).is_err());}
 }
 #[test]fn malformed_offsets_sid_lengths_entry_counts_and_types_fail_without_panics(){
  let good=bytes("O:BAD:P(A;;FA;;;BA)");let acl=offset(&good,16).unwrap();
  for (at,value) in [(0,2),(4,0),(16,0),(acl,0),(acl+4,255),(acl+8,5),(acl+9,128),(acl+10,1),(acl+16,0),(acl+17,255)]{let mut b=good.clone();b[at]=value;assert!(validate(&b,Scope::Object{directory:false},&ADMINISTRATORS,&VENDOR_READERS).is_err(),"Malformed byte at {at}");}
 }
}
