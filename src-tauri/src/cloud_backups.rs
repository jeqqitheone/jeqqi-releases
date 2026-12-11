use serde_json::{Value,json};
use sha2::{Digest,Sha256};
use base64::{Engine,engine::general_purpose::STANDARD};
use reqwest::{Client,Method};
use tauri::{AppHandle,WebviewWindow};
use crate::{connections as transport,google_account};
const CHUNK:usize=350_000;
const MAX:usize=16_000_000;
pub fn digest(bytes:&[u8])->String{format!("{:x}",Sha256::digest(bytes))}
fn id(value:&str)->Result<(),String>{match value.len()==64&&value.bytes().all(|b|b.is_ascii_hexdigit()&&!b.is_ascii_uppercase()){true=>Ok(()),false=>Err("CloudSnapshotIdInvalid".into())}}
async fn call(client:&Client,method:Method,url:&str,token:&str,body:Option<Value>)->Result<Value,String>{Ok(transport::request(client,method,transport::https(url)?,Some(token),body,false).await?.0)}
fn without_secrets(value:&Value)->bool{match value{Value::Object(items)=>items.iter().all(|(key,value)|{let key:String=key.chars().filter(|c|c.is_ascii_alphanumeric()).flat_map(char::to_lowercase).collect();!["token","accesstoken","refreshtoken","clientsecret","privatekey","password","authorization","apisecret","signingkey"].contains(&key.as_str())&&without_secrets(value)}),Value::Array(items)=>items.iter().all(without_secrets),_=>true}}
fn snapshot_safe(value:&Value)->bool {
 let settings=value["localStorage"].as_object();
 value["version"]==1&&value["productivity"]["tasks"].is_array()&&without_secrets(value)&&settings.is_some_and(|items|items.keys().all(|key|["jeqqi.adaptive.v1","jeqqi.schedule-guide.v1","jeqqi.achievement-actions.v1","jeqqi.taskBrowser","jeqqi.calendar.v1","jeqqi.islamicCalendar.v1","jeqqi.canvas.v1","jeqqi.salah","jeqqi_tutorial_v1","jeqqi.personalization.v1","jeqqi.schoolYoutube.v1","jeqqi.timerStateVersion","jeqqi.preferences","jeqqi.onboarding","thirdtimer_local_profile_v1","thirdtimer_notification_preferences_v1","thirdtimer_help_seen","timer_display_name","notifications_enabled","notification_threshold_hours","tagtime_enabled","tagtime_gap","focus_mode_enabled","focus_mode_config"].contains(&key.as_str())))&&value.as_object().is_some_and(|o|o.keys().all(|k|["version","productivity","timerState","localStorage","devLayouts"].contains(&k.as_str())))
}
fn metadata(document:&Value)->Result<Value,String>{
 let fields=&document["fields"];let sha=fields["sha256"]["stringValue"].as_str().ok_or("CloudManifestInvalid")?;id(sha)?;
 let bytes=fields["bytes"]["integerValue"].as_str().and_then(|s|s.parse::<usize>().ok()).ok_or("CloudManifestInvalid")?;
 let parts=fields["parts"]["integerValue"].as_str().and_then(|s|s.parse::<usize>().ok()).ok_or("CloudManifestInvalid")?;
 match bytes>0&&bytes<=MAX&&parts==bytes.div_ceil(CHUNK)&&fields["version"]["integerValue"]=="1"{true=>Ok(json!({"id":sha,"bytes":bytes,"parts":parts,"createdAt":document["createTime"]})),false=>Err("CloudManifestInvalid".into())}
}
fn chunk_data(fields:&Value,snapshot:&str,index:u64,expected:usize)->Result<Vec<u8>,String>{
 let data=STANDARD.decode(fields["payload"]["bytesValue"].as_str().ok_or("CloudChunkInvalid")?).map_err(|_|"CloudChunkEncodingInvalid")?;
 match expected>0&&expected<=CHUNK&&data.len()==expected&&fields["sha256"]["stringValue"]==digest(&data)&&fields["snapshot"]["stringValue"]==snapshot&&fields["index"]["integerValue"]==index.to_string(){true=>Ok(data),false=>Err("CloudChunkIntegrityFailed".into())}
}
fn verified_snapshot(bytes:Vec<u8>,snapshot:&str,total:usize)->Result<String,String>{
 match total>0&&total<=MAX&&bytes.len()==total&&digest(&bytes)==snapshot{true=>String::from_utf8(bytes).map_err(|_|"CloudSnapshotEncodingInvalid".into()),false=>Err("CloudSnapshotIntegrityFailed".into())}
}
#[tauri::command]
pub async fn cloud_backups(app:AppHandle,window:WebviewWindow,action:String,expected_subject:String,snapshot:Option<String>,snapshot_id:Option<String>,expected_revision:Option<u64>)->Result<Value,String>{
 transport::main_only(&window)?;match action.as_str(){"list"|"upload"|"download"|"sync_get"|"sync_publish"=>(),_=>return Err("CloudOperationInvalid".into())}
 let (project,uid,token,subject)=google_account::firebase(&app).await.map_err(|error|format!("FirebaseAuthentication:{error}"))?;match subject==expected_subject{true=>(),false=>return Err("CloudAccountChanged".into())}let token=zeroize::Zeroizing::new(token);let client=transport::client()?;
 let root=format!("https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents/users/{uid}/backups");
 let shared=format!("https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents/users/{uid}/sync/main");
 match action.as_str(){
  "sync_get"|"sync_publish"=>{
   let existing=match call(&client,Method::GET,&shared,&token,None).await{Ok(document)=>Some(document),Err(e) if e=="ConnectionHttp404"=>None,Err(e)=>return Err(e)};
   let revision=match existing.as_ref(){None=>0,Some(doc)=>{let revision=doc["fields"]["revision"]["integerValue"].as_str().and_then(|v|v.parse::<u64>().ok()).ok_or("CloudSyncRevisionInvalid")?;match revision>0&&doc["fields"]["version"]["integerValue"]=="1"{true=>revision,false=>return Err("CloudSyncHeadInvalid".into())}}};
   match action.as_str(){"sync_get"=>{let head=match existing{None=>Value::Null,Some(doc)=>{let hash=doc["fields"]["snapshot"]["stringValue"].as_str().ok_or("CloudSyncSnapshotInvalid")?;id(hash)?;json!({"id":hash,"revision":revision})}};return Ok(json!({"accountId":uid,"head":head}));},_=>()}
   match expected_revision==Some(revision){true=>(),false=>return Err("CloudSyncConflict".into())}
   let hash=snapshot_id.ok_or("CloudSnapshotIdRequired")?;id(&hash)?;let backup=call(&client,Method::GET,&format!("{root}/{hash}"),&token,None).await?;match metadata(&backup)?["id"]==hash{true=>(),false=>return Err("CloudManifestIdMismatch".into())}
   let mut url=transport::https(&shared)?;
   match existing{None=>{url.query_pairs_mut().append_pair("currentDocument.exists","false");},Some(doc)=>{url.query_pairs_mut().append_pair("currentDocument.updateTime",doc["updateTime"].as_str().ok_or("CloudSyncUpdateTimeMissing")?);}}
   let fields=json!({"fields":{"snapshot":{"stringValue":hash},"revision":{"integerValue":revision.checked_add(1).ok_or("CloudSyncRevisionOverflow")?.to_string()},"version":{"integerValue":"1"}}});
   let document=call(&client,Method::PATCH,url.as_str(),&token,Some(fields)).await?;
   Ok(json!({"accountId":uid,"head":{"id":hash,"revision":document["fields"]["revision"]["integerValue"].as_str().and_then(|v|v.parse::<u64>().ok()).ok_or("CloudSyncRevisionInvalid")?}}))
  }
  "list"=>{let mut rows=vec![];let mut cursor:Option<String>=None;let mut seen=std::collections::HashSet::new();
   for _ in 0..500 {let mut url=transport::https(&root)?;url.query_pairs_mut().append_pair("pageSize","100");cursor.as_ref().map(|c|{url.query_pairs_mut().append_pair("pageToken",c);});
    let (value,_)=transport::request(&client,Method::GET,url,Some(&token),None,false).await?;
    match value.get("documents"){None=>(),Some(items)=>for document in items.as_array().ok_or("CloudListInvalid")?{rows.push(metadata(document)?);}}
    match value.get("nextPageToken"){None=>return Ok(json!({"accountId":uid,"backups":rows})),Some(v)=>{let next=v.as_str().ok_or("CloudCursorInvalid")?;match seen.insert(next.to_owned()){true=>cursor=Some(next.to_owned()),false=>return Err("CloudPaginationCycle".into())}}}
   }Err("CloudPaginationLimit".into())
  }
  "upload"=>{let snapshot=snapshot.ok_or("CloudSnapshotRequired")?;let bytes=snapshot.as_bytes();match !bytes.is_empty()&&bytes.len()<=MAX{true=>(),false=>return Err("CloudSnapshotSizeInvalid".into())}
   let value:Value=serde_json::from_str(&snapshot).map_err(|_|"CloudSnapshotJsonInvalid")?;
   match snapshot_safe(&value) {true=>(),false=>return Err("CloudSnapshotSchemaInvalid".into())}
   let hash=digest(bytes);let manifest=format!("{root}/{hash}");
   for (index,chunk) in bytes.chunks(CHUNK).enumerate(){
    let fields=json!({"fields":{"payload":{"bytesValue":STANDARD.encode(chunk)},"sha256":{"stringValue":digest(chunk)},"snapshot":{"stringValue":hash},"index":{"integerValue":index.to_string()}}});
    match call(&client,Method::POST,&format!("{manifest}/chunks?documentId={index}"),&token,Some(fields.clone())).await {
     Ok(_)=>(),Err(e) if e=="ConnectionHttp409"||e=="ConnectionHttp403"=>{let stored=call(&client,Method::GET,&format!("{manifest}/chunks/{index}"),&token,None).await?;match stored["fields"]==fields["fields"]{true=>(),false=>return Err("CloudChunkConflict".into())}},Err(e)=>return Err(e)
    }
   }
   let fields=json!({"fields":{"sha256":{"stringValue":hash},"bytes":{"integerValue":bytes.len().to_string()},"parts":{"integerValue":bytes.len().div_ceil(CHUNK).to_string()},"version":{"integerValue":"1"}}});
   let document=match call(&client,Method::POST,&format!("{root}?documentId={hash}"),&token,Some(fields.clone())).await {Ok(v)=>v,Err(e) if e=="ConnectionHttp409"||e=="ConnectionHttp403"=>{let stored=call(&client,Method::GET,&manifest,&token,None).await?;match stored["fields"]==fields["fields"]{true=>stored,false=>return Err("CloudManifestConflict".into())}},Err(e)=>return Err(e)};
   Ok(json!({"accountId":uid,"backup":metadata(&document)?}))
  }
  "download"=>{let snapshot_id=snapshot_id.ok_or("CloudSnapshotIdRequired")?;id(&snapshot_id)?;let root=format!("{root}/{snapshot_id}");
   let document=call(&client,Method::GET,&root,&token,None).await?;let info=metadata(&document)?;match info["id"]==snapshot_id{true=>(),false=>return Err("CloudManifestIdMismatch".into())}
   let mut bytes=vec![];for index in 0..info["parts"].as_u64().ok_or("CloudPartsInvalid")? {
    let chunk=call(&client,Method::GET,&format!("{root}/chunks/{index}"),&token,None).await?;let fields=&chunk["fields"];
    let expected=(info["bytes"].as_u64().unwrap() as usize-bytes.len()).min(CHUNK);
    bytes.extend_from_slice(&chunk_data(fields,&snapshot_id,index,expected)?);
   }
   Ok(json!({"accountId":uid,"snapshot":verified_snapshot(bytes,&snapshot_id,info["bytes"].as_u64().unwrap() as usize)?,"backup":info}))
  }
  _=>Err("CloudOperationInvalid".into()),
 }
}
#[cfg(test)] mod quals {
 use super::*;
 #[test] fn achievement_evidence_key_does_not_authorize_secrets_or_unrelated_keys(){let good=json!({"version":1,"productivity":{"tasks":[]},"localStorage":{"jeqqi.achievement-actions.v1":null}});assert!(snapshot_safe(&good));let mut unknown=good.clone();unknown["localStorage"]["jeqqi.achievement-actions.controller"]=json!("synthetic");assert!(!snapshot_safe(&unknown));let mut secret=good;secret["productivity"]["refreshToken"]=json!("synthetic");assert!(!snapshot_safe(&secret));}
 #[test] fn schedule_guide_backup_key_does_not_expand_other_settings(){let good=json!({"version":1,"productivity":{"tasks":[]},"localStorage":{"jeqqi.schedule-guide.v1":null}});assert!(snapshot_safe(&good));let mut unknown=good;unknown["localStorage"]["jeqqi.schedule-guide.controller"]=json!("synthetic");assert!(!snapshot_safe(&unknown));}
 #[test] fn adaptive_backup_key_is_specific_and_does_not_expand_service_permissions(){let good=json!({"version":1,"productivity":{"tasks":[]},"localStorage":{"jeqqi.adaptive.v1":"{\"version\":1}"}});assert!(snapshot_safe(&good));let mut unknown=good.clone();unknown["localStorage"]["jeqqi.adaptive.controller"]=json!("synthetic");assert!(!snapshot_safe(&unknown));let mut secret=good;secret["privateKey"]=json!("synthetic");assert!(!snapshot_safe(&secret));}
 #[test] fn reassembled_snapshots_reject_truncation_mutation_oversize_and_invalid_utf8(){let bytes=b"synthetic preserved ledger".to_vec();let hash=digest(&bytes);assert_eq!(verified_snapshot(bytes.clone(),&hash,bytes.len()).unwrap(),"synthetic preserved ledger");assert!(verified_snapshot(bytes[..bytes.len()-1].to_vec(),&hash,bytes.len()).is_err());let mut changed=bytes.clone();changed[0]^=1;assert!(verified_snapshot(changed,&hash,bytes.len()).is_err());assert!(verified_snapshot(bytes.clone(),&hash,MAX+1).is_err());assert!(verified_snapshot(vec![255],&digest(&[255]),1).is_err());assert!(verified_snapshot(vec![],&digest(&[]),0).is_err());}
 #[test] fn chunks_require_exact_size_digest_snapshot_and_index(){let data=b"synthetic";let hash="a".repeat(64);let fields=json!({"payload":{"bytesValue":STANDARD.encode(data)},"sha256":{"stringValue":digest(data)},"snapshot":{"stringValue":hash},"index":{"integerValue":"0"}});assert_eq!(chunk_data(&fields,&hash,0,data.len()).unwrap(),data);for (key,bad) in [("payload",json!({"bytesValue":"invalid!"})),("sha256",json!({"stringValue":"b".repeat(64)})),("snapshot",json!({"stringValue":"b".repeat(64)})),("index",json!({"integerValue":"1"}))]{let mut altered=fields.clone();altered[key]=bad;assert!(chunk_data(&altered,&hash,0,data.len()).is_err());}for size in [0,data.len()-1,data.len()+1,CHUNK+1]{assert!(chunk_data(&fields,&hash,0,size).is_err());}}
 #[test] fn manifests_enforce_total_size_and_exact_part_count_at_both_limits(){for bytes in [1,CHUNK,CHUNK+1,MAX]{let document=json!({"fields":{"sha256":{"stringValue":"a".repeat(64)},"bytes":{"integerValue":bytes.to_string()},"parts":{"integerValue":bytes.div_ceil(CHUNK).to_string()},"version":{"integerValue":"1"}}});assert!(metadata(&document).is_ok());for bad in [0,MAX+1]{let mut altered=document.clone();altered["fields"]["bytes"]["integerValue"]=json!(bad.to_string());assert!(metadata(&altered).is_err());}}}
 #[test] fn backup_schema_rejects_secret_fields_and_unknown_settings(){let good=json!({"version":1,"productivity":{"tasks":[]},"localStorage":{"jeqqi.canvas.v1":null,"jeqqi.taskBrowser":null,"jeqqi_tutorial_v1":null}});assert!(snapshot_safe(&good));let mut secret=good.clone();secret["productivity"]["refreshToken"]=json!("synthetic");assert!(!snapshot_safe(&secret));let mut unknown=good;unknown["localStorage"]["canvas_token"]=json!("synthetic");assert!(!snapshot_safe(&unknown));}
 #[test] fn backup_identity_and_chunk_integrity_are_deterministic(){let data=b"synthetic backup with stable ledger identities";assert_eq!(digest(data),digest(data));assert_ne!(digest(data),digest(b"modified"));assert!(id(&digest(data)).is_ok());assert!(id("../other-user").is_err());}
 #[test] fn manifests_reject_malformed_sizes_versions_and_hashes(){let good=json!({"fields":{"sha256":{"stringValue":"a".repeat(64)},"bytes":{"integerValue":"12"},"parts":{"integerValue":"1"},"version":{"integerValue":"1"}},"createTime":"2026-10-21T00:00:00Z"});assert!(metadata(&good).is_ok());let mut bad=good.clone();bad["fields"]["parts"]["integerValue"]=json!("99");assert!(metadata(&bad).is_err());}
}
