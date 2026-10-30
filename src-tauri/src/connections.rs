use serde::{Serialize,Deserialize};
use serde_json::{Value,json};
use sha2::{Digest,Sha256};
use std::{io::Write,time::Duration};
use tauri::{AppHandle,Manager,WebviewWindow};
use reqwest::{Client,Method,Url};
use crate::credential_vault as vault;

#[derive(Clone,Default,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct Config {
 pub canvas_origin:Option<String>,pub notion_database:Option<String>,pub notion_data_source:Option<String>,
 pub google_client_id:Option<String>,pub firebase_project:Option<String>,pub firebase_api_key:Option<String>,
 pub oauth_backend:Option<String>,
}
pub fn main_only(window:&WebviewWindow)->Result<(),String>{match window.label(){"main"=>Ok(()),_=>Err("ConnectionMainWindowRequired".into())}}
pub fn https(input:&str)->Result<Url,String>{
 let url=Url::parse(input).map_err(|_|"ConnectionUrlInvalid")?;
 match url.scheme()=="https"&&url.username().is_empty()&&url.password().is_none()&&url.fragment().is_none()&&url.host_str().is_some_and(|h|h.contains('.')&&!h.parse::<std::net::IpAddr>().is_ok()&&!h.ends_with(".localhost")) {
  true=>Ok(url),false=>Err("ConnectionHttpsDomainRequired".into())
 }
}
fn valid_id(s:&str)->bool{!s.is_empty()&&s.len()<=200&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_.".contains(&b))}
pub fn validate(config:&Config)->Result<(),String>{
 for origin in [&config.canvas_origin,&config.oauth_backend].into_iter().flatten(){let url=https(origin)?;match url.query().is_none()&&url.path()=="/" {true=>(),false=>return Err("ConnectionOriginRequired".into())}}
 for id in [&config.notion_database,&config.notion_data_source,&config.google_client_id,&config.firebase_project,&config.firebase_api_key].into_iter().flatten(){match valid_id(id){true=>(),false=>return Err("ConnectionIdentifierInvalid".into())}}
 Ok(())
}
pub fn config(app:&AppHandle)->Result<Config,String>{
 let path=app.path().app_local_data_dir().map_err(|_|"ConnectionPathFailed")?.join("connections.v1.json");
 let value=match std::fs::read(path){Ok(bytes)=>serde_json::from_slice(&bytes).map_err(|_|"ConnectionConfigInvalid")?,Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Config::default(),Err(_)=>return Err("ConnectionConfigReadFailed".into())};validate(&value)?;Ok(value)
}
pub fn target(app:&AppHandle,provider:&str,config:&Config)->Result<String,String>{
 let path=app.path().app_local_data_dir().map_err(|_|"ConnectionPathFailed")?;
 target_key(&app.config().identifier,&path,provider,config)
}
fn target_key(identifier:&str,path:&std::path::Path,provider:&str,config:&Config)->Result<String,String>{
 let binding=match provider{"canvas"=>config.canvas_origin.as_deref().ok_or("CanvasOriginRequired")?,"notion"=>"api.notion.com","google"|"google-client"=>config.google_client_id.as_deref().ok_or("GoogleDesktopClientRequired")?,_=>return Err("ConnectionProviderInvalid".into())};
 Ok(format!("{identifier}:connection:{provider}:{:x}",Sha256::digest(format!("{}:{binding}",path.display()))))
}
pub fn client()->Result<Client,String>{Client::builder().https_only(true).redirect(reqwest::redirect::Policy::none()).timeout(Duration::from_secs(30)).build().map_err(|_|"ConnectionClientFailed".into())}
#[cfg(test)]
#[test]
fn https_client_constructs_without_an_implicit_crypto_provider(){crate::setup_tls();crate::setup_tls();assert!(client().is_ok());}
fn firebase_error(status:u16,value:&Value)->String{
 let known=["INVALID_IDP_RESPONSE","INVALID_ID_TOKEN","INVALID_PROVIDER_ID","OPERATION_NOT_ALLOWED","API_KEY_INVALID","API_KEY_HTTP_REFERRER_BLOCKED","API_KEY_IP_ADDRESS_BLOCKED","SERVICE_DISABLED","PROJECT_NOT_FOUND","CONFIGURATION_NOT_FOUND","UNAUTHORIZED_DOMAIN","INVALID_ORIGIN","INVALID_OAUTH_CLIENT_ID","INVALID_CLIENT_ID","MISSING_REQUEST_URI","MISSING_POST_BODY","MISSING_OR_INVALID_NONCE","EMAIL_EXISTS","USER_DISABLED","FEDERATED_USER_ID_ALREADY_LINKED","TOO_MANY_ATTEMPTS_TRY_LATER","ADMIN_ONLY_OPERATION","QUOTA_EXCEEDED"];
 let message=value["error"]["message"].as_str().unwrap_or("");
 let code=std::iter::once(message.split([' ',':']).next().unwrap_or("")).chain(value["error"]["details"].as_array().into_iter().flatten().filter_map(|detail|detail["reason"].as_str())).find(|code|known.contains(code)).unwrap_or("FirebaseError");
 let detail=[("audience is not for this project",":AudienceRejected"),("API key not valid",":ApiKeyInvalid")].into_iter().find(|(text,_)|message.contains(text)).map_or("",|(_,label)|label);
 format!("ConnectionHttp{status}:{code}{detail}")
}
async fn response_value(mut response:reqwest::Response)->Result<Value,String>{
 match response.content_length().is_none_or(|size|size<=8_000_000){true=>(),false=>return Err("ConnectionResponseTooLarge".into())}
 let mut bytes=Vec::new();while let Some(chunk)=response.chunk().await.map_err(|_|"ConnectionResponseFailed")?{match bytes.len()+chunk.len()<=8_000_000{true=>bytes.extend_from_slice(&chunk),false=>return Err("ConnectionResponseTooLarge".into())}}
 serde_json::from_slice(&bytes).map_err(|_|"ConnectionJsonInvalid".into())
}
pub async fn request(client:&Client,method:Method,url:Url,token:Option<&str>,body:Option<Value>,notion:bool)->Result<(Value,Option<String>),String>{
 for attempt in 0..3 {
  let mut builder=client.request(method.clone(),url.clone()).header("Accept","application/json");
  builder=match token{Some(value)=>builder.bearer_auth(value),None=>builder};
  builder=match body.as_ref(){Some(value)=>builder.json(value),None=>builder};
  builder=match notion{true=>builder.header("Notion-Version","2026-03-11"),false=>builder};
  let response=builder.send().await.map_err(|_|"ConnectionNetworkFailed")?;let status=response.status();
  match (status.as_u16(),attempt){(429|502|503,0..=1)=>{
    let seconds=response.headers().get("Retry-After").and_then(|h|h.to_str().ok()).and_then(|s|s.parse::<u64>().ok()).unwrap_or(2u64.pow(attempt));
    match seconds<=30{true=>tokio::time::sleep(Duration::from_secs(seconds)).await,false=>return Err("ConnectionRateLimitedRetryLater".into())};continue
   },_=>()}
  match status.is_success(){true=>(),false=>return Err(match url.host_str(){Some("identitytoolkit.googleapis.com")=>firebase_error(status.as_u16(),&response_value(response).await?),_=>format!("ConnectionHttp{}",status.as_u16())})}
  let link=response.headers().get("Link").and_then(|s|s.to_str().ok()).map(str::to_owned);
  return Ok((response_value(response).await?,link));
 }
 Err("ConnectionRetriesExhausted".into())
}
pub fn next_page(link:Option<&str>,origin:&Url)->Result<Option<Url>,String>{
 let next=link.into_iter().flat_map(|s|s.split(',')).find(|part|part.split(';').skip(1).any(|rel|rel.trim()=="rel=\"next\""));
 match next{None=>Ok(None),Some(part)=>{
  let value=part.trim().strip_prefix('<').and_then(|s|s.split_once('>')).ok_or("ConnectionPaginationInvalid")?.0;
  let url=https(value)?;match url.origin()==origin.origin()&&url.path().starts_with("/api/v1/"){true=>Ok(Some(url)),false=>Err("ConnectionPaginationOriginMismatch".into())}
 }}
}
async fn canvas_pages(client:&Client,mut url:Url,token:&str,proxy:Option<&str>)->Result<Vec<Value>,String>{
 let origin=url.clone();let mut result=vec![];let mut seen=std::collections::HashSet::new();
 for _ in 0..500 {match seen.insert(url.to_string()){true=>(),false=>return Err("ConnectionPaginationCycle".into())}
  let (data,link)=crate::oauth_broker::request(client,Method::GET,url.clone(),token,None,false,proxy).await?;result.extend(data.as_array().ok_or("CanvasArrayRequired")?.iter().cloned());
  match next_page(link.as_deref(),&origin)?{None=>return Ok(result),Some(next)=>url=next}
 }Err("ConnectionPaginationLimit".into())
}
#[tauri::command]
pub fn connections_status(app:AppHandle,window:WebviewWindow)->Result<Value,String>{
 main_only(&window)?;let config=config(&app)?;
 let present=|provider:&str|->Result<bool,String>{match target(&app,provider,&config){Ok(key)=>Ok(vault::read(&key)?.is_some()),Err(e) if e=="CanvasOriginRequired"||e=="GoogleDesktopClientRequired"=>Ok(false),Err(e)=>Err(e)}};
 Ok(json!({"config":config,"canvas":present("canvas")?,"notion":present("notion")?,"google":present("google")?,"dev":app.config().identifier=="com.jeqqi.desktop.dev"}))
}
#[tauri::command]
pub fn connections_configure(app:AppHandle,window:WebviewWindow,value:Config)->Result<(),String>{
 main_only(&window)?;validate(&value)?;let path=app.path().app_local_data_dir().map_err(|_|"ConnectionPathFailed")?;std::fs::create_dir_all(&path).map_err(|_|"ConnectionDirectoryFailed")?;
 let mut file=tempfile::NamedTempFile::new_in(&path).map_err(|_|"ConnectionConfigWriteFailed")?;file.write_all(&serde_json::to_vec(&value).map_err(|_|"ConnectionConfigInvalid")?).map_err(|_|"ConnectionConfigWriteFailed")?;file.as_file().sync_all().map_err(|_|"ConnectionConfigWriteFailed")?;file.persist(path.join("connections.v1.json")).map_err(|_|"ConnectionConfigWriteFailed")?;Ok(())
}
#[tauri::command]
pub async fn connections_connect_token(app:AppHandle,window:WebviewWindow,provider:String,secret:String,institution_permits:bool)->Result<(),String>{
 main_only(&window)?;let secret=zeroize::Zeroizing::new(secret);let config=config(&app)?;let key=target(&app,&provider,&config)?;
 match !secret.is_empty()&&secret.len()<=2560{true=>(),false=>return Err("CredentialSizeInvalid".into())}
 match provider.as_str(){"google-client"=>return vault::write(&key,&secret),_=>()}
 let client=client()?;
 let (url,notion)=match provider.as_str(){"canvas" if institution_permits=>(https(&format!("{}/api/v1/users/self",config.canvas_origin.as_deref().ok_or("CanvasOriginRequired")?.trim_end_matches('/')))?,false),"notion" if app.config().identifier=="com.jeqqi.desktop.dev"=>(https("https://api.notion.com/v1/users/me")?,true),_=>return Err("ConnectionAuthorizationRequired".into())};
 request(&client,Method::GET,url,Some(secret.as_str()),None,notion).await?;vault::write(&key,&secret)
}
#[tauri::command]
pub async fn connections_disconnect(app:AppHandle,window:WebviewWindow,provider:String)->Result<(),String>{main_only(&window)?;crate::oauth_broker::disconnect(&app,&provider,&config(&app)?).await}
#[tauri::command]
pub async fn canvas_read(app:AppHandle,window:WebviewWindow,course_ids:Vec<String>,courses_only:Option<bool>)->Result<Value,String>{
 main_only(&window)?;let config=config(&app)?;let (token,proxy)=crate::oauth_broker::credential(&app,"canvas",&config).await?;let origin=config.canvas_origin.as_deref().ok_or("CanvasOriginRequired")?.trim_end_matches('/');
 let client=client()?;let courses=canvas_pages(&client,https(&format!("{origin}/api/v1/courses?enrollment_type=student&enrollment_state=active&per_page=100"))?,&token,proxy.as_deref()).await?;
 match courses_only{Some(true)=>return Ok(json!({"origin":origin,"courses":courses,"assignments":[]})),_=>()}
 let mut assignments=vec![];for course in &courses {let id=course["id"].as_u64().ok_or("CanvasCourseIdInvalid")?.to_string();
  match course_ids.is_empty()||course_ids.contains(&id){false=>continue,true=>()}
  let items=canvas_pages(&client,https(&format!("{origin}/api/v1/courses/{id}/assignments?per_page=100&override_assignment_dates=true&include%5B%5D=submission"))?,&token,proxy.as_deref()).await?;
  assignments.push(json!({"courseId":id,"items":items}));
 }
 match course_ids.iter().all(|id|assignments.iter().any(|a|a["courseId"].as_str()==Some(id))){true=>(),false=>return Err("CanvasCoursePermissionChanged".into())}
 Ok(json!({"origin":origin,"courses":courses,"assignments":assignments}))
}
fn notion_query(cursor:Option<&str>,edited_since:Option<&str>,archived:bool)->Value {
 let mut body=json!({"page_size":100,"is_archived":archived});cursor.map(|c|body["start_cursor"]=json!(c));edited_since.map(|since|body["filter"]=json!({"timestamp":"last_edited_time","last_edited_time":{"on_or_after":since}}));body
}
#[tauri::command]
pub async fn notion_read(app:AppHandle,window:WebviewWindow,operation:String,page_id:Option<String>,property_id:Option<String>,edited_since:Option<String>,archived:Option<bool>)->Result<Value,String>{
 main_only(&window)?;let config=config(&app)?;let (token,proxy)=crate::oauth_broker::credential(&app,"notion",&config).await?;let client=client()?;
 let id=match operation.as_str(){"database"=>config.notion_database.as_deref().ok_or("NotionDatabaseRequired")?,_=>config.notion_data_source.as_deref().ok_or("NotionDataSourceRequired")?};
 let (path,method)=match operation.as_str(){"database"=>(format!("databases/{id}"),Method::GET),"schema"=>(format!("data_sources/{id}"),Method::GET),"query"=>(format!("data_sources/{id}/query"),Method::POST),"relation"=>{let page=page_id.as_deref().ok_or("NotionPageRequired")?;match valid_id(page){true=>(format!("pages/{page}"),Method::GET),false=>return Err("NotionPageInvalid".into())}},"property"=>{let page=page_id.as_deref().ok_or("NotionPageRequired")?;let property=property_id.as_deref().ok_or("NotionPropertyRequired")?;match valid_id(page)&&!property.is_empty()&&property.len()<=200{true=>(format!("pages/{page}/properties/{}",url::form_urlencoded::byte_serialize(property.as_bytes()).collect::<String>()),Method::GET),false=>return Err("NotionPropertyInvalid".into())}},_=>return Err("NotionOperationInvalid".into())};
 let mut rows=vec![];let mut cursor:Option<String>=None;let mut seen=std::collections::HashSet::new();
 for _ in 0..500 {
  let body=(operation=="query").then(||notion_query(cursor.as_deref(),edited_since.as_deref(),archived.unwrap_or(false)));
  let mut url=https(&format!("https://api.notion.com/v1/{path}"))?;
  match operation.as_str(){"property"=>{url.query_pairs_mut().append_pair("page_size","100");cursor.as_ref().map(|c|{url.query_pairs_mut().append_pair("start_cursor",c);});},_=>()}
  let (value,_)=crate::oauth_broker::request(&client,method.clone(),url,&token,body,true,proxy.as_deref()).await?;
  match operation.as_str(){"query"|"property"=>(),_=>return Ok(value)}
  rows.extend(value["results"].as_array().ok_or("NotionResultsInvalid")?.iter().cloned());
  match value["has_more"].as_bool(){Some(false)=>return Ok(Value::Array(rows)),Some(true)=>{let next=value["next_cursor"].as_str().ok_or("NotionCursorInvalid")?;match seen.insert(next.to_owned()){true=>cursor=Some(next.to_owned()),false=>return Err("NotionPaginationCycle".into())}},None=>return Err("NotionPaginationInvalid".into())}
 }Err("ConnectionPaginationLimit".into())
}
#[cfg(test)] mod quals {
 use super::*;
 #[test] fn notion_archive_partitions_keep_the_same_cursor_and_inclusive_watermark(){
  for archived in [false,true]{let value=notion_query(Some("cursor"),Some("2026-10-27T00:00:00Z"),archived);assert_eq!(value["is_archived"],archived);assert_eq!(value["page_size"],100);assert_eq!(value["start_cursor"],"cursor");assert_eq!(value["filter"]["last_edited_time"]["on_or_after"],"2026-10-27T00:00:00Z");}
  assert_eq!(notion_query(None,None,false),json!({"page_size":100,"is_archived":false}));
 }
 #[test] fn firebase_errors_expose_only_known_codes_and_fixed_classifications(){
  assert_eq!(firebase_error(400,&json!({"error":{"message":"INVALID_IDP_RESPONSE : access_token audience is not for this project. synthetic-token"}})),"ConnectionHttp400:INVALID_IDP_RESPONSE:AudienceRejected");
  assert_eq!(firebase_error(400,&json!({"error":{"message":"API key not valid. Please pass a valid API key.","details":[{"reason":"API_KEY_INVALID","metadata":{"token":"synthetic-private"}}]}})),"ConnectionHttp400:API_KEY_INVALID:ApiKeyInvalid");
  assert_eq!(firebase_error(400,&json!({"error":{"message":"synthetic-private","details":[{"reason":"synthetic-private"}]}})),"ConnectionHttp400:FirebaseError");
 }
 #[test] fn google_registration_secret_is_separate_from_refresh_credentials_and_bound_to_app_profile_and_client(){
  let config=Config{google_client_id:Some("public-client".into()),..Default::default()};let path=std::path::Path::new("synthetic-profile");let key=target_key("com.jeqqi.desktop.dev",path,"google-client",&config).unwrap();
  assert_ne!(key,target_key("com.jeqqi.desktop.dev",path,"google",&config).unwrap());assert_ne!(key,target_key("com.jeqqi.desktop",path,"google-client",&config).unwrap());assert_ne!(key,target_key("com.jeqqi.desktop.dev",std::path::Path::new("another-profile"),"google-client",&config).unwrap());assert_ne!(key,target_key("com.jeqqi.desktop.dev",path,"google-client",&Config{google_client_id:Some("another-client".into()),..Default::default()}).unwrap());
  assert!(serde_json::from_value::<Config>(json!({"googleClientSecret":"synthetic-not-public"})).is_err());
 }
 #[test] fn pagination_never_forwards_credentials_to_another_origin(){let origin=https("https://college.example/api/v1/courses").unwrap();assert!(next_page(Some("<https://evil.example/api/v1/courses>; rel=\"next\""),&origin).is_err());assert!(next_page(Some("<https://college.example/login>; rel=\"next\""),&origin).is_err());assert!(next_page(Some("<https://college.example/api/v1/courses?page=2>; rel=\"next\""),&origin).unwrap().is_some());}
 #[test] fn public_configuration_rejects_embedded_credentials_and_unsafe_origins(){for s in ["http://college.example","https://user:password@college.example","https://127.0.0.1","https://college.example/#secret"]{assert!(https(s).is_err());}assert!(validate(&Config{canvas_origin:Some("https://college.example/?token=secret".into()),..Default::default()}).is_err());assert!(serde_json::from_value::<Config>(json!({"token":"must-not-persist"})).is_err());}
}
